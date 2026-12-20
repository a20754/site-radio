<?php
declare(strict_types=1);

// =============================================================================
// Rádio Portugal Sarthe — Configuração e Proteção da Base de Dados SQLite
// Stack: Bootstrap 5 + PHP 8 + SQLite (Protegida)
// =============================================================================
// Proteção máxima: defina a variável de ambiente RPS_DB_PATH fora de public_html
// Exemplo: RPS_DB_PATH=/home/SEU_UTILIZADOR/dados_privados/radio.sqlite
// =============================================================================

$storageDir = __DIR__ . '/storage';
if (!is_dir($storageDir)) {
    mkdir($storageDir, 0750, true);
}

$envDbPath = getenv('RPS_DB_PATH');
define('DB_PATH', ($envDbPath && strlen($envDbPath) > 0) ? $envDbPath : $storageDir . '/radio_portugal_sarthe.sqlite');
define('UPLOAD_DIR', __DIR__ . '/uploads');

if (!is_dir(UPLOAD_DIR)) {
    mkdir(UPLOAD_DIR, 0755, true);
}

// Proteger pasta uploads/ contra execução de scripts PHP
$uploadsHtaccess = UPLOAD_DIR . '/.htaccess';
if (!file_exists($uploadsHtaccess)) {
    @file_put_contents(
        $uploadsHtaccess,
        "Options -Indexes\n<FilesMatch \"\\.(php|phtml|php3|php4|php5|php7|php8|phar|cgi|pl)$\">\n  Require all denied\n</FilesMatch>\n"
    );
}

// Sessão HTTPOnly segura
if (session_status() === PHP_SESSION_NONE) {
    $isHttps = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') || (($_SERVER['SERVER_PORT'] ?? '') === '443');
    session_set_cookie_params([
        'lifetime' => 0,
        'path' => '/',
        'domain' => '',
        'secure' => $isHttps,
        'httponly' => true,
        'samesite' => 'Lax',
    ]);
    session_start();
}

function db(): PDO {
    static $pdo = null;
    if ($pdo instanceof PDO) {
        return $pdo;
    }

    $pdo = new PDO('sqlite:' . DB_PATH, null, null, [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES => false,
    ]);

    $pdo->exec('PRAGMA foreign_keys = ON;');
    $pdo->exec('PRAGMA journal_mode = WAL;');
    $pdo->exec('PRAGMA busy_timeout = 5000;');

    init_schema($pdo);
    return $pdo;
}

function init_schema(PDO $pdo): void {
    $pdo->exec("
        CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            username TEXT NOT NULL UNIQUE,
            password_hash TEXT NOT NULL,
            role TEXT NOT NULL DEFAULT 'admin',
            created_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS settings (
            key TEXT PRIMARY KEY,
            value TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS pages (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            parent_id INTEGER NULL REFERENCES pages(id) ON DELETE SET NULL,
            title TEXT NOT NULL,
            slug TEXT NOT NULL UNIQUE,
            excerpt TEXT NOT NULL DEFAULT '',
            content TEXT NOT NULL DEFAULT '',
            image_url TEXT NOT NULL DEFAULT '',
            status TEXT NOT NULL DEFAULT 'published',
            show_in_menu INTEGER NOT NULL DEFAULT 1,
            sort_order INTEGER NOT NULL DEFAULT 0,
            created_at TEXT NOT NULL,
            updated_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS menu_items (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            parent_id INTEGER NULL REFERENCES menu_items(id) ON DELETE CASCADE,
            label TEXT NOT NULL,
            page_id INTEGER NULL REFERENCES pages(id) ON DELETE SET NULL,
            custom_url TEXT NOT NULL DEFAULT '',
            sort_order INTEGER NOT NULL DEFAULT 0,
            open_new_tab INTEGER NOT NULL DEFAULT 0
        );

        CREATE TABLE IF NOT EXISTS home_blocks (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            block_key TEXT NOT NULL UNIQUE,
            title TEXT NOT NULL,
            subtitle TEXT NOT NULL DEFAULT '',
            category_filter TEXT NOT NULL DEFAULT 'Todas',
            enabled INTEGER NOT NULL DEFAULT 1,
            sort_order INTEGER NOT NULL DEFAULT 0,
            item_limit INTEGER NOT NULL DEFAULT 4
        );

        CREATE TABLE IF NOT EXISTS ads (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            slot TEXT NOT NULL DEFAULT 'sidebar',
            label TEXT NOT NULL DEFAULT 'PUBLICIDADE',
            advertiser TEXT NOT NULL DEFAULT '',
            bg_color TEXT NOT NULL DEFAULT '#C81E1E',
            image_url TEXT NOT NULL DEFAULT '',
            target_url TEXT NOT NULL DEFAULT '',
            active INTEGER NOT NULL DEFAULT 1,
            clicks INTEGER NOT NULL DEFAULT 0,
            created_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS rss_feeds (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            url TEXT NOT NULL UNIQUE,
            category TEXT NOT NULL DEFAULT 'Atualidade',
            auto_import INTEGER NOT NULL DEFAULT 1,
            manual_approval INTEGER NOT NULL DEFAULT 0,
            interval_minutes INTEGER NOT NULL DEFAULT 15,
            active INTEGER NOT NULL DEFAULT 1,
            last_sync_at TEXT NULL,
            last_inserted INTEGER NOT NULL DEFAULT 0,
            last_skipped INTEGER NOT NULL DEFAULT 0,
            last_error TEXT NULL
        );

        CREATE TABLE IF NOT EXISTS news (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            feed_id INTEGER NULL REFERENCES rss_feeds(id) ON DELETE SET NULL,
            guid TEXT NOT NULL UNIQUE,
            title TEXT NOT NULL,
            summary TEXT NOT NULL DEFAULT '',
            content TEXT NOT NULL DEFAULT '',
            category TEXT NOT NULL DEFAULT 'Atualidade',
            image_url TEXT NOT NULL DEFAULT '',
            source_url TEXT NOT NULL DEFAULT '',
            source_name TEXT NOT NULL DEFAULT 'Admin',
            status TEXT NOT NULL DEFAULT 'published',
            is_featured INTEGER NOT NULL DEFAULT 0,
            published_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS song_requests (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            listener_name TEXT NOT NULL,
            song_title TEXT NOT NULL,
            message TEXT NOT NULL DEFAULT '',
            created_at TEXT NOT NULL,
            handled INTEGER NOT NULL DEFAULT 0
        );

        CREATE TABLE IF NOT EXISTS shows (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            time_range TEXT NOT NULL,
            title TEXT NOT NULL,
            host TEXT NOT NULL,
            sort_order INTEGER NOT NULL DEFAULT 0
        );

        CREATE TABLE IF NOT EXISTS team_members (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            role TEXT NOT NULL,
            show_label TEXT NOT NULL DEFAULT '',
            bio TEXT NOT NULL DEFAULT '',
            photo_url TEXT NOT NULL DEFAULT '',
            sort_order INTEGER NOT NULL DEFAULT 0
        );

        CREATE TABLE IF NOT EXISTS schedule_shows (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            day_key TEXT NOT NULL,
            start_time TEXT NOT NULL,
            end_time TEXT NOT NULL,
            title TEXT NOT NULL,
            host TEXT NOT NULL,
            description TEXT NOT NULL DEFAULT ''
        );

        CREATE TABLE IF NOT EXISTS photos (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            title TEXT NOT NULL,
            caption TEXT NOT NULL DEFAULT '',
            category TEXT NOT NULL DEFAULT 'Eventos',
            image_url TEXT NOT NULL,
            sort_order INTEGER NOT NULL DEFAULT 0,
            created_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS videos (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            title TEXT NOT NULL,
            description TEXT NOT NULL DEFAULT '',
            url TEXT NOT NULL,
            enabled INTEGER NOT NULL DEFAULT 1,
            sort_order INTEGER NOT NULL DEFAULT 0,
            created_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS contact_messages (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            email TEXT NOT NULL,
            subject TEXT NOT NULL DEFAULT '',
            message TEXT NOT NULL,
            recipient_email TEXT NOT NULL,
            created_at TEXT NOT NULL,
            is_read INTEGER NOT NULL DEFAULT 0
        );
    ");

    $now = gmdate('Y-m-d H:i');

    if ((int)$pdo->query('SELECT COUNT(*) FROM pages')->fetchColumn() === 0) {
        $p = $pdo->prepare('INSERT INTO pages (parent_id, title, slug, excerpt, content, status, show_in_menu, sort_order, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)');
        $p->execute([null, 'Home', 'home', 'Página inicial da Rádio Portugal Sarthe.', 'Bem-vindo à emissão em direto.', 'published', 1, 0, $now, $now]);
        $p->execute([null, 'A Rádio', 'a-radio', 'Conheça a nossa história e ligação à comunidade em Sarthe.', "A Rádio Portugal Sarthe acompanha diariamente a comunidade portuguesa em França e no mundo.\n\nHistória\nNascida da paixão pela rádio de proximidade, a Rádio Portugal Sarthe cresceu com o apoio de locutores voluntários, parceiros locais e ouvintes fiéis.", 'published', 1, 1, $now, $now]);
        $p->execute([null, 'Equipa', 'equipa', 'Os locutores e produtores da estação.', 'A nossa equipa faz a emissão acontecer todos os dias.', 'published', 1, 2, $now, $now]);
        $p->execute([null, 'Notícias', 'noticias', 'Arquivo completo de notícias.', 'Todas as notícias publicadas pela administração e importadas automaticamente via RSS.', 'published', 1, 3, $now, $now]);
        $p->execute([null, 'Fotos', 'fotos', 'Galeria de fotografias do estúdio, eventos e comunidade.', '', 'published', 1, 4, $now, $now]);
        $p->execute([null, 'Vídeos', 'videos', 'Reportagens, entrevistas e momentos em vídeo da estação.', '', 'published', 1, 5, $now, $now]);
        $p->execute([null, 'Programação', 'programacao', 'Horários diários e especiais.', 'Consulte a nossa grelha de programação semanal.', 'published', 1, 6, $now, $now]);
        $p->execute([null, 'Contacte-nos', 'contacte-nos', 'Fale com o estúdio.', 'Estúdio: Le Mans, Sarthe — França.', 'published', 1, 7, $now, $now]);
    } else {
        $ensurePage = $pdo->prepare('INSERT OR IGNORE INTO pages (parent_id, title, slug, excerpt, content, status, show_in_menu, sort_order, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)');
        $ensurePage->execute([null, 'Fotos', 'fotos', 'Galeria de fotografias do estúdio, eventos e comunidade.', '', 'published', 1, 4, $now, $now]);
        $ensurePage->execute([null, 'Vídeos', 'videos', 'Reportagens, entrevistas e momentos em vídeo da estação.', '', 'published', 1, 5, $now, $now]);
    }

    if ((int)$pdo->query('SELECT COUNT(*) FROM menu_items')->fetchColumn() === 0) {
        $pagesMap = [];
        foreach ($pdo->query('SELECT id, slug FROM pages') as $row) {
            $pagesMap[$row['slug']] = (int)$row['id'];
        }
        $m = $pdo->prepare('INSERT INTO menu_items (parent_id, label, page_id, custom_url, sort_order) VALUES (?, ?, ?, ?, ?)');
        $m->execute([null, 'HOME', $pagesMap['home'] ?? null, '', 0]);
        $m->execute([null, 'A RÁDIO', $pagesMap['a-radio'] ?? null, '', 1]);
        $m->execute([null, 'EQUIPA', $pagesMap['equipa'] ?? null, '', 2]);
        $m->execute([null, 'NOTÍCIAS', $pagesMap['noticias'] ?? null, '', 3]);
        $m->execute([null, 'FOTOS', $pagesMap['fotos'] ?? null, '', 4]);
        $m->execute([null, 'VÍDEOS', $pagesMap['videos'] ?? null, '', 5]);
        $m->execute([null, 'PROGRAMAÇÃO', $pagesMap['programacao'] ?? null, '', 6]);
        $m->execute([null, 'CONTACTE-NOS', $pagesMap['contacte-nos'] ?? null, '', 7]);
    } else {
        $pagesMap = [];
        foreach ($pdo->query('SELECT id, slug FROM pages') as $row) {
            $pagesMap[$row['slug']] = (int)$row['id'];
        }
        $existingSlugs = [];
        foreach ($pdo->query('SELECT p.slug FROM menu_items m LEFT JOIN pages p ON m.page_id = p.id') as $row) {
            if (!empty($row['slug'])) $existingSlugs[] = (string)$row['slug'];
        }
        $insMenu = $pdo->prepare('INSERT INTO menu_items (parent_id, label, page_id, custom_url, sort_order) VALUES (?, ?, ?, ?, ?)');
        if (!in_array('fotos', $existingSlugs, true) && isset($pagesMap['fotos'])) {
            $maxOrd = (int)$pdo->query('SELECT COALESCE(MAX(sort_order),-1)+1 FROM menu_items')->fetchColumn();
            $insMenu->execute([null, 'FOTOS', $pagesMap['fotos'], '', $maxOrd]);
        }
        if (!in_array('videos', $existingSlugs, true) && isset($pagesMap['videos'])) {
            $maxOrd = (int)$pdo->query('SELECT COALESCE(MAX(sort_order),-1)+1 FROM menu_items')->fetchColumn();
            $insMenu->execute([null, 'VÍDEOS', $pagesMap['videos'], '', $maxOrd]);
        }
    }

    if ((int)$pdo->query('SELECT COUNT(*) FROM home_blocks')->fetchColumn() === 0) {
        $b = $pdo->prepare('INSERT INTO home_blocks (block_key, title, subtitle, category_filter, enabled, sort_order, item_limit) VALUES (?, ?, ?, ?, ?, ?, ?)');
        $b->execute(['hero_and_grid', 'Destaque e 4 Notícias', 'Grelha principal da capa', 'Todas', 1, 0, 5]);
        $b->execute(['inline_ad', 'Publicidade Horizontal', 'Espaço de patrocínio entre secções', 'Todas', 0, 1, 1]);
        $b->execute(['videos', 'Vídeos em Destaque', 'Reportagens, entrevistas e momentos do estúdio', 'Todas', 1, 2, 4]);
        $b->execute(['shows', 'Programas em Destaque', 'Grelha diária da rádio', 'Todas', 1, 3, 4]);
        $b->execute(['category_news', 'Mais Notícias', 'Últimas publicações da administração', 'Todas', 1, 4, 6]);
    } else {
        $bv = $pdo->prepare('INSERT OR IGNORE INTO home_blocks (block_key, title, subtitle, category_filter, enabled, sort_order, item_limit) VALUES (?, ?, ?, ?, ?, ?, ?)');
        $bv->execute(['videos', 'Vídeos em Destaque', 'Reportagens, entrevistas e momentos do estúdio', 'Todas', 1, 2, 4]);
    }

    if ((int)$pdo->query('SELECT COUNT(*) FROM ads')->fetchColumn() === 0) {
        $a = $pdo->prepare('INSERT INTO ads (name, slot, label, advertiser, bg_color, image_url, target_url, active, clicks, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, ?)');
        $a->execute(['Publicidade Principal', 'sidebar', 'PUBLICIDADE 2', 'Espaço disponível', '#C81E1E', '', 'https://radioportugalsarthe.fr', 1, $now]);
    }

    if ((int)$pdo->query('SELECT COUNT(*) FROM shows')->fetchColumn() === 0) {
        $sh = $pdo->prepare('INSERT INTO shows (time_range, title, host, sort_order) VALUES (?, ?, ?, ?)');
        $sh->execute(['07:00 - 10:00', 'Despertar em Sarthe', 'Sofia Almeida', 0]);
        $sh->execute(['10:00 - 13:00', 'Manhãs Lusas', 'João Pereira', 1]);
        $sh->execute(['13:00 - 18:00', 'Tarde em Direto', 'Carlos Mendes', 2]);
        $sh->execute(['18:00 - 23:59', 'Sempre a tocar', 'Auto DJ', 3]);
    }

    if ((int)$pdo->query('SELECT COUNT(*) FROM team_members')->fetchColumn() === 0) {
        $tm = $pdo->prepare('INSERT INTO team_members (name, role, show_label, bio, photo_url, sort_order) VALUES (?, ?, ?, ?, ?, ?)');
        $tm->execute(['Carlos Mendes', 'Direção & Programação', 'Tarde em Direto · 13:00 - 18:00', 'Coordena a grelha da estação e apresenta as tardes em direto.', '', 0]);
        $tm->execute(['Sofia Almeida', 'Locutora', 'Despertar em Sarthe · 07:00 - 10:00', 'Acompanha as manhãs em Sarthe com música e meteorologia local.', '', 1]);
        $tm->execute(['João Pereira', 'Jornalista & Locutor', 'Manhãs Lusas · 10:00 - 13:00', 'Traz a atualidade de Portugal e da comunidade em França.', '', 2]);
        $tm->execute(['Marta Ferreira', 'Produção & Conteúdos', 'Noite Acústica · Sáb 21:00', 'Responsável pelas entrevistas e especiais acústicos.', '', 3]);
    }

    if ((int)$pdo->query('SELECT COUNT(*) FROM schedule_shows')->fetchColumn() === 0) {
        $ss = $pdo->prepare('INSERT INTO schedule_shows (day_key, start_time, end_time, title, host, description) VALUES (?, ?, ?, ?, ?, ?)');
        foreach (['seg', 'ter', 'qua', 'qui', 'sex'] as $dk) {
            $ss->execute([$dk, '00:00', '07:00', 'Madrugada Musical', 'Auto DJ', 'Seleção contínua de música portuguesa e internacional.']);
            $ss->execute([$dk, '07:00', '10:00', 'Despertar em Sarthe', 'Sofia Almeida', 'Música animada, trânsito e meteorologia em Sarthe.']);
            $ss->execute([$dk, '10:00', '13:00', 'Manhãs Lusas', 'João Pereira', 'Notícias de Portugal, entrevistas e pedidos dos ouvintes.']);
            $ss->execute([$dk, '13:00', '18:00', 'Tarde em Direto', 'Carlos Mendes', 'Companhia da tarde com grandes êxitos e rubricas culturais.']);
            $ss->execute([$dk, '18:00', '23:59', 'Sempre a tocar', 'Auto DJ', 'O melhor da música lusófona sem interrupções.']);
        }
        $ss->execute(['sab', '00:00', '09:00', 'Madrugada Musical', 'Auto DJ', 'Seleção contínua sem interrupções.']);
        $ss->execute(['sab', '09:00', '13:00', 'Sábado em Família', 'Sofia Almeida', 'Música popular, agendas comunitárias e dedicatórias.']);
        $ss->execute(['sab', '13:00', '18:00', 'Top Portugal Sarthe', 'Carlos Mendes', 'As músicas mais pedidas da semana pelos ouvintes.']);
        $ss->execute(['sab', '18:00', '21:00', 'Sempre a tocar', 'Auto DJ', 'Aquecimento para a noite de sábado.']);
        $ss->execute(['sab', '21:00', '23:59', 'Noite de Fado e Acústicos', 'Marta Ferreira', 'Clássicos e novas vozes da guitarra portuguesa.']);
        $ss->execute(['dom', '00:00', '09:00', 'Madrugada Musical', 'Auto DJ', 'Seleção tranquila para a madrugada de domingo.']);
        $ss->execute(['dom', '09:00', '13:00', 'Manhãs de Tradição', 'João Pereira', 'Folclore, acordeão e memórias das regiões de Portugal.']);
        $ss->execute(['dom', '13:00', '18:00', 'Tarde Desportiva e Música', 'Carlos Mendes', 'Acompanhamento desportivo e grandes êxitos.']);
        $ss->execute(['dom', '18:00', '23:59', 'Sempre a tocar', 'Auto DJ', 'Encerramento da semana com música portuguesa.']);
    }

    // Feeds RSS iniciais ativos para publicação automática como Admin
    if ((int)$pdo->query('SELECT COUNT(*) FROM rss_feeds')->fetchColumn() === 0) {
        $rf = $pdo->prepare('INSERT INTO rss_feeds (name, url, category, auto_import, manual_approval, interval_minutes, active) VALUES (?, ?, ?, 1, 0, ?, 1)');
        $rf->execute(['RTP Notícias', 'https://www.rtp.pt/noticias/rss', 'Portugal', 15]);
        $rf->execute(['Observador', 'https://observador.pt/feed/', 'Atualidade', 15]);
    }

    $defaults = [
        'station_name' => 'Rádio Portugal Sarthe',
        'logo_url' => '',
        'stream_url' => 'https://radiocast.rtp.pt/antena180a.mp3',
        'show_name' => 'Sempre a tocar',
        'show_host' => 'Auto DJ',
        'show_hours' => '18:00 - 23:59',
        'host_initials' => 'AUTO DJ',
        'messenger_url' => 'https://m.me/',
        'messenger_title' => 'Peça a sua música',
        'messenger_subtitle' => 'Fale connosco no Messenger',
        'contact_email' => 'estudio@radioportugalsarthe.fr',
        'ticker_label' => 'ÚLTIMAS NOTÍCIAS',
        'ticker_speed' => '160',
        'ticker_px_per_sec' => '22',
        'social_facebook' => 'https://facebook.com/',
        'social_instagram' => 'https://instagram.com/',
        'social_youtube' => 'https://youtube.com/',
        'social_tiktok' => '',
        'social_twitter' => '',
        'social_whatsapp' => '',
        'weather_city' => 'SARTHE, FRANÇA',
        'weather_lat' => '48.0061',
        'weather_lon' => '0.1996',
        'weather_auto' => '1',
        'weather_interval' => '15',
        'pwa_name' => 'Rádio Portugal Sarthe',
        'pwa_short_name' => 'RPS Rádio',
        'pwa_description' => 'Ouça a Rádio Portugal Sarthe em direto no Android, iPhone e computador.',
        'pwa_theme_color' => '#0C1421',
        'pwa_bg_color' => '#F3F6FA',
        'pwa_display' => 'standalone',
        'pwa_orientation' => 'portrait',
        'pwa_icon_url' => '/icon.svg',
        'pwa_splash_url' => '',
        'pwa_sw_strategy' => 'network-first',
        'pwa_sw_version' => 'v1',
        'rss_global_approval' => '0',
        'rss_publish_as_admin' => '1',
        'rss_default_author' => 'Admin',
        'rss_last_auto_run' => '0',
    ];
    $sStmt = $pdo->prepare('INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)');
    foreach ($defaults as $k => $v) {
        $sStmt->execute([$k, $v]);
    }
}

function get_setting(string $key, string $fallback = ''): string {
    $stmt = db()->prepare('SELECT value FROM settings WHERE key = ?');
    $stmt->execute([$key]);
    $row = $stmt->fetch();
    return $row ? (string)$row['value'] : $fallback;
}

function set_setting(string $key, string $value): void {
    $stmt = db()->prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value');
    $stmt->execute([$key, $value]);
}

function e(string $value): string {
    return htmlspecialchars($value, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
}

function safe_url(string $url): string {
    $url = trim($url);
    if ($url === '') return '';
    if (str_starts_with($url, '#') || str_starts_with($url, '/')) return $url;
    $scheme = strtolower((string)parse_url($url, PHP_URL_SCHEME));
    return in_array($scheme, ['http', 'https'], true) ? $url : '';
}

function slugify(string $text): string {
    $text = iconv('UTF-8', 'ASCII//TRANSLIT//IGNORE', $text) ?: $text;
    $text = strtolower((string)preg_replace('/[^a-zA-Z0-9]+/', '-', $text));
    return trim($text, '-') ?: 'pagina-' . time();
}

function csrf_token(): string {
    if (empty($_SESSION['csrf_token'])) {
        $_SESSION['csrf_token'] = bin2hex(random_bytes(32));
    }
    return (string)$_SESSION['csrf_token'];
}

function verify_csrf(?string $token): bool {
    return isset($_SESSION['csrf_token']) && is_string($token) && hash_equals($_SESSION['csrf_token'], $token);
}

function is_admin_logged_in(): bool {
    return !empty($_SESSION['admin_user_id']);
}

function has_any_admin(): bool {
    return ((int)db()->query('SELECT COUNT(*) FROM users')->fetchColumn()) > 0;
}

function is_private_ip(string $ip): bool {
    return filter_var($ip, FILTER_VALIDATE_IP, FILTER_FLAG_NO_PRIV_RANGE | FILTER_FLAG_NO_RES_RANGE) === false;
}

function resolve_relative_url(string $base, string $relative): string {
    if (preg_match('/^https?:\/\//i', $relative)) return $relative;
    $p = parse_url($base);
    $scheme = $p['scheme'] ?? 'https';
    $host = $p['host'] ?? '';
    $port = isset($p['port']) ? ':' . $p['port'] : '';
    if (str_starts_with($relative, '//')) return $scheme . ':' . $relative;
    if (str_starts_with($relative, '/')) return $scheme . '://' . $host . $port . $relative;
    $path = $p['path'] ?? '/';
    $dir = rtrim(dirname($path), '/');
    return $scheme . '://' . $host . $port . $dir . '/' . $relative;
}

function fetch_safe_remote_url(string $url, int $maxBytes = 2500000, int $maxRedirects = 3): string {
    $current = $url;
    for ($hop = 0; $hop <= $maxRedirects; $hop++) {
        $parts = parse_url($current);
        $scheme = strtolower($parts['scheme'] ?? '');
        $host = strtolower($parts['host'] ?? '');
        if (!in_array($scheme, ['http', 'https'], true) || $host === '' || $host === 'localhost') {
            throw new RuntimeException('URL inválido ou bloqueado.');
        }
        $ips = @gethostbynamel($host);
        if (!$ips || count($ips) === 0) {
            throw new RuntimeException('Domínio não resolvido.');
        }
        foreach ($ips as $ip) {
            if (is_private_ip($ip)) {
                throw new RuntimeException('Acesso a redes privadas bloqueado.');
            }
        }
        $headers = [];
        $ch = curl_init($current);
        curl_setopt_array($ch, [
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_FOLLOWLOCATION => false,
            CURLOPT_TIMEOUT => 8,
            CURLOPT_CONNECTTIMEOUT => 4,
            CURLOPT_MAXFILESIZE => $maxBytes,
            CURLOPT_USERAGENT => 'Mozilla/5.0 (compatible; RadioPortugalSartheBot/1.0)',
            CURLOPT_HEADERFUNCTION => function ($curl, $line) use (&$headers) {
                $len = strlen($line);
                $pos = strpos($line, ':');
                if ($pos !== false) {
                    $headers[strtolower(trim(substr($line, 0, $pos)))] = trim(substr($line, $pos + 1));
                }
                return $len;
            },
        ]);
        $body = curl_exec($ch);
        $status = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE);
        curl_close($ch);

        if ($status >= 300 && $status < 400 && !empty($headers['location']) && $hop < $maxRedirects) {
            $current = resolve_relative_url($current, $headers['location']);
            continue;
        }
        if ($body === false || $status < 200 || $status >= 300) {
            throw new RuntimeException('Falha ao obter o endereço (HTTP ' . $status . ').');
        }
        return (string)$body;
    }
    throw new RuntimeException('Demasiados redirecionamentos.');
}

function handle_image_upload(array $file): string {
    if (($file['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_OK) {
        throw new RuntimeException('Falha no envio da imagem.');
    }
    if (($file['size'] ?? 0) > 4_000_000) {
        throw new RuntimeException('A imagem excede o limite de 4 MB.');
    }
    $finfo = new finfo(FILEINFO_MIME_TYPE);
    $mime = (string)$finfo->file((string)$file['tmp_name']);
    $allowed = ['image/jpeg' => 'jpg', 'image/png' => 'png', 'image/webp' => 'webp', 'image/gif' => 'gif'];
    if (!isset($allowed[$mime])) {
        throw new RuntimeException('Formato não permitido. Use JPG, PNG, WebP ou GIF.');
    }
    $filename = bin2hex(random_bytes(10)) . '.' . $allowed[$mime];
    $dest = UPLOAD_DIR . '/' . $filename;
    if (!move_uploaded_file((string)$file['tmp_name'], $dest)) {
        throw new RuntimeException('Não foi possível guardar a imagem.');
    }
    return '/uploads/' . $filename;
}

function sanitize_email_header(string $value, int $max = 160): string {
    $clean = trim((string)preg_replace('/[\r\n]+/', ' ', $value));
    return mb_substr($clean, 0, $max);
}

function video_embed_info(string $rawUrl): ?array {
    $url = safe_url($rawUrl);
    if ($url === '') return null;
    $parts = parse_url($url);
    $host = strtolower(preg_replace('/^www\./', '', (string)($parts['host'] ?? '')) ?: '');
    $path = (string)($parts['path'] ?? '');
    parse_str((string)($parts['query'] ?? ''), $query);

    if ($host === 'youtu.be') {
        $id = explode('/', ltrim($path, '/'))[0] ?? '';
        if (preg_match('/^[a-zA-Z0-9_-]{6,20}$/', $id)) {
            return ['kind' => 'iframe', 'src' => 'https://www.youtube-nocookie.com/embed/' . $id, 'provider' => 'YouTube'];
        }
    }
    if (in_array($host, ['youtube.com', 'm.youtube.com', 'youtube-nocookie.com'], true)) {
        $id = (string)($query['v'] ?? '');
        if ($id === '' && preg_match('/^\/(embed|shorts|live|v)\/([a-zA-Z0-9_-]{6,20})/', $path, $m)) {
            $id = $m[2];
        }
        if (preg_match('/^[a-zA-Z0-9_-]{6,20}$/', $id)) {
            return ['kind' => 'iframe', 'src' => 'https://www.youtube-nocookie.com/embed/' . $id, 'provider' => 'YouTube'];
        }
    }
    if (in_array($host, ['vimeo.com', 'player.vimeo.com'], true) && preg_match('/(?:\/video)?\/(\d{5,15})/', $path, $m)) {
        return ['kind' => 'iframe', 'src' => 'https://player.vimeo.com/video/' . $m[1], 'provider' => 'Vimeo'];
    }
    if ($host === 'dai.ly') {
        $id = explode('/', ltrim($path, '/'))[0] ?? '';
        if (preg_match('/^[a-zA-Z0-9]+$/', $id)) {
            return ['kind' => 'iframe', 'src' => 'https://www.dailymotion.com/embed/video/' . $id, 'provider' => 'Dailymotion'];
        }
    }
    if ($host === 'dailymotion.com' && preg_match('/^\/(?:embed\/)?video\/([a-zA-Z0-9]+)/', $path, $m)) {
        return ['kind' => 'iframe', 'src' => 'https://www.dailymotion.com/embed/video/' . $m[1], 'provider' => 'Dailymotion'];
    }
    if (preg_match('/\.(mp4|webm|ogg)(\?.*)?$/i', $path)) {
        return ['kind' => 'video', 'src' => $url, 'provider' => 'Vídeo'];
    }
    return null;
}

