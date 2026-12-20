<?php
declare(strict_types=1);
require_once __DIR__ . '/config.php';

/**
 * Sincronização automática de feeds RSS -> tabela `news`.
 * Publica automaticamente como se fosse o Administrador (`source_name = Admin`),
 * extrai imagens de capa (media:content, enclosure, <img> na descrição),
 * previne duplicados e respeita aprovação manual opcional.
 *
 * Cron recomendado (15 em 15 min):
 *   0,15,30,45 * * * * php /caminho/para/rss_cron.php
 */
function extract_rss_image(SimpleXMLElement $item, string $rawHtmlDesc): string {
    // 1. media:content / media:thumbnail
    $media = $item->children('media', true);
    if (isset($media->content) && $media->content->attributes()->url) {
        $u = safe_url((string)$media->content->attributes()->url);
        if ($u !== '') return $u;
    }
    if (isset($media->thumbnail) && $media->thumbnail->attributes()->url) {
        $u = safe_url((string)$media->thumbnail->attributes()->url);
        if ($u !== '') return $u;
    }
    // 2. enclosure de imagem
    if (isset($item->enclosure) && isset($item->enclosure['url'])) {
        $type = strtolower((string)($item->enclosure['type'] ?? ''));
        $u = safe_url((string)$item->enclosure['url']);
        if ($u !== '' && ($type === '' || str_starts_with($type, 'image/'))) {
            return $u;
        }
    }
    // 3. <img src="..."> dentro de description ou content:encoded
    $contentNs = $item->children('content', true);
    $html = $rawHtmlDesc . ' ' . (string)($contentNs->encoded ?? '');
    if (preg_match('/<img[^>]+src=["\']([^"\']+)["\']/i', $html, $m)) {
        $u = safe_url($m[1]);
        if ($u !== '') return $u;
    }
    return '';
}

function source_site_name(string $url, string $fallback = ''): string {
    $known = [
        'observador.pt' => 'Observador',
        'rtp.pt' => 'RTP Notícias',
        'publico.pt' => 'Público',
        'jn.pt' => 'Jornal de Notícias',
        'dn.pt' => 'Diário de Notícias',
        'expresso.pt' => 'Expresso',
        'sicnoticias.pt' => 'SIC Notícias',
        'tsf.pt' => 'TSF',
        'sapo.pt' => 'SAPO',
        'eco.sapo.pt' => 'ECO',
        'cmjornal.pt' => 'Correio da Manhã',
        'cnnportugal.iol.pt' => 'CNN Portugal',
        'tvi.iol.pt' => 'TVI',
        'rr.pt' => 'Rádio Renascença',
        'sabado.pt' => 'Sábado',
        'visao.pt' => 'Visão',
        'jornaldenegocios.pt' => 'Jornal de Negócios',
        'sol.sapo.pt' => 'Nascer do Sol',
        'abola.pt' => 'A Bola',
        'record.pt' => 'Record',
        'ojogo.pt' => 'O Jogo',
        'noticiasaominuto.com' => 'Notícias ao Minuto',
        '24.sapo.pt' => 'SAPO 24',
        'mag.sapo.pt' => 'SAPO Mag',
        'dnoticias.pt' => 'DIÁRIO de Notícias da Madeira',
        'acorianooriental.pt' => 'Açoriano Oriental',
        'france24.com' => 'France 24',
        'lemonde.fr' => 'Le Monde',
        'ouest-france.fr' => 'Ouest-France',
    ];
    if ($url !== '') {
        $host = strtolower((string)(parse_url($url, PHP_URL_HOST) ?? ''));
        $host = preg_replace('/^www\./', '', $host) ?: $host;
        if ($host !== '') {
            if (isset($known[$host])) return $known[$host];
            foreach ($known as $domain => $name) {
                if (str_ends_with($host, '.' . $domain)) return $name;
            }
            $base = explode('.', $host)[0] ?? $host;
            return ucwords(str_replace(['-', '_'], ' ', $base));
        }
    }
    return ($fallback !== '' && $fallback !== 'Admin') ? $fallback : '';
}

function is_content_truncated(string $text): bool {
    $t = trim($text);
    if ($t === '' || mb_strlen($t) < 450) return true;
    return (bool)preg_match('/(\.\.\.|…|\[…\]|\[\.\.\.\])\s*$/u', $t);
}

function html_to_paragraphs(string $html): string {
    $clean = preg_replace('/<!--[\s\S]*?-->/', ' ', $html) ?? $html;
    $clean = preg_replace('/<(script|style|noscript|svg|iframe|form|nav|header|footer|aside)[\s\S]*?<\/\1>/i', ' ', $clean) ?? $clean;
    $clean = preg_replace('/<br\s*\/?>/i', "\n", $clean) ?? $clean;
    $clean = preg_replace('/<\/(p|div|li|h[1-6]|blockquote|section|article)>/i', "\n\n", $clean) ?? $clean;
    $text = html_entity_decode(strip_tags($clean), ENT_QUOTES | ENT_HTML5, 'UTF-8');
    $text = preg_replace('/[ \t\f\v]+/', ' ', $text) ?? $text;
    $text = preg_replace('/\n[ \t]+/', "\n", $text) ?? $text;
    $text = preg_replace('/[ \t]+\n/', "\n", $text) ?? $text;
    $text = preg_replace('/\n{3,}/', "\n\n", $text) ?? $text;
    return trim(mb_substr($text, 0, 20000));
}

function extract_readable_article_text(string $html): string {
    $clean = preg_replace('/<!--[\s\S]*?-->/', ' ', $html) ?? $html;
    $clean = preg_replace('/<(script|style|noscript|svg|iframe|form|nav|header|footer|aside|button)[\s\S]*?<\/\1>/i', ' ', $clean) ?? $clean;

    $scope = $clean;
    if (preg_match_all('/<article(?:\s[^>]*)?>([\s\S]*?)<\/article>/i', $clean, $artMatches) && !empty($artMatches[1])) {
        usort($artMatches[1], fn($a, $b) => strlen($b) <=> strlen($a));
        if (strlen($artMatches[1][0]) > 600) {
            $scope = $artMatches[1][0];
        }
    } elseif (preg_match('/<main(?:\s[^>]*)?>([\s\S]*?)<\/main>/i', $clean, $mainMatch) && strlen($mainMatch[1]) > 600) {
        $scope = $mainMatch[1];
    }

    $seen = [];
    $paragraphs = [];
    $boilerplate = '/^(aceitar|recusar|cookies?|subscrever|assine|newsletter|iniciar sessão|registe-se|todos os direitos reservados|publicidade|partilhar|siga-nos|leia também|artigos relacionados|termos e condições|política de privacidade|enable javascript|copyright)/iu';

    if (preg_match_all('/<p(?:\s[^>]*)?>([\s\S]*?)<\/p>/i', $scope, $pMatches)) {
        foreach ($pMatches[1] as $rawP) {
            $t = trim(preg_replace('/\s+/', ' ', html_entity_decode(strip_tags($rawP), ENT_QUOTES | ENT_HTML5, 'UTF-8')) ?: '');
            if (mb_strlen($t) < 35) continue;
            if (preg_match($boilerplate, $t)) continue;
            if (isset($seen[$t])) continue;
            $seen[$t] = true;
            $paragraphs[] = $t;
            if (mb_strlen(implode("\n\n", $paragraphs)) >= 18000) break;
        }
    }

    return trim(mb_substr(implode("\n\n", $paragraphs), 0, 20000));
}

function fetch_full_article_text(string $url): string {
    $safe = safe_url($url);
    if ($safe === '' || str_starts_with($safe, '/') || str_starts_with($safe, '#')) return '';
    try {
        $html = fetch_safe_remote_url($safe, 3000000, 3);
        return extract_readable_article_text($html);
    } catch (Throwable $ex) {
        return '';
    }
}

function sanitize_category_label(string $raw): string {
    $clean = trim(preg_replace('/\s+/', ' ', html_entity_decode(strip_tags($raw), ENT_QUOTES | ENT_HTML5, 'UTF-8')) ?: '');
    if ($clean === '' || mb_strlen($clean) > 48) return '';
    if (preg_match('/^https?:\/\//i', $clean)) return '';
    if (preg_match('/^\d+$/', $clean)) return '';
    return $clean;
}

function extract_rss_categories(SimpleXMLElement $node): array {
    $found = [];
    $seen = [];
    $push = function (string $raw) use (&$found, &$seen): void {
        $c = sanitize_category_label($raw);
        if ($c === '') return;
        $k = mb_strtolower($c);
        if (isset($seen[$k])) return;
        $seen[$k] = true;
        $found[] = $c;
    };

    if (isset($node->category)) {
        foreach ($node->category as $cat) {
            $attrs = $cat->attributes();
            $label = trim((string)($attrs['label'] ?? ''));
            $term = trim((string)($attrs['term'] ?? ''));
            $text = trim((string)$cat);
            if ($label !== '') $push($label);
            elseif ($term !== '') $push($term);
            elseif ($text !== '') $push($text);
            if (count($found) >= 5) return $found;
        }
    }

    $dc = $node->children('dc', true);
    if (isset($dc->subject)) {
        foreach ($dc->subject as $subj) {
            $push((string)$subj);
            if (count($found) >= 5) return $found;
        }
    }

    return $found;
}

function sync_rss_feeds(?int $onlyFeedId = null): array {
    $pdo = db();
    $globalApproval = get_setting('rss_global_approval', '0') === '1';
    $publishAsAdmin = get_setting('rss_publish_as_admin', '1') === '1';
    $adminAuthor = get_setting('rss_default_author', 'Admin') ?: 'Admin';

    if ($onlyFeedId !== null) {
        $stmt = $pdo->prepare('SELECT * FROM rss_feeds WHERE id = ? AND active = 1');
        $stmt->execute([$onlyFeedId]);
    } else {
        $stmt = $pdo->query('SELECT * FROM rss_feeds WHERE active = 1 AND auto_import = 1');
    }
    $feeds = $stmt->fetchAll();

    $inserted = 0;
    $skipped = 0;
    $errors = [];

    $checkDup = $pdo->prepare("SELECT id, feed_id, category FROM news WHERE guid = ? OR (source_url != '' AND source_url = ?) OR LOWER(title) = LOWER(?) LIMIT 1");
    $updateNewsCat = $pdo->prepare('UPDATE news SET category = ? WHERE id = ?');
    $insertNews = $pdo->prepare('
        INSERT INTO news (feed_id, guid, title, summary, content, category, image_url, source_url, source_name, status, is_featured, published_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?)
    ');
    $updateFeed = $pdo->prepare('UPDATE rss_feeds SET last_sync_at = ?, last_inserted = ?, last_skipped = ?, last_error = ? WHERE id = ?');

    foreach ($feeds as $feed) {
        $fInserted = 0;
        $fSkipped = 0;
        try {
            $xmlRaw = fetch_safe_remote_url((string)$feed['url']);
            $prevErrors = libxml_use_internal_errors(true);
            $xml = simplexml_load_string($xmlRaw, 'SimpleXMLElement', LIBXML_NONET | LIBXML_NOCDATA);
            libxml_clear_errors();
            libxml_use_internal_errors($prevErrors);

            if ($xml === false) {
                throw new RuntimeException('XML RSS/Atom inválido.');
            }

            $items = [];
            $channelCats = [];
            if (isset($xml->channel->item)) {
                $channelCats = extract_rss_categories($xml->channel);
                foreach ($xml->channel->item as $it) $items[] = $it;
            } elseif (isset($xml->entry)) {
                $channelCats = extract_rss_categories($xml);
                foreach ($xml->entry as $it) $items[] = $it;
            }

            $status = ($globalApproval || (int)$feed['manual_approval'] === 1) ? 'pending' : 'published';
            $publisherName = $publishAsAdmin ? $adminAuthor : (string)$feed['name'];

            foreach (array_slice($items, 0, 25) as $item) {
                $title = trim(strip_tags((string)$item->title));
                if ($title === '') continue;

                $link = safe_url((string)($item->link['href'] ?? $item->link));
                $guid = trim((string)($item->guid ?: $item->id ?: $link ?: $title));
                $rawDesc = (string)($item->description ?: $item->summary ?: $item->content);
                $imageUrl = extract_rss_image($item, $rawDesc);

                $itemCats = extract_rss_categories($item);
                $detectedCat = $itemCats[0] ?? ($channelCats[0] ?? '');
                $finalCategory = $detectedCat !== '' ? $detectedCat : (string)$feed['category'];

                $contentNs = $item->children('content', true);
                $candidates = array_filter([
                    html_to_paragraphs((string)($contentNs->encoded ?? '')),
                    html_to_paragraphs((string)($item->content ?? '')),
                    html_to_paragraphs((string)($item->description ?? '')),
                    html_to_paragraphs((string)($item->summary ?? '')),
                ], fn($c) => $c !== '');
                usort($candidates, fn($a, $b) => mb_strlen($b) <=> mb_strlen($a));

                $cleanSummary = trim(preg_replace('/\s+/', ' ', html_entity_decode(strip_tags($rawDesc), ENT_QUOTES | ENT_HTML5, 'UTF-8')) ?: '');
                $cleanContent = $candidates[0] ?? $cleanSummary;

                $pubRaw = (string)($item->pubDate ?: $item->published ?: $item->updated);
                $pubDate = $pubRaw ? gmdate('Y-m-d H:i', strtotime($pubRaw) ?: time()) : gmdate('Y-m-d H:i');

                $checkDup->execute([$guid, $link, $title]);
                $dupRow = $checkDup->fetch();
                if ($dupRow) {
                    if (
                        $detectedCat !== '' &&
                        (int)$dupRow['feed_id'] === (int)$feed['id'] &&
                        (string)$dupRow['category'] === (string)$feed['category'] &&
                        $detectedCat !== (string)$dupRow['category']
                    ) {
                        $updateNewsCat->execute([$detectedCat, (int)$dupRow['id']]);
                    }
                    $skipped++;
                    $fSkipped++;
                    continue;
                }

                // Se o feed apenas trouxer um resumo truncado, tenta ler a notícia completa na origem
                if ($link !== '' && is_content_truncated($cleanContent)) {
                    $fullArticle = fetch_full_article_text($link);
                    if ($fullArticle !== '' && mb_strlen($fullArticle) > mb_strlen($cleanContent)) {
                        $cleanContent = $fullArticle;
                    }
                }

                $insertNews->execute([
                    (int)$feed['id'],
                    $guid,
                    mb_substr($title, 0, 240),
                    mb_substr($cleanSummary, 0, 280),
                    $cleanContent !== '' ? $cleanContent : $cleanSummary,
                    $finalCategory,
                    $imageUrl,
                    $link,
                    $publisherName,
                    $status,
                    $pubDate,
                ]);
                $inserted++;
                $fInserted++;
            }

            $updateFeed->execute([gmdate('Y-m-d H:i'), $fInserted, $fSkipped, null, (int)$feed['id']]);
        } catch (Throwable $ex) {
            $errors[] = $feed['name'] . ': ' . $ex->getMessage();
            $updateFeed->execute([gmdate('Y-m-d H:i'), $fInserted, $fSkipped, $ex->getMessage(), (int)$feed['id']]);
        }
    }

    // Destaca automaticamente a notícia mais recente importada do feed RSS
    $latestRssId = $pdo->query("SELECT id FROM news WHERE status = 'published' AND feed_id IS NOT NULL ORDER BY published_at DESC, id DESC LIMIT 1")->fetchColumn();
    $latestId = $latestRssId ?: $pdo->query("SELECT id FROM news WHERE status = 'published' ORDER BY published_at DESC, id DESC LIMIT 1")->fetchColumn();
    if ($latestId) {
        $pdo->exec('UPDATE news SET is_featured = 0');
        $pdo->prepare('UPDATE news SET is_featured = 1 WHERE id = ?')->execute([(int)$latestId]);
    }

    set_setting('rss_last_auto_run', (string)time());
    return ['inserted' => $inserted, 'skipped' => $skipped, 'errors' => $errors];
}

/**
 * Garante importação automática mesmo sem Cron configurado:
 * quando um visitante abre o site, se já passaram N minutos, importa silenciosamente.
 */
function maybe_auto_sync_rss(): void {
    $lastRun = (int)get_setting('rss_last_auto_run', '0');
    $minInterval = (int)db()->query('SELECT COALESCE(MIN(interval_minutes), 15) FROM rss_feeds WHERE active = 1 AND auto_import = 1')->fetchColumn();
    $cooldown = max(5, $minInterval) * 60;
    if (time() - $lastRun >= $cooldown) {
        // Atualiza logo o timestamp para evitar concorrência em vários pedidos simultâneos
        set_setting('rss_last_auto_run', (string)time());
        @sync_rss_feeds();
    }
}

if (PHP_SAPI === 'cli') {
    echo json_encode(sync_rss_feeds(), JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT) . PHP_EOL;
}
