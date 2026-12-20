<?php
declare(strict_types=1);
require_once __DIR__ . '/config.php';
require_once __DIR__ . '/rss_cron.php';

header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');

$action = (string)($_GET['action'] ?? $_POST['action'] ?? '');
$pdo = db();

// Ações públicas
if ($action === 'public_state') {
    $pages = $pdo->query("SELECT id, parent_id, title, slug, excerpt, content, image_url, show_in_menu, sort_order FROM pages WHERE status = 'published' ORDER BY sort_order ASC, id ASC")->fetchAll();
    $menus = $pdo->query('SELECT m.*, p.slug AS page_slug FROM menu_items m LEFT JOIN pages p ON m.page_id = p.id ORDER BY m.sort_order ASC, m.id ASC')->fetchAll();
    $blocks = $pdo->query('SELECT * FROM home_blocks WHERE enabled = 1 ORDER BY sort_order ASC')->fetchAll();
    $ads = $pdo->query('SELECT * FROM ads WHERE active = 1 ORDER BY id DESC')->fetchAll();
    $shows = $pdo->query('SELECT * FROM shows ORDER BY sort_order ASC, id ASC')->fetchAll();
    $news = $pdo->query("SELECT * FROM news WHERE status = 'published' AND feed_id IS NOT NULL ORDER BY published_at DESC, id DESC LIMIT 40")->fetchAll();
    $photos = $pdo->query('SELECT * FROM photos ORDER BY sort_order ASC, id DESC')->fetchAll();
    $videos = $pdo->query('SELECT * FROM videos WHERE enabled = 1 ORDER BY sort_order ASC, id DESC')->fetchAll();

    echo json_encode([
        'stationName' => get_setting('station_name', 'Rádio Portugal Sarthe'),
        'logoUrl' => get_setting('logo_url', ''),
        'streamUrl' => get_setting('stream_url', ''),
        'showName' => get_setting('show_name', 'Sempre a tocar'),
        'showHost' => get_setting('show_host', 'Auto DJ'),
        'showHours' => get_setting('show_hours', '18:00 - 23:59'),
        'messengerUrl' => get_setting('messenger_url', 'https://m.me/'),
        'contactEmail' => get_setting('contact_email', ''),
        'weather' => [
            'city' => get_setting('weather_city', 'SARTHE, FRANÇA'),
            'lat' => (float)get_setting('weather_lat', '48.0061'),
            'lon' => (float)get_setting('weather_lon', '0.1996'),
            'auto' => get_setting('weather_auto', '1') === '1',
            'interval' => (int)get_setting('weather_interval', '15'),
        ],
        'pages' => $pages,
        'menus' => $menus,
        'blocks' => $blocks,
        'ads' => $ads,
        'shows' => $shows,
        'photos' => $photos,
        'videos' => $videos,
        'news' => $news,
    ], JSON_UNESCAPED_UNICODE);
    exit;
}

if ($action === 'song_request' && $_SERVER['REQUEST_METHOD'] === 'POST') {
    $body = json_decode((string)file_get_contents('php://input'), true) ?: $_POST;
    $name = trim((string)($body['listener_name'] ?? ''));
    $song = trim((string)($body['song_title'] ?? ''));
    $msg = trim((string)($body['message'] ?? ''));
    if ($name === '' || $song === '') {
        http_response_code(400);
        echo json_encode(['error' => 'Indique o seu nome e a música pedida.']);
        exit;
    }
    $stmt = $pdo->prepare('INSERT INTO song_requests (listener_name, song_title, message, created_at) VALUES (?, ?, ?, ?)');
    $stmt->execute([mb_substr($name, 0, 80), mb_substr($song, 0, 140), mb_substr($msg, 0, 300), gmdate('Y-m-d H:i')]);
    echo json_encode(['ok' => true]);
    exit;
}

if ($action === 'ad_click' && $_SERVER['REQUEST_METHOD'] === 'POST') {
    $body = json_decode((string)file_get_contents('php://input'), true) ?: $_POST;
    $id = (int)($body['id'] ?? 0);
    if ($id > 0) {
        $stmt = $pdo->prepare('UPDATE ads SET clicks = clicks + 1 WHERE id = ?');
        $stmt->execute([$id]);
    }
    echo json_encode(['ok' => true]);
    exit;
}

if ($action === 'contact' && $_SERVER['REQUEST_METHOD'] === 'POST') {
    $body = json_decode((string)file_get_contents('php://input'), true) ?: $_POST;
    $name = sanitize_email_header((string)($body['name'] ?? ''), 100);
    $email = sanitize_email_header((string)($body['email'] ?? ''), 160);
    $subject = sanitize_email_header((string)($body['subject'] ?? ''), 160);
    $message = trim(mb_substr((string)($body['message'] ?? ''), 0, 4000));
    $recipient = sanitize_email_header(get_setting('contact_email', 'estudio@radioportugalsarthe.fr'), 160);

    if ($name === '' || !filter_var($email, FILTER_VALIDATE_EMAIL) || $message === '') {
        http_response_code(400);
        echo json_encode(['error' => 'Preencha corretamente o nome, um email válido e a mensagem.']);
        exit;
    }
    if (!filter_var($recipient, FILTER_VALIDATE_EMAIL)) {
        http_response_code(400);
        echo json_encode(['error' => 'O email de destino na administração não é válido.']);
        exit;
    }

    $stmt = $pdo->prepare('INSERT INTO contact_messages (name, email, subject, message, recipient_email, created_at) VALUES (?, ?, ?, ?, ?, ?)');
    $stmt->execute([$name, $email, $subject !== '' ? $subject : 'Contacto pelo site', $message, $recipient, gmdate('Y-m-d H:i')]);

    $mailSubject = '[Contacto] ' . ($subject !== '' ? $subject : 'Mensagem pelo site');
    $mailBody = "Nome: {$name}\nEmail: {$email}\nAssunto: {$mailSubject}\n\n{$message}\n";
    $headers = "From: noreply@" . preg_replace('/[^a-zA-Z0-9.-]/', '', (string)($_SERVER['HTTP_HOST'] ?? 'localhost')) . "\r\n";
    $headers .= "Reply-To: {$email}\r\n";
    $headers .= "Content-Type: text/plain; charset=UTF-8\r\n";
    $sent = @mail($recipient, '=?UTF-8?B?' . base64_encode($mailSubject) . '?=', $mailBody, $headers);

    echo json_encode(['ok' => true, 'mail_sent' => (bool)$sent, 'recipient' => $recipient], JSON_UNESCAPED_UNICODE);
    exit;
}

// A partir daqui: apenas administrador autenticado + CSRF válido
if (!is_admin_logged_in()) {
    http_response_code(401);
    echo json_encode(['error' => 'Sessão de administração obrigatória.']);
    exit;
}

$rawBody = (string)file_get_contents('php://input');
$data = json_decode($rawBody, true) ?: $_POST;

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $token = $_SERVER['HTTP_X_CSRF_TOKEN'] ?? ($data['csrf_token'] ?? null);
    if (!verify_csrf(is_string($token) ? $token : null)) {
        http_response_code(403);
        echo json_encode(['error' => 'Token CSRF inválido.']);
        exit;
    }
}

try {
    switch ($action) {
        case 'sync_rss':
            $feedId = isset($data['feed_id']) && $data['feed_id'] !== '' ? (int)$data['feed_id'] : null;
            echo json_encode(sync_rss_feeds($feedId ?: null), JSON_UNESCAPED_UNICODE);
            break;

        case 'reorder_pages':
            $items = $data['items'] ?? [];
            $stmt = $pdo->prepare('UPDATE pages SET parent_id = ?, sort_order = ?, updated_at = ? WHERE id = ?');
            $pdo->beginTransaction();
            foreach ($items as $idx => $it) {
                $pid = isset($it['parent_id']) && $it['parent_id'] !== '' && $it['parent_id'] !== null ? (int)$it['parent_id'] : null;
                if ($pid === (int)$it['id']) $pid = null;
                $stmt->execute([$pid, (int)$idx, gmdate('Y-m-d H:i'), (int)$it['id']]);
            }
            $pdo->commit();
            echo json_encode(['ok' => true]);
            break;

        case 'reorder_menus':
            $items = $data['items'] ?? [];
            $stmt = $pdo->prepare('UPDATE menu_items SET parent_id = ?, sort_order = ? WHERE id = ?');
            $pdo->beginTransaction();
            foreach ($items as $idx => $it) {
                $pid = isset($it['parent_id']) && $it['parent_id'] !== '' && $it['parent_id'] !== null ? (int)$it['parent_id'] : null;
                if ($pid === (int)$it['id']) $pid = null;
                $stmt->execute([$pid, (int)$idx, (int)$it['id']]);
            }
            $pdo->commit();
            echo json_encode(['ok' => true]);
            break;

        case 'reorder_blocks':
            $items = $data['items'] ?? [];
            $stmt = $pdo->prepare('UPDATE home_blocks SET sort_order = ?, enabled = ? WHERE id = ?');
            $pdo->beginTransaction();
            foreach ($items as $idx => $it) {
                $stmt->execute([(int)$idx, !empty($it['enabled']) ? 1 : 0, (int)$it['id']]);
            }
            $pdo->commit();
            echo json_encode(['ok' => true]);
            break;

        case 'toggle_page_menu':
            $pageId = (int)($data['page_id'] ?? 0);
            $show = !empty($data['show']) ? 1 : 0;
            $pdo->prepare('UPDATE pages SET show_in_menu = ? WHERE id = ?')->execute([$show, $pageId]);
            if ($show === 1) {
                $exists = $pdo->prepare('SELECT id FROM menu_items WHERE page_id = ? LIMIT 1');
                $exists->execute([$pageId]);
                if (!$exists->fetch()) {
                    $pg = $pdo->prepare('SELECT title FROM pages WHERE id = ?');
                    $pg->execute([$pageId]);
                    $row = $pg->fetch();
                    if ($row) {
                        $max = (int)$pdo->query('SELECT COALESCE(MAX(sort_order), -1) + 1 FROM menu_items')->fetchColumn();
                        $pdo->prepare('INSERT INTO menu_items (label, page_id, sort_order) VALUES (?, ?, ?)')->execute([mb_strtoupper((string)$row['title']), $pageId, $max]);
                    }
                }
            } else {
                $pdo->prepare('DELETE FROM menu_items WHERE page_id = ?')->execute([$pageId]);
            }
            echo json_encode(['ok' => true]);
            break;

        default:
            http_response_code(400);
            echo json_encode(['error' => 'Ação desconhecida.']);
    }
} catch (Throwable $ex) {
    if ($pdo->inTransaction()) $pdo->rollBack();
    http_response_code(500);
    echo json_encode(['error' => 'Erro interno ao processar o pedido.']);
}
