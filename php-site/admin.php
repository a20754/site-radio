<?php
declare(strict_types=1);
require_once __DIR__ . '/config.php';
require_once __DIR__ . '/rss_cron.php';

$pdo = db();
$error = '';
$notice = '';

if (isset($_GET['logout'])) {
    session_destroy();
    header('Location: /admin.php');
    exit;
}

if (!has_any_admin() && $_SERVER['REQUEST_METHOD'] === 'POST' && ($_POST['form_action'] ?? '') === 'claim_admin') {
    if (!verify_csrf($_POST['csrf_token'] ?? null)) $error = 'Token de segurança inválido.';
    else {
        $user = trim((string)($_POST['username'] ?? ''));
        $pass = (string)($_POST['password'] ?? '');
        if (strlen($user) < 3 || strlen($pass) < 8) $error = 'Utilizador mínimo 3 caracteres e palavra-passe mínimo 8.';
        else {
            $pdo->prepare('INSERT INTO users (username, password_hash, role, created_at) VALUES (?, ?, ?, ?)')->execute([$user, password_hash($pass, PASSWORD_DEFAULT), 'admin', gmdate('c')]);
            $_SESSION['admin_user_id'] = (int)$pdo->lastInsertId();
            $_SESSION['admin_username'] = $user;
            header('Location: /admin.php');
            exit;
        }
    }
}

if (has_any_admin() && !is_admin_logged_in() && $_SERVER['REQUEST_METHOD'] === 'POST' && ($_POST['form_action'] ?? '') === 'login') {
    if (!verify_csrf($_POST['csrf_token'] ?? null)) $error = 'Token de segurança inválido.';
    else {
        $st = $pdo->prepare('SELECT * FROM users WHERE username = ? LIMIT 1');
        $st->execute([trim((string)($_POST['username'] ?? ''))]);
        $row = $st->fetch();
        if ($row && password_verify((string)($_POST['password'] ?? ''), (string)$row['password_hash'])) {
            session_regenerate_id(true);
            $_SESSION['admin_user_id'] = (int)$row['id'];
            $_SESSION['admin_username'] = (string)$row['username'];
            header('Location: /admin.php');
            exit;
        }
        $error = 'Credenciais inválidas.';
    }
}

$token = csrf_token();
if (!is_admin_logged_in()):
?><!doctype html>
<html lang="pt"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Administração — <?= e(get_setting('station_name', 'Rádio Portugal Sarthe')) ?></title>
<link href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/css/bootstrap.min.css" rel="stylesheet">
</head>
<body class="bg-light d-flex align-items-center justify-content-center min-vh-100 p-3">
  <form method="post" class="card border-0 shadow-sm rounded-4 p-4 w-100" style="max-width:420px">
    <h1 class="h4 fw-bold mb-1"><?= has_any_admin() ? 'Entrar na Administração' : 'Criar Conta Administrador' ?></h1>
    <p class="small text-muted mb-3">Bootstrap + PHP + SQLite protegido</p>
    <?php if ($error): ?><div class="alert alert-danger py-2 small"><?= e($error) ?></div><?php endif; ?>
    <input type="hidden" name="csrf_token" value="<?= e($token) ?>">
    <input type="hidden" name="form_action" value="<?= has_any_admin() ? 'login' : 'claim_admin' ?>">
    <div class="mb-3"><label class="form-label small fw-bold">Utilizador</label><input class="form-control" name="username" required autocomplete="username"></div>
    <div class="mb-3"><label class="form-label small fw-bold">Palavra-passe</label><input class="form-control" type="password" name="password" required autocomplete="<?= has_any_admin() ? 'current-password' : 'new-password' ?>"></div>
    <button class="btn btn-dark w-100 fw-bold" type="submit"><?= has_any_admin() ? 'Entrar' : 'Criar Administrador' ?></button>
  </form>
</body></html>
<?php exit; endif;

$tab = (string)($_GET['tab'] ?? 'resumo');

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    if (!verify_csrf($_POST['csrf_token'] ?? null)) $error = 'Token CSRF inválido.';
    else {
        $act = (string)($_POST['form_action'] ?? '');
        try {
            if ($act === 'save_page') {
                $id = (int)($_POST['id'] ?? 0);
                $title = trim((string)($_POST['title'] ?? ''));
                $slug = slugify((string)($_POST['slug'] ?: $title));
                $parentId = (($_POST['parent_id'] ?? '') !== '') ? (int)$_POST['parent_id'] : null;
                $excerpt = trim((string)($_POST['excerpt'] ?? ''));
                $content = (string)($_POST['content'] ?? '');
                $imageUrl = safe_url((string)($_POST['image_url'] ?? ''));
                if (!empty($_FILES['image_file']['name'])) $imageUrl = handle_image_upload($_FILES['image_file']);
                $status = ($_POST['status'] ?? 'published') === 'draft' ? 'draft' : 'published';
                $showInMenu = !empty($_POST['show_in_menu']) ? 1 : 0;
                $now = gmdate('Y-m-d H:i');
                if ($id > 0) {
                    if ($parentId === $id) $parentId = null;
                    $pdo->prepare('UPDATE pages SET parent_id=?, title=?, slug=?, excerpt=?, content=?, image_url=?, status=?, show_in_menu=?, updated_at=? WHERE id=?')
                        ->execute([$parentId, $title, $slug, $excerpt, $content, $imageUrl, $status, $showInMenu, $now, $id]);
                    $notice = 'Página atualizada.';
                } else {
                    $ord = (int)$pdo->query('SELECT COALESCE(MAX(sort_order),-1)+1 FROM pages')->fetchColumn();
                    $pdo->prepare('INSERT INTO pages (parent_id, title, slug, excerpt, content, image_url, status, show_in_menu, sort_order, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)')
                        ->execute([$parentId, $title, $slug, $excerpt, $content, $imageUrl, $status, $showInMenu, $ord, $now, $now]);
                    $notice = 'Página criada.';
                }
            } elseif ($act === 'delete_page') {
                $pdo->prepare('DELETE FROM pages WHERE id=?')->execute([(int)$_POST['id']]);
                $notice = 'Página eliminada.';
            } elseif ($act === 'add_menu') {
                $label = mb_strtoupper(trim((string)($_POST['label'] ?? '')));
                $pageId = (($_POST['page_id'] ?? '') !== '') ? (int)$_POST['page_id'] : null;
                $parentId = (($_POST['parent_id'] ?? '') !== '') ? (int)$_POST['parent_id'] : null;
                $url = $pageId ? '' : safe_url((string)($_POST['custom_url'] ?? ''));
                $ord = (int)$pdo->query('SELECT COALESCE(MAX(sort_order),-1)+1 FROM menu_items')->fetchColumn();
                $pdo->prepare('INSERT INTO menu_items (parent_id, label, page_id, custom_url, sort_order) VALUES (?,?,?,?,?)')->execute([$parentId, $label, $pageId, $url, $ord]);
                $notice = 'Item adicionado ao menu.';
            } elseif ($act === 'delete_menu') {
                $pdo->prepare('DELETE FROM menu_items WHERE id=?')->execute([(int)$_POST['id']]);
                $notice = 'Item removido do menu.';
            } elseif ($act === 'save_radio') {
                foreach (['station_name','stream_url','show_name','show_host','show_hours','host_initials','messenger_url','messenger_title','messenger_subtitle','contact_email','ticker_label'] as $k) {
                    if (isset($_POST[$k])) set_setting($k, trim((string)$_POST[$k]));
                }
                if (isset($_POST['ticker_px_per_sec'])) {
                    set_setting('ticker_px_per_sec', (string)max(12, min(80, (int)$_POST['ticker_px_per_sec'])));
                }
                if (isset($_POST['ticker_speed'])) {
                    set_setting('ticker_speed', (string)max(25, min(240, (int)$_POST['ticker_speed'])));
                }
                foreach (['social_facebook','social_instagram','social_youtube','social_tiktok','social_twitter','social_whatsapp'] as $sk) {
                    if (isset($_POST[$sk])) set_setting($sk, safe_url((string)$_POST[$sk]));
                }
                if (!empty($_POST['remove_logo'])) {
                    set_setting('logo_url', '');
                } elseif (!empty($_FILES['logo_file']['name'])) {
                    set_setting('logo_url', handle_image_upload($_FILES['logo_file']));
                } elseif (isset($_POST['logo_url'])) {
                    set_setting('logo_url', safe_url((string)$_POST['logo_url']));
                }
                $notice = 'Identidade, streaming, ticker e redes sociais guardados.';
            } elseif ($act === 'save_block') {
                $pdo->prepare('UPDATE home_blocks SET title=?, subtitle=?, category_filter=?, item_limit=?, enabled=? WHERE id=?')
                    ->execute([trim((string)$_POST['title']), trim((string)$_POST['subtitle']), trim((string)$_POST['category_filter']), max(1, (int)$_POST['item_limit']), !empty($_POST['enabled']) ? 1 : 0, (int)$_POST['id']]);
                $notice = 'Bloco atualizado.';
            } elseif ($act === 'add_show') {
                $ord = (int)$pdo->query('SELECT COALESCE(MAX(sort_order),-1)+1 FROM shows')->fetchColumn();
                $pdo->prepare('INSERT INTO shows (time_range, title, host, sort_order) VALUES (?,?,?,?)')->execute([trim((string)$_POST['time_range']), trim((string)$_POST['title']), trim((string)$_POST['host']), $ord]);
                $notice = 'Programa adicionado.';
            } elseif ($act === 'delete_show') {
                $pdo->prepare('DELETE FROM shows WHERE id=?')->execute([(int)$_POST['id']]);
                $notice = 'Programa removido.';
            } elseif ($act === 'add_team') {
                $photo = safe_url((string)($_POST['photo_url'] ?? ''));
                if (!empty($_FILES['photo_file']['name'])) $photo = handle_image_upload($_FILES['photo_file']);
                $ord = (int)$pdo->query('SELECT COALESCE(MAX(sort_order),-1)+1 FROM team_members')->fetchColumn();
                $pdo->prepare('INSERT INTO team_members (name, role, show_label, bio, photo_url, sort_order) VALUES (?,?,?,?,?,?)')
                    ->execute([trim((string)$_POST['name']), trim((string)$_POST['role']), trim((string)$_POST['show_label']), trim((string)$_POST['bio']), $photo, $ord]);
                $notice = 'Membro adicionado à equipa.';
            } elseif ($act === 'delete_team') {
                $pdo->prepare('DELETE FROM team_members WHERE id=?')->execute([(int)$_POST['id']]);
                $notice = 'Membro removido da equipa.';
            } elseif ($act === 'add_schedule') {
                $day = in_array($_POST['day_key'] ?? '', ['seg','ter','qua','qui','sex','sab','dom'], true) ? $_POST['day_key'] : 'seg';
                $pdo->prepare('INSERT INTO schedule_shows (day_key, start_time, end_time, title, host, description) VALUES (?,?,?,?,?,?)')
                    ->execute([$day, trim((string)$_POST['start_time']), trim((string)$_POST['end_time']), trim((string)$_POST['title']), trim((string)$_POST['host']), trim((string)$_POST['description'])]);
                $notice = 'Programa adicionado à grelha semanal.';
            } elseif ($act === 'delete_schedule') {
                $pdo->prepare('DELETE FROM schedule_shows WHERE id=?')->execute([(int)$_POST['id']]);
                $notice = 'Programa removido da grelha semanal.';
            } elseif ($act === 'add_ad') {
                $img = safe_url((string)($_POST['image_url'] ?? ''));
                if (!empty($_FILES['ad_image']['name'])) $img = handle_image_upload($_FILES['ad_image']);
                $pdo->prepare('INSERT INTO ads (name, slot, label, advertiser, bg_color, image_url, target_url, active, clicks, created_at) VALUES (?,?,?,?,?,?,?,1,0,?)')
                    ->execute([trim((string)$_POST['name']), ($_POST['slot'] ?? 'sidebar') === 'inline' ? 'inline' : 'sidebar', trim((string)$_POST['label']), trim((string)$_POST['advertiser']), trim((string)$_POST['bg_color']), $img, safe_url((string)$_POST['target_url']), gmdate('Y-m-d H:i')]);
                $notice = 'Anúncio criado.';
            } elseif ($act === 'toggle_ad') {
                $pdo->prepare('UPDATE ads SET active = CASE WHEN active = 1 THEN 0 ELSE 1 END WHERE id=?')->execute([(int)$_POST['id']]);
                $notice = 'Anúncio atualizado.';
            } elseif ($act === 'delete_ad') {
                $pdo->prepare('DELETE FROM ads WHERE id=?')->execute([(int)$_POST['id']]);
                $notice = 'Anúncio eliminado.';
            } elseif ($act === 'save_rss_options') {
                set_setting('rss_global_approval', !empty($_POST['rss_global_approval']) ? '1' : '0');
                set_setting('rss_publish_as_admin', !empty($_POST['rss_publish_as_admin']) ? '1' : '0');
                set_setting('rss_default_author', trim((string)($_POST['rss_default_author'] ?? 'Admin')) ?: 'Admin');
                $notice = 'Opções de publicação RSS guardadas.';
            } elseif ($act === 'sync_rss') {
                $fid = (($_POST['feed_id'] ?? '') !== '') ? (int)$_POST['feed_id'] : null;
                $res = sync_rss_feeds($fid);
                $notice = "RSS sincronizado: {$res['inserted']} publicadas/importadas, {$res['skipped']} duplicadas ignoradas" . (count($res['errors']) ? ' · Avisos: ' . implode('; ', $res['errors']) : '');
            } elseif ($act === 'add_feed') {
                $pdo->prepare('INSERT INTO rss_feeds (name, url, category, auto_import, manual_approval, interval_minutes, active) VALUES (?,?,?,?,?,?,1)')
                    ->execute([trim((string)$_POST['name']), trim((string)$_POST['url']), trim((string)$_POST['category']), !empty($_POST['auto_import']) ? 1 : 0, !empty($_POST['manual_approval']) ? 1 : 0, max(5, (int)$_POST['interval_minutes'])]);
                $notice = 'Feed RSS adicionado.';
            } elseif ($act === 'delete_feed') {
                $pdo->prepare('DELETE FROM rss_feeds WHERE id=?')->execute([(int)$_POST['id']]);
                $notice = 'Feed RSS eliminado.';
            } elseif ($act === 'add_news') {
                $img = safe_url((string)($_POST['image_url'] ?? ''));
                if (!empty($_FILES['news_image']['name'])) $img = handle_image_upload($_FILES['news_image']);
                $feat = !empty($_POST['is_featured']) ? 1 : 0;
                if ($feat === 1) $pdo->exec('UPDATE news SET is_featured = 0');
                $author = get_setting('rss_default_author', 'Admin') ?: 'Admin';
                $pdo->prepare('INSERT INTO news (guid, title, summary, content, category, image_url, source_name, status, is_featured, published_at) VALUES (?,?,?,?,?,?,?,?,?,?)')
                    ->execute(['manual-' . bin2hex(random_bytes(6)), trim((string)$_POST['title']), trim((string)$_POST['summary']), (string)$_POST['content'], trim((string)$_POST['category']), $img, $author, 'published', $feat, gmdate('Y-m-d H:i')]);
                $notice = 'Notícia publicada.';
            } elseif ($act === 'news_status') {
                $st = in_array($_POST['status'] ?? '', ['published','rejected','pending'], true) ? $_POST['status'] : 'published';
                $pdo->prepare('UPDATE news SET status=? WHERE id=?')->execute([$st, (int)$_POST['id']]);
                $notice = 'Estado atualizado.';
            } elseif ($act === 'news_feature') {
                $pdo->exec('UPDATE news SET is_featured = 0');
                $pdo->prepare("UPDATE news SET is_featured = 1, status = 'published' WHERE id=?")->execute([(int)$_POST['id']]);
                $notice = 'Notícia definida como DESTAQUE.';
            } elseif ($act === 'delete_news') {
                $pdo->prepare('DELETE FROM news WHERE id=?')->execute([(int)$_POST['id']]);
                $notice = 'Notícia eliminada.';
            } elseif ($act === 'save_weather') {
                set_setting('weather_city', mb_strtoupper(trim((string)$_POST['city'])));
                set_setting('weather_lat', trim((string)$_POST['lat']));
                set_setting('weather_lon', trim((string)$_POST['lon']));
                set_setting('weather_auto', !empty($_POST['auto']) ? '1' : '0');
                set_setting('weather_interval', (string)max(5, (int)$_POST['interval']));
                $notice = 'Meteorologia guardada.';
            } elseif ($act === 'save_pwa') {
                foreach (['pwa_name','pwa_short_name','pwa_description','pwa_theme_color','pwa_bg_color','pwa_display','pwa_orientation','pwa_sw_strategy','pwa_sw_version'] as $k) {
                    if (isset($_POST[$k])) set_setting($k, trim((string)$_POST[$k]));
                }
                if (!empty($_FILES['pwa_icon_file']['name'])) set_setting('pwa_icon_url', handle_image_upload($_FILES['pwa_icon_file']));
                if (!empty($_FILES['pwa_splash_file']['name'])) set_setting('pwa_splash_url', handle_image_upload($_FILES['pwa_splash_file']));
                $notice = 'Aplicação PWA guardada.';
            } elseif ($act === 'toggle_request') {
                $pdo->prepare('UPDATE song_requests SET handled = CASE WHEN handled = 1 THEN 0 ELSE 1 END WHERE id=?')->execute([(int)$_POST['id']]);
                $notice = 'Pedido atualizado.';
            } elseif ($act === 'delete_request') {
                $pdo->prepare('DELETE FROM song_requests WHERE id=?')->execute([(int)$_POST['id']]);
                $notice = 'Pedido eliminado.';
            } elseif ($act === 'add_photo') {
                $img = safe_url((string)($_POST['image_url'] ?? ''));
                if (!empty($_FILES['photo_file']['name'])) $img = handle_image_upload($_FILES['photo_file']);
                if ($img === '') throw new RuntimeException('Indique o URL ou envie uma imagem.');
                $ord = (int)$pdo->query('SELECT COALESCE(MAX(sort_order),-1)+1 FROM photos')->fetchColumn();
                $pdo->prepare('INSERT INTO photos (title, caption, category, image_url, sort_order, created_at) VALUES (?,?,?,?,?,?)')
                    ->execute([trim((string)$_POST['title']), trim((string)$_POST['caption']), trim((string)($_POST['category'] ?: 'Eventos')), $img, $ord, gmdate('Y-m-d H:i')]);
                $notice = 'Foto adicionada à galeria.';
            } elseif ($act === 'delete_photo') {
                $pdo->prepare('DELETE FROM photos WHERE id=?')->execute([(int)$_POST['id']]);
                $notice = 'Foto eliminada.';
            } elseif ($act === 'add_video') {
                $vurl = trim((string)($_POST['url'] ?? ''));
                if (!video_embed_info($vurl)) throw new RuntimeException('URL inválido. Use YouTube, Vimeo, Dailymotion ou .mp4.');
                $ord = (int)$pdo->query('SELECT COALESCE(MAX(sort_order),-1)+1 FROM videos')->fetchColumn();
                $pdo->prepare('INSERT INTO videos (title, description, url, enabled, sort_order, created_at) VALUES (?,?,?,1,?,?)')
                    ->execute([trim((string)$_POST['title']), trim((string)$_POST['description']), $vurl, $ord, gmdate('Y-m-d H:i')]);
                $notice = 'Vídeo adicionado.';
            } elseif ($act === 'toggle_video') {
                $pdo->prepare('UPDATE videos SET enabled = CASE WHEN enabled = 1 THEN 0 ELSE 1 END WHERE id=?')->execute([(int)$_POST['id']]);
                $notice = 'Estado do vídeo atualizado.';
            } elseif ($act === 'delete_video') {
                $pdo->prepare('DELETE FROM videos WHERE id=?')->execute([(int)$_POST['id']]);
                $notice = 'Vídeo eliminado.';
            } elseif ($act === 'save_contact_email') {
                $em = sanitize_email_header((string)($_POST['contact_email'] ?? ''), 160);
                if (!filter_var($em, FILTER_VALIDATE_EMAIL)) throw new RuntimeException('Indique um email válido.');
                set_setting('contact_email', $em);
                $notice = 'Email de destino guardado.';
            } elseif ($act === 'toggle_contact_read') {
                $pdo->prepare('UPDATE contact_messages SET is_read = CASE WHEN is_read = 1 THEN 0 ELSE 1 END WHERE id=?')->execute([(int)$_POST['id']]);
                $notice = 'Mensagem atualizada.';
            } elseif ($act === 'delete_contact') {
                $pdo->prepare('DELETE FROM contact_messages WHERE id=?')->execute([(int)$_POST['id']]);
                $notice = 'Mensagem eliminada.';
            } elseif ($act === 'change_password') {
                $np = (string)($_POST['new_password'] ?? '');
                if (strlen($np) < 8) $error = 'Mínimo 8 caracteres.';
                else {
                    $pdo->prepare('UPDATE users SET password_hash=? WHERE id=?')->execute([password_hash($np, PASSWORD_DEFAULT), (int)$_SESSION['admin_user_id']]);
                    $notice = 'Palavra-passe atualizada.';
                }
            }
        } catch (Throwable $ex) {
            $error = $ex->getMessage();
        }
    }
}

$pages = $pdo->query('SELECT * FROM pages ORDER BY sort_order ASC, id ASC')->fetchAll();
$menus = $pdo->query('SELECT m.*, p.title AS page_title FROM menu_items m LEFT JOIN pages p ON m.page_id = p.id ORDER BY m.sort_order ASC, m.id ASC')->fetchAll();
$blocks = $pdo->query('SELECT * FROM home_blocks ORDER BY sort_order ASC')->fetchAll();
$ads = $pdo->query('SELECT * FROM ads ORDER BY id DESC')->fetchAll();
$feeds = $pdo->query('SELECT * FROM rss_feeds ORDER BY id DESC')->fetchAll();
$news = $pdo->query('SELECT * FROM news ORDER BY is_featured DESC, published_at DESC, id DESC LIMIT 60')->fetchAll();
$shows = $pdo->query('SELECT * FROM shows ORDER BY sort_order ASC, id ASC')->fetchAll();
$teamMembers = $pdo->query('SELECT * FROM team_members ORDER BY sort_order ASC, id ASC')->fetchAll();
$scheduleShows = $pdo->query('SELECT * FROM schedule_shows ORDER BY day_key ASC, start_time ASC')->fetchAll();
$requests = $pdo->query('SELECT * FROM song_requests ORDER BY id DESC')->fetchAll();
$photos = $pdo->query('SELECT * FROM photos ORDER BY sort_order ASC, id DESC')->fetchAll();
$videos = $pdo->query('SELECT * FROM videos ORDER BY sort_order ASC, id DESC')->fetchAll();
$contactMessages = $pdo->query('SELECT * FROM contact_messages ORDER BY id DESC')->fetchAll();
$editPageId = isset($_GET['edit_page']) ? (int)$_GET['edit_page'] : 0;
$editPage = null;
foreach ($pages as $pg) if ((int)$pg['id'] === $editPageId) $editPage = $pg;

$navTabs = [
    'resumo' => ['bi-speedometer2', 'Resumo'],
    'paginas' => ['bi-file-earmark-text', 'Páginas e Subpáginas'],
    'menus' => ['bi-list-nested', 'Menus e Submenus'],
    'blocos' => ['bi-grid-1x2', 'Blocos e Emissão'],
    'equipa' => ['bi-people', 'Equipa e Grelha'],
    'fotos' => ['bi-images', 'Fotos'],
    'videos' => ['bi-play-btn', 'Vídeos'],
    'noticias' => ['bi-rss', 'Notícias e RSS'],
    'publicidade' => ['bi-megaphone', 'Publicidade'],
    'meteorologia' => ['bi-cloud-sun', 'Meteorologia'],
    'pwa' => ['bi-phone', 'Aplicação PWA'],
    'pedidos' => ['bi-music-note-beamed', 'Pedidos Musicais'],
    'contactos' => ['bi-envelope', 'Contactos'],
    'seguranca' => ['bi-shield-lock', 'Segurança SQLite'],
];
?><!doctype html>
<html lang="pt">
<head>
  <meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
  <title>Administração — Rádio Portugal Sarthe</title>
  <link href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/css/bootstrap.min.css" rel="stylesheet">
  <link href="https://cdn.jsdelivr.net/npm/bootstrap-icons@1.11.3/font/bootstrap-icons.min.css" rel="stylesheet">
  <style>
    body { background: #F3F6FA; }
    .rps-sidebar { background: #0C1421; min-height: 100vh; }
    @media (max-width: 991.98px) { .rps-sidebar { min-height: auto; } }
    .rps-sidebar .nav-link { color: #CBD5E1; font-size: 13px; font-weight: 600; border-radius: 8px; }
    .rps-sidebar .nav-link.active, .rps-sidebar .nav-link:hover { background: #C81E1E; color: #fff; }
    .drag-item { cursor: grab; }
    .drag-item.over { outline: 2px solid #C81E1E; background: #FEF2F2 !important; }
  </style>
</head>
<body>
<div class="container-fluid p-0">
  <div class="row g-0">
    <aside class="col-12 col-lg-3 col-xl-2 rps-sidebar text-white d-flex flex-column p-3">
      <div class="pb-3 mb-3 border-bottom border-secondary-subtle">
        <div class="fw-bold">Rádio Portugal Sarthe</div>
        <small class="text-secondary">Bootstrap + PHP + SQLite</small>
      </div>
      <nav class="nav flex-lg-column flex-nowrap overflow-auto gap-1 flex-grow-1 pb-2">
        <?php foreach ($navTabs as $k => [$icon, $label]): ?>
          <a href="?tab=<?= e($k) ?>" class="nav-link text-nowrap <?= $tab === $k ? 'active' : '' ?>">
            <i class="bi <?= e($icon) ?> me-2"></i><?= e($label) ?>
          </a>
        <?php endforeach; ?>
      </nav>
      <div class="d-flex gap-2 pt-3 border-top border-secondary-subtle">
        <a href="/" class="btn btn-light btn-sm fw-bold flex-grow-1">Ver Site</a>
        <a href="?logout=1" class="btn btn-danger btn-sm fw-bold">Sair</a>
      </div>
    </aside>

    <main class="col-12 col-lg-9 col-xl-10 p-4">
      <?php if ($notice): ?><div class="alert alert-success py-2 small fw-semibold"><?= e($notice) ?></div><?php endif; ?>
      <?php if ($error): ?><div class="alert alert-danger py-2 small fw-semibold"><?= e($error) ?></div><?php endif; ?>

      <?php if ($tab === 'resumo'): ?>
        <h1 class="h4 fw-bold mb-3">Resumo Geral</h1>
        <div class="row g-3">
          <?php foreach ([
            ['Páginas', count($pages), 'paginas'],
            ['Menus', count($menus), 'menus'],
            ['Notícias', count($news), 'noticias'],
            ['Feeds RSS', count($feeds), 'noticias'],
            ['Pedidos Musicais', count($requests), 'pedidos'],
          ] as [$lbl, $val, $t]): ?>
            <div class="col-6 col-md-4 col-xl">
              <a href="?tab=<?= e($t) ?>" class="card border-0 shadow-sm rounded-4 p-3 text-decoration-none text-dark">
                <small class="text-muted fw-semibold"><?= e($lbl) ?></small>
                <div class="h2 fw-bold mb-0"><?= (int)$val ?></div>
              </a>
            </div>
          <?php endforeach; ?>
        </div>

      <?php elseif ($tab === 'paginas'): ?>
        <h1 class="h4 fw-bold mb-3">Páginas e Subpáginas (Drag &amp; Drop)</h1>
        <div class="card border-0 shadow-sm rounded-4 p-4 mb-4">
          <h2 class="h6 fw-bold mb-3"><?= $editPage ? 'Editar Página' : 'Nova Página' ?></h2>
          <form method="post" enctype="multipart/form-data">
            <input type="hidden" name="csrf_token" value="<?= e($token) ?>">
            <input type="hidden" name="form_action" value="save_page">
            <input type="hidden" name="id" value="<?= $editPage ? (int)$editPage['id'] : 0 ?>">
            <div class="row g-3">
              <div class="col-md-6"><label class="form-label small fw-bold">Título</label><input class="form-control" name="title" required value="<?= e((string)($editPage['title'] ?? '')) ?>"></div>
              <div class="col-md-6"><label class="form-label small fw-bold">Slug (URL)</label><input class="form-control" name="slug" value="<?= e((string)($editPage['slug'] ?? '')) ?>"></div>
              <div class="col-md-6"><label class="form-label small fw-bold">Página Pai</label>
                <select class="form-select" name="parent_id"><option value="">Nível principal</option>
                  <?php foreach ($pages as $opt): if ($editPage && (int)$opt['id'] === (int)$editPage['id']) continue; ?>
                    <option value="<?= (int)$opt['id'] ?>" <?= ($editPage && (int)$editPage['parent_id'] === (int)$opt['id']) ? 'selected' : '' ?>><?= e((string)$opt['title']) ?></option>
                  <?php endforeach; ?>
                </select>
              </div>
              <div class="col-md-6"><label class="form-label small fw-bold">Estado</label>
                <select class="form-select" name="status">
                  <option value="published" <?= ($editPage['status'] ?? '') !== 'draft' ? 'selected' : '' ?>>Publicada</option>
                  <option value="draft" <?= ($editPage['status'] ?? '') === 'draft' ? 'selected' : '' ?>>Rascunho</option>
                </select>
              </div>
              <div class="col-12"><label class="form-label small fw-bold">Resumo</label><input class="form-control" name="excerpt" value="<?= e((string)($editPage['excerpt'] ?? '')) ?>"></div>
              <div class="col-md-6"><label class="form-label small fw-bold">URL Imagem</label><input class="form-control" name="image_url" value="<?= e((string)($editPage['image_url'] ?? '')) ?>"></div>
              <div class="col-md-6"><label class="form-label small fw-bold">Ou enviar imagem</label><input class="form-control" type="file" name="image_file" accept="image/*"></div>
              <div class="col-12"><label class="form-label small fw-bold">Conteúdo</label><textarea class="form-control" name="content" rows="4"><?= e((string)($editPage['content'] ?? '')) ?></textarea></div>
              <div class="col-12">
                <div class="form-check"><input class="form-check-input" type="checkbox" name="show_in_menu" id="sim" <?= ($editPage['show_in_menu'] ?? 1) ? 'checked' : '' ?>><label class="form-check-label small" for="sim">Mostrar no menu</label></div>
              </div>
            </div>
            <div class="mt-3"><button class="btn btn-dark fw-bold" type="submit">Guardar Página</button><?php if ($editPage): ?> <a href="?tab=paginas" class="btn btn-outline-secondary">Cancelar</a><?php endif; ?></div>
          </form>
        </div>
        <div class="card border-0 shadow-sm rounded-4 overflow-hidden">
          <div class="card-header bg-white small text-muted fw-semibold">Arraste as páginas para reordenar</div>
          <ul class="list-group list-group-flush drag-list" data-endpoint="reorder_pages">
            <?php foreach ($pages as $pg): ?>
              <li class="list-group-item drag-item d-flex flex-wrap justify-content-between align-items-center gap-2" draggable="true" data-id="<?= (int)$pg['id'] ?>" data-parent="<?= e((string)($pg['parent_id'] ?? '')) ?>">
                <div><i class="bi bi-grip-vertical text-muted me-2"></i><strong><?= $pg['parent_id'] ? '↳ ' : '' ?><?= e((string)$pg['title']) ?></strong> <small class="text-muted">/<?= e((string)$pg['slug']) ?></small></div>
                <div class="d-flex gap-2">
                  <a href="?tab=paginas&edit_page=<?= (int)$pg['id'] ?>" class="btn btn-sm btn-outline-secondary">Editar</a>
                  <form method="post" onsubmit="return confirm('Eliminar?')"><input type="hidden" name="csrf_token" value="<?= e($token) ?>"><input type="hidden" name="form_action" value="delete_page"><input type="hidden" name="id" value="<?= (int)$pg['id'] ?>"><button class="btn btn-sm btn-danger" type="submit">Eliminar</button></form>
                </div>
              </li>
            <?php endforeach; ?>
          </ul>
        </div>

      <?php elseif ($tab === 'menus'): ?>
        <h1 class="h4 fw-bold mb-3">Menus e Submenus (Drag &amp; Drop)</h1>
        <div class="row g-4 mb-4">
          <div class="col-md-6">
            <div class="card border-0 shadow-sm rounded-4 p-4 h-100">
              <h2 class="h6 fw-bold mb-3">Escolher páginas no menu</h2>
              <?php foreach ($pages as $pg): ?>
                <div class="form-check form-switch py-1 border-bottom">
                  <input class="form-check-input" type="checkbox" <?= $pg['show_in_menu'] ? 'checked' : '' ?> onchange="togglePageMenu(<?= (int)$pg['id'] ?>, this.checked)">
                  <label class="form-check-label small fw-semibold"><?= e((string)$pg['title']) ?></label>
                </div>
              <?php endforeach; ?>
            </div>
          </div>
          <div class="col-md-6">
            <div class="card border-0 shadow-sm rounded-4 p-4 h-100">
              <h2 class="h6 fw-bold mb-3">Adicionar item / submenu</h2>
              <form method="post">
                <input type="hidden" name="csrf_token" value="<?= e($token) ?>">
                <input type="hidden" name="form_action" value="add_menu">
                <div class="mb-2"><input class="form-control" name="label" placeholder="Texto do menu" required></div>
                <div class="mb-2"><select class="form-select" name="page_id"><option value="">URL externo</option><?php foreach ($pages as $pg): ?><option value="<?= (int)$pg['id'] ?>"><?= e((string)$pg['title']) ?></option><?php endforeach; ?></select></div>
                <div class="mb-2"><input class="form-control" name="custom_url" placeholder="https://..."></div>
                <div class="mb-3"><select class="form-select" name="parent_id"><option value="">Nível principal</option><?php foreach ($menus as $mm): if ($mm['parent_id'] !== null) continue; ?><option value="<?= (int)$mm['id'] ?>"><?= e((string)$mm['label']) ?></option><?php endforeach; ?></select></div>
                <button class="btn btn-dark fw-bold w-100" type="submit">Adicionar ao Menu</button>
              </form>
            </div>
          </div>
        </div>
        <div class="card border-0 shadow-sm rounded-4 overflow-hidden">
          <div class="card-header bg-white small text-muted fw-semibold">Arraste para mudar a ordem</div>
          <ul class="list-group list-group-flush drag-list" data-endpoint="reorder_menus">
            <?php foreach ($menus as $m): ?>
              <li class="list-group-item drag-item d-flex justify-content-between align-items-center" draggable="true" data-id="<?= (int)$m['id'] ?>" data-parent="<?= e((string)($m['parent_id'] ?? '')) ?>">
                <div><i class="bi bi-grip-vertical text-muted me-2"></i><strong><?= $m['parent_id'] ? '↳ ' : '' ?><?= e((string)$m['label']) ?></strong> <small class="text-muted"><?= e((string)($m['page_title'] ?: $m['custom_url'])) ?></small></div>
                <form method="post"><input type="hidden" name="csrf_token" value="<?= e($token) ?>"><input type="hidden" name="form_action" value="delete_menu"><input type="hidden" name="id" value="<?= (int)$m['id'] ?>"><button class="btn btn-sm btn-danger" type="submit">Remover</button></form>
              </li>
            <?php endforeach; ?>
          </ul>
        </div>

      <?php elseif ($tab === 'blocos'): ?>
        <h1 class="h4 fw-bold mb-3">Blocos da Página Inicial e Emissão</h1>
        <div class="card border-0 shadow-sm rounded-4 overflow-hidden mb-4">
          <div class="card-header bg-white small text-muted fw-semibold">Ordem dos blocos (Drag &amp; Drop)</div>
          <ul class="list-group list-group-flush drag-list" data-endpoint="reorder_blocks">
            <?php foreach ($blocks as $b): ?>
              <li class="list-group-item drag-item" draggable="true" data-id="<?= (int)$b['id'] ?>" data-enabled="<?= (int)$b['enabled'] ?>">
                <form method="post" class="row g-2 align-items-center">
                  <input type="hidden" name="csrf_token" value="<?= e($token) ?>">
                  <input type="hidden" name="form_action" value="save_block">
                  <input type="hidden" name="id" value="<?= (int)$b['id'] ?>">
                  <div class="col-md-3"><input class="form-control form-control-sm" name="title" value="<?= e((string)$b['title']) ?>"></div>
                  <div class="col-md-3"><input class="form-control form-control-sm" name="subtitle" value="<?= e((string)$b['subtitle']) ?>"></div>
                  <div class="col-md-2"><input class="form-control form-control-sm" name="category_filter" value="<?= e((string)$b['category_filter']) ?>"></div>
                  <div class="col-md-1"><input class="form-control form-control-sm" type="number" name="item_limit" min="1" max="20" value="<?= (int)$b['item_limit'] ?>"></div>
                  <div class="col-md-1"><div class="form-check"><input class="form-check-input" type="checkbox" name="enabled" <?= $b['enabled'] ? 'checked' : '' ?>></div></div>
                  <div class="col-md-2 text-end"><button class="btn btn-sm btn-dark w-100" type="submit">Guardar</button></div>
                </form>
              </li>
            <?php endforeach; ?>
          </ul>
        </div>
        <div class="card border-0 shadow-sm rounded-4 p-4 mb-4">
          <h2 class="h6 fw-bold mb-3">Identidade do Site, Logótipo, Streaming, Ticker e Redes Sociais</h2>
          <form method="post" enctype="multipart/form-data" class="row g-3">
            <input type="hidden" name="csrf_token" value="<?= e($token) ?>">
            <input type="hidden" name="form_action" value="save_radio">
            <div class="col-md-6"><label class="form-label small fw-bold">Nome do site / rádio</label><input class="form-control" name="station_name" value="<?= e(get_setting('station_name')) ?>" required></div>
            <div class="col-md-6"><label class="form-label small fw-bold">URL do Streaming (MP3 / AAC)</label><input class="form-control" name="stream_url" value="<?= e(get_setting('stream_url')) ?>" placeholder="https://servidor/stream"></div>
            <div class="col-md-5"><label class="form-label small fw-bold">URL do Logótipo (opcional)</label><input class="form-control" name="logo_url" value="<?= e(get_setting('logo_url')) ?>" placeholder="https://..."></div>
            <div class="col-md-5"><label class="form-label small fw-bold">Ou enviar imagem do logótipo</label><input class="form-control" type="file" name="logo_file" accept="image/*"></div>
            <div class="col-md-2 d-flex align-items-end"><div class="form-check mb-2"><input class="form-check-input" type="checkbox" name="remove_logo" id="rmlogo"><label class="form-check-label small" for="rmlogo">Repor padrão</label></div></div>
            <div class="col-md-6"><label class="form-label small fw-bold">Etiqueta das Últimas Notícias</label><input class="form-control" name="ticker_label" value="<?= e(get_setting('ticker_label', 'ÚLTIMAS NOTÍCIAS')) ?>"></div>
            <div class="col-md-6"><label class="form-label small fw-bold">Velocidade do Ticker (px/seg — 15 muito lento · 22 lento · 36 normal)</label><input class="form-control" type="number" min="12" max="80" name="ticker_px_per_sec" value="<?= e(get_setting('ticker_px_per_sec', '22')) ?>"></div>
            <div class="col-md-3"><label class="form-label small fw-bold">Programa NO AR</label><input class="form-control" name="show_name" value="<?= e(get_setting('show_name')) ?>"></div>
            <div class="col-md-3"><label class="form-label small fw-bold">Locutor</label><input class="form-control" name="show_host" value="<?= e(get_setting('show_host')) ?>"></div>
            <div class="col-md-3"><label class="form-label small fw-bold">Horário</label><input class="form-control" name="show_hours" value="<?= e(get_setting('show_hours')) ?>"></div>
            <div class="col-md-3"><label class="form-label small fw-bold">Iniciais Avatar</label><input class="form-control" name="host_initials" value="<?= e(get_setting('host_initials')) ?>"></div>
            <div class="col-md-4"><label class="form-label small fw-bold">Título Messenger</label><input class="form-control" name="messenger_title" value="<?= e(get_setting('messenger_title')) ?>"></div>
            <div class="col-md-4"><label class="form-label small fw-bold">Subtítulo Messenger</label><input class="form-control" name="messenger_subtitle" value="<?= e(get_setting('messenger_subtitle')) ?>"></div>
            <div class="col-md-4"><label class="form-label small fw-bold">Link Messenger</label><input class="form-control" name="messenger_url" value="<?= e(get_setting('messenger_url')) ?>"></div>
            <div class="col-md-12"><label class="form-label small fw-bold">Email de destino do formulário de contactos</label><input class="form-control" type="email" name="contact_email" value="<?= e(get_setting('contact_email', 'estudio@radioportugalsarthe.fr')) ?>"></div>
            <div class="col-12 pt-2 border-top"><h3 class="h6 fw-bold mb-0">Redes Sociais</h3></div>
            <div class="col-md-4"><label class="form-label small fw-bold">Facebook</label><input class="form-control" type="url" name="social_facebook" value="<?= e(get_setting('social_facebook')) ?>" placeholder="https://facebook.com/..."></div>
            <div class="col-md-4"><label class="form-label small fw-bold">Instagram</label><input class="form-control" type="url" name="social_instagram" value="<?= e(get_setting('social_instagram')) ?>" placeholder="https://instagram.com/..."></div>
            <div class="col-md-4"><label class="form-label small fw-bold">YouTube</label><input class="form-control" type="url" name="social_youtube" value="<?= e(get_setting('social_youtube')) ?>" placeholder="https://youtube.com/..."></div>
            <div class="col-md-4"><label class="form-label small fw-bold">TikTok</label><input class="form-control" type="url" name="social_tiktok" value="<?= e(get_setting('social_tiktok')) ?>" placeholder="https://tiktok.com/@..."></div>
            <div class="col-md-4"><label class="form-label small fw-bold">X / Twitter</label><input class="form-control" type="url" name="social_twitter" value="<?= e(get_setting('social_twitter')) ?>" placeholder="https://x.com/..."></div>
            <div class="col-md-4"><label class="form-label small fw-bold">WhatsApp</label><input class="form-control" type="url" name="social_whatsapp" value="<?= e(get_setting('social_whatsapp')) ?>" placeholder="https://wa.me/..."></div>
            <div class="col-12"><button class="btn btn-dark fw-bold" type="submit">Guardar Definições</button></div>
          </form>
        </div>

        <div class="card border-0 shadow-sm rounded-4 p-4">
          <h2 class="h6 fw-bold mb-3">Grelha / Programas em Destaque</h2>
          <form method="post" class="row g-2 mb-3">
            <input type="hidden" name="csrf_token" value="<?= e($token) ?>">
            <input type="hidden" name="form_action" value="add_show">
            <div class="col-md-3"><input class="form-control form-control-sm" name="time_range" placeholder="Ex: 08:00 - 11:00" required></div>
            <div class="col-md-4"><input class="form-control form-control-sm" name="title" placeholder="Nome do programa" required></div>
            <div class="col-md-3"><input class="form-control form-control-sm" name="host" placeholder="Locutor" required></div>
            <div class="col-md-2"><button class="btn btn-sm btn-dark w-100 fw-bold" type="submit">Adicionar</button></div>
          </form>
          <div class="table-responsive">
            <table class="table table-sm align-middle mb-0">
              <thead><tr><th>Horário</th><th>Programa</th><th>Locutor</th><th class="text-end">Ações</th></tr></thead>
              <tbody>
                <?php foreach ($shows as $sh): ?>
                  <tr>
                    <td class="small font-monospace"><?= e((string)$sh['time_range']) ?></td>
                    <td><strong><?= e((string)$sh['title']) ?></strong></td>
                    <td class="small"><?= e((string)$sh['host']) ?></td>
                    <td class="text-end">
                      <form method="post" class="d-inline"><input type="hidden" name="csrf_token" value="<?= e($token) ?>"><input type="hidden" name="form_action" value="delete_show"><input type="hidden" name="id" value="<?= (int)$sh['id'] ?>"><button class="btn btn-sm btn-outline-danger" type="submit">Remover</button></form>
                    </td>
                  </tr>
                <?php endforeach; ?>
              </tbody>
            </table>
          </div>
        </div>

      <?php elseif ($tab === 'equipa'): ?>
        <h1 class="h4 fw-bold mb-3">Equipa e Grelha de Programação</h1>
        <div class="card border-0 shadow-sm rounded-4 p-4 mb-4">
          <h2 class="h6 fw-bold mb-3">Adicionar Membro da Equipa</h2>
          <form method="post" enctype="multipart/form-data" class="row g-2">
            <input type="hidden" name="csrf_token" value="<?= e($token) ?>"><input type="hidden" name="form_action" value="add_team">
            <div class="col-md-4"><input class="form-control" name="name" placeholder="Nome completo" required></div>
            <div class="col-md-4"><input class="form-control" name="role" placeholder="Cargo (ex: Locutor)" required></div>
            <div class="col-md-4"><input class="form-control" name="show_label" placeholder="Programa / Horário"></div>
            <div class="col-md-6"><input class="form-control" name="photo_url" placeholder="URL da foto (opcional)"></div>
            <div class="col-md-6"><input class="form-control" type="file" name="photo_file" accept="image/*"></div>
            <div class="col-12"><input class="form-control" name="bio" placeholder="Breve apresentação / biografia"></div>
            <div class="col-12"><button class="btn btn-dark fw-bold" type="submit">Adicionar Membro</button></div>
          </form>
          <div class="row g-3 mt-2">
            <?php foreach ($teamMembers as $tm): ?>
              <div class="col-md-6">
                <div class="border rounded-3 p-3 d-flex justify-content-between align-items-start gap-2">
                  <div>
                    <div class="small fw-bold text-danger text-uppercase"><?= e((string)$tm['role']) ?></div>
                    <strong><?= e((string)$tm['name']) ?></strong>
                    <?php if (!empty($tm['show_label'])): ?><div class="small text-muted"><?= e((string)$tm['show_label']) ?></div><?php endif; ?>
                  </div>
                  <form method="post"><input type="hidden" name="csrf_token" value="<?= e($token) ?>"><input type="hidden" name="form_action" value="delete_team"><input type="hidden" name="id" value="<?= (int)$tm['id'] ?>"><button class="btn btn-sm btn-outline-danger" type="submit">Eliminar</button></form>
                </div>
              </div>
            <?php endforeach; ?>
          </div>
        </div>

        <div class="card border-0 shadow-sm rounded-4 p-4">
          <h2 class="h6 fw-bold mb-3">Adicionar Programa à Grelha Semanal</h2>
          <form method="post" class="row g-2 mb-3">
            <input type="hidden" name="csrf_token" value="<?= e($token) ?>"><input type="hidden" name="form_action" value="add_schedule">
            <div class="col-md-2"><select class="form-select" name="day_key"><option value="seg">Segunda</option><option value="ter">Terça</option><option value="qua">Quarta</option><option value="qui">Quinta</option><option value="sex">Sexta</option><option value="sab">Sábado</option><option value="dom">Domingo</option></select></div>
            <div class="col-md-2"><input class="form-control" type="time" name="start_time" value="09:00" required></div>
            <div class="col-md-2"><input class="form-control" type="time" name="end_time" value="12:00" required></div>
            <div class="col-md-3"><input class="form-control" name="title" placeholder="Programa" required></div>
            <div class="col-md-3"><input class="form-control" name="host" placeholder="Locutor" required></div>
            <div class="col-md-9"><input class="form-control" name="description" placeholder="Descrição (opcional)"></div>
            <div class="col-md-3"><button class="btn btn-dark w-100 fw-bold" type="submit">Adicionar</button></div>
          </form>
          <div class="table-responsive">
            <table class="table table-sm align-middle mb-0">
              <thead><tr><th>Dia</th><th>Horário</th><th>Programa</th><th>Locutor</th><th></th></tr></thead>
              <tbody>
                <?php foreach ($scheduleShows as $ss): ?>
                  <tr>
                    <td class="text-uppercase small fw-bold"><?= e((string)$ss['day_key']) ?></td>
                    <td class="small font-monospace"><?= e((string)$ss['start_time']) ?> - <?= e((string)$ss['end_time']) ?></td>
                    <td><strong><?= e((string)$ss['title']) ?></strong></td>
                    <td class="small"><?= e((string)$ss['host']) ?></td>
                    <td class="text-end"><form method="post" class="d-inline"><input type="hidden" name="csrf_token" value="<?= e($token) ?>"><input type="hidden" name="form_action" value="delete_schedule"><input type="hidden" name="id" value="<?= (int)$ss['id'] ?>"><button class="btn btn-sm btn-outline-danger" type="submit">Remover</button></form></td>
                  </tr>
                <?php endforeach; ?>
              </tbody>
            </table>
          </div>
        </div>

      <?php elseif ($tab === 'fotos'): ?>
        <h1 class="h4 fw-bold mb-3">Galeria de Fotos</h1>
        <div class="card border-0 shadow-sm rounded-4 p-4 mb-4">
          <h2 class="h6 fw-bold mb-3">Adicionar Foto</h2>
          <form method="post" enctype="multipart/form-data" class="row g-2">
            <input type="hidden" name="csrf_token" value="<?= e($token) ?>"><input type="hidden" name="form_action" value="add_photo">
            <div class="col-md-4"><input class="form-control" name="title" placeholder="Título da foto" required></div>
            <div class="col-md-3"><input class="form-control" name="category" placeholder="Categoria (ex: Eventos)" value="Eventos"></div>
            <div class="col-md-5"><input class="form-control" name="caption" placeholder="Legenda (opcional)"></div>
            <div class="col-md-6"><input class="form-control" name="image_url" placeholder="URL da imagem"></div>
            <div class="col-md-4"><input class="form-control" type="file" name="photo_file" accept="image/*"></div>
            <div class="col-md-2"><button class="btn btn-dark fw-bold w-100" type="submit">Adicionar</button></div>
          </form>
        </div>
        <div class="row g-3">
          <?php foreach ($photos as $ph): ?>
            <div class="col-6 col-md-4">
              <div class="card border-0 shadow-sm rounded-4 overflow-hidden h-100">
                <img src="<?= e(safe_url((string)$ph['image_url'])) ?>" alt="<?= e((string)$ph['title']) ?>" class="w-100" style="height:160px;object-fit:cover">
                <div class="p-3 d-flex justify-content-between align-items-start gap-2">
                  <div class="min-w-0">
                    <div class="small fw-bold text-danger text-uppercase" style="font-size:10px"><?= e((string)$ph['category']) ?></div>
                    <strong class="d-block text-truncate"><?= e((string)$ph['title']) ?></strong>
                  </div>
                  <form method="post"><input type="hidden" name="csrf_token" value="<?= e($token) ?>"><input type="hidden" name="form_action" value="delete_photo"><input type="hidden" name="id" value="<?= (int)$ph['id'] ?>"><button class="btn btn-sm btn-outline-danger" type="submit">Eliminar</button></form>
                </div>
              </div>
            </div>
          <?php endforeach; ?>
        </div>

      <?php elseif ($tab === 'videos'): ?>
        <h1 class="h4 fw-bold mb-3">Vídeos</h1>
        <div class="card border-0 shadow-sm rounded-4 p-4 mb-4">
          <h2 class="h6 fw-bold mb-3">Incorporar Vídeo (aparece na capa e no menu Vídeos)</h2>
          <form method="post" class="row g-2">
            <input type="hidden" name="csrf_token" value="<?= e($token) ?>"><input type="hidden" name="form_action" value="add_video">
            <div class="col-md-4"><input class="form-control" name="title" placeholder="Título do vídeo" required></div>
            <div class="col-md-5"><input class="form-control" type="url" name="url" placeholder="https://www.youtube.com/watch?v=... ou .mp4" required></div>
            <div class="col-md-3"><button class="btn btn-dark fw-bold w-100" type="submit">Adicionar Vídeo</button></div>
            <div class="col-12"><input class="form-control" name="description" placeholder="Descrição (opcional)"></div>
          </form>
        </div>
        <div class="row g-3">
          <?php foreach ($videos as $vid):
            $emb = video_embed_info((string)$vid['url']);
          ?>
            <div class="col-12 col-md-6">
              <div class="card border-0 shadow-sm rounded-4 overflow-hidden h-100">
                <div class="ratio ratio-16x9 bg-dark">
                  <?php if ($emb && $emb['kind'] === 'iframe'): ?>
                    <iframe src="<?= e($emb['src']) ?>" title="<?= e((string)$vid['title']) ?>" loading="lazy" allowfullscreen></iframe>
                  <?php elseif ($emb): ?>
                    <video src="<?= e($emb['src']) ?>" controls class="w-100 h-100"></video>
                  <?php endif; ?>
                </div>
                <div class="p-3 d-flex justify-content-between align-items-start gap-2">
                  <div class="min-w-0">
                    <strong class="d-block text-truncate"><?= e((string)$vid['title']) ?></strong>
                    <small class="text-muted"><?= $vid['enabled'] ? 'Visível' : 'Oculto' ?></small>
                  </div>
                  <div class="text-nowrap">
                    <form method="post" class="d-inline"><input type="hidden" name="csrf_token" value="<?= e($token) ?>"><input type="hidden" name="form_action" value="toggle_video"><input type="hidden" name="id" value="<?= (int)$vid['id'] ?>"><button class="btn btn-sm btn-outline-secondary" type="submit"><?= $vid['enabled'] ? 'Ocultar' : 'Mostrar' ?></button></form>
                    <form method="post" class="d-inline"><input type="hidden" name="csrf_token" value="<?= e($token) ?>"><input type="hidden" name="form_action" value="delete_video"><input type="hidden" name="id" value="<?= (int)$vid['id'] ?>"><button class="btn btn-sm btn-outline-danger" type="submit">Eliminar</button></form>
                  </div>
                </div>
              </div>
            </div>
          <?php endforeach; ?>
        </div>

      <?php elseif ($tab === 'noticias'): ?>
        <h1 class="h4 fw-bold mb-3">Notícias e Feeds RSS</h1>
        <div class="card border-0 shadow-sm rounded-4 p-4 mb-4">
          <div class="row g-3 align-items-center">
            <div class="col-lg-8">
              <form method="post" class="row g-2 align-items-center">
                <input type="hidden" name="csrf_token" value="<?= e($token) ?>">
                <input type="hidden" name="form_action" value="save_rss_options">
                <div class="col-auto"><div class="form-check"><input class="form-check-input" type="checkbox" name="rss_publish_as_admin" id="rpa" <?= get_setting('rss_publish_as_admin', '1') === '1' ? 'checked' : '' ?>><label class="form-check-label small fw-bold" for="rpa">Publicar RSS como Admin</label></div></div>
                <div class="col-auto"><input class="form-control form-control-sm" style="width:130px" name="rss_default_author" value="<?= e(get_setting('rss_default_author', 'Admin')) ?>" placeholder="Autor"></div>
                <div class="col-auto"><div class="form-check"><input class="form-check-input" type="checkbox" name="rss_global_approval" id="rga" <?= get_setting('rss_global_approval') === '1' ? 'checked' : '' ?>><label class="form-check-label small" for="rga">Aprovação manual global</label></div></div>
                <div class="col-auto"><button class="btn btn-sm btn-dark" type="submit">Guardar</button></div>
              </form>
            </div>
            <div class="col-lg-4 text-lg-end">
              <form method="post"><input type="hidden" name="csrf_token" value="<?= e($token) ?>"><input type="hidden" name="form_action" value="sync_rss"><button class="btn btn-danger fw-bold" type="submit"><i class="bi bi-arrow-repeat me-1"></i>Importar RSS Agora</button></form>
            </div>
          </div>
        </div>

        <div class="card border-0 shadow-sm rounded-4 p-4 mb-4">
          <h2 class="h6 fw-bold mb-3">Adicionar Feed RSS</h2>
          <form method="post" class="row g-2">
            <input type="hidden" name="csrf_token" value="<?= e($token) ?>">
            <input type="hidden" name="form_action" value="add_feed">
            <div class="col-md-3"><input class="form-control" name="name" placeholder="Nome (ex: Público)" required></div>
            <div class="col-md-4"><input class="form-control" type="url" name="url" placeholder="https://.../rss" required></div>
            <div class="col-md-2"><input class="form-control" name="category" value="Atualidade" title="Categoria padrão caso o feed não indique categoria" required></div>
            <div class="col-md-1"><input class="form-control" type="number" name="interval_minutes" value="15" min="5"></div>
            <div class="col-md-2"><button class="btn btn-dark w-100" type="submit">Adicionar</button></div>
            <div class="col-12 small">
              <label class="me-3"><input class="form-check-input me-1" type="checkbox" name="auto_import" checked>Importação automática</label>
              <label><input class="form-check-input me-1" type="checkbox" name="manual_approval">Aprovação manual neste feed</label>
              <div class="text-muted mt-1">As categorias vindas do próprio feed RSS são importadas e inseridas automaticamente; o campo acima serve apenas como categoria padrão.</div>
            </div>
          </form>
          <div class="table-responsive mt-3">
            <table class="table table-sm align-middle mb-0">
              <thead><tr><th>Feed</th><th>Categoria</th><th>Última sync</th><th></th></tr></thead>
              <tbody>
                <?php foreach ($feeds as $f): ?>
                  <tr>
                    <td><strong><?= e((string)$f['name']) ?></strong><div class="small text-muted"><?= e((string)$f['url']) ?></div></td>
                    <td><?= e((string)$f['category']) ?></td>
                    <td class="small"><?= e((string)($f['last_sync_at'] ?: '—')) ?> (+<?= (int)$f['last_inserted'] ?> / <?= (int)$f['last_skipped'] ?> dup.)</td>
                    <td class="text-end"><form method="post" class="d-inline"><input type="hidden" name="csrf_token" value="<?= e($token) ?>"><input type="hidden" name="form_action" value="delete_feed"><input type="hidden" name="id" value="<?= (int)$f['id'] ?>"><button class="btn btn-sm btn-outline-danger" type="submit">Eliminar</button></form></td>
                  </tr>
                <?php endforeach; ?>
              </tbody>
            </table>
          </div>
        </div>

        <div class="alert alert-light border small text-muted mb-4">
          Apenas as notícias importadas dos feeds RSS acima são apresentadas no site.
        </div>

        <div class="card border-0 shadow-sm rounded-4 p-4">
          <h2 class="h6 fw-bold mb-3">Notícias (Manual + RSS)</h2>
          <div class="table-responsive">
            <table class="table table-sm align-middle mb-0">
              <thead><tr><th>Título</th><th>Autor</th><th>Estado</th><th class="text-end">Ações</th></tr></thead>
              <tbody>
                <?php foreach ($news as $n): ?>
                  <tr>
                    <td><strong><?= $n['is_featured'] ? '★ ' : '' ?><?= e((string)$n['title']) ?></strong><div class="small text-muted"><?= e((string)$n['category']) ?> · <?= e((string)$n['published_at']) ?></div></td>
                    <td class="small"><?= e((string)$n['source_name']) ?></td>
                    <td class="small"><?= e((string)$n['status']) ?></td>
                    <td class="text-end text-nowrap">
                      <form method="post" class="d-inline"><input type="hidden" name="csrf_token" value="<?= e($token) ?>"><input type="hidden" name="form_action" value="news_status"><input type="hidden" name="id" value="<?= (int)$n['id'] ?>"><input type="hidden" name="status" value="published"><button class="btn btn-sm btn-success" type="submit">Aprovar</button></form>
                      <form method="post" class="d-inline"><input type="hidden" name="csrf_token" value="<?= e($token) ?>"><input type="hidden" name="form_action" value="news_feature"><input type="hidden" name="id" value="<?= (int)$n['id'] ?>"><button class="btn btn-sm btn-outline-dark" type="submit">Destaque</button></form>
                      <form method="post" class="d-inline"><input type="hidden" name="csrf_token" value="<?= e($token) ?>"><input type="hidden" name="form_action" value="delete_news"><input type="hidden" name="id" value="<?= (int)$n['id'] ?>"><button class="btn btn-sm btn-outline-danger" type="submit">Eliminar</button></form>
                    </td>
                  </tr>
                <?php endforeach; ?>
              </tbody>
            </table>
          </div>
        </div>

      <?php elseif ($tab === 'publicidade'): ?>
        <h1 class="h4 fw-bold mb-1">Parceiros e Publicidade</h1>
        <p class="small text-muted mb-3">Todos os itens ativos em <strong>Carrossel de parceiros (Coluna direita)</strong> aparecem automaticamente no carrossel do site.</p>
        <div class="card border-0 shadow-sm rounded-4 p-4 mb-4">
          <form method="post" enctype="multipart/form-data" class="row g-2">
            <input type="hidden" name="csrf_token" value="<?= e($token) ?>"><input type="hidden" name="form_action" value="add_ad">
            <div class="col-md-4"><input class="form-control" name="name" placeholder="Nome do parceiro / anúncio" required></div>
            <div class="col-md-4"><input class="form-control" name="label" placeholder="Texto alternativo (se sem imagem)" value="PUBLICIDADE"></div>
            <div class="col-md-4"><input class="form-control" name="advertiser" placeholder="Entidade / Anunciante"></div>
            <div class="col-md-3"><select class="form-select" name="slot"><option value="sidebar">Carrossel de parceiros (Coluna direita)</option><option value="inline">Banner horizontal</option></select></div>
            <div class="col-md-3"><input class="form-control" name="target_url" placeholder="https://..."></div>
            <div class="col-md-2"><input class="form-control form-control-color w-100" name="bg_color" type="color" value="#C81E1E"></div>
            <div class="col-md-4"><input class="form-control" type="file" name="ad_image" accept="image/*"></div>
            <div class="col-12"><button class="btn btn-dark fw-bold" type="submit">Adicionar ao Carrossel</button></div>
          </form>
        </div>
        <div class="card border-0 shadow-sm rounded-4 p-4">
          <table class="table table-sm align-middle mb-0">
            <thead><tr><th>Parceiro / Anúncio</th><th>Posição</th><th>Cliques</th><th>Estado</th><th></th></tr></thead>
            <tbody>
              <?php foreach ($ads as $ad): ?>
                <tr>
                  <td>
                    <div class="d-flex align-items-center gap-2">
                      <?php if (!empty($ad['image_url'])): ?>
                        <img src="<?= e(safe_url((string)$ad['image_url'])) ?>" alt="<?= e((string)$ad['name']) ?>" style="width:48px;height:32px;object-fit:contain" class="border rounded bg-white p-1">
                      <?php endif; ?>
                      <strong><?= e((string)$ad['name']) ?></strong>
                    </div>
                  </td>
                  <td class="small"><?= $ad['slot'] === 'sidebar' ? 'Carrossel' : 'Horizontal' ?></td>
                  <td><?= (int)$ad['clicks'] ?></td>
                  <td><?= $ad['active'] ? 'Ativo' : 'Pausado' ?></td>
                  <td class="text-end">
                    <form method="post" class="d-inline"><input type="hidden" name="csrf_token" value="<?= e($token) ?>"><input type="hidden" name="form_action" value="toggle_ad"><input type="hidden" name="id" value="<?= (int)$ad['id'] ?>"><button class="btn btn-sm btn-outline-secondary" type="submit">Alternar</button></form>
                    <form method="post" class="d-inline"><input type="hidden" name="csrf_token" value="<?= e($token) ?>"><input type="hidden" name="form_action" value="delete_ad"><input type="hidden" name="id" value="<?= (int)$ad['id'] ?>"><button class="btn btn-sm btn-outline-danger" type="submit">Eliminar</button></form>
                  </td>
                </tr>
              <?php endforeach; ?>
            </tbody>
          </table>
        </div>

      <?php elseif ($tab === 'meteorologia'): ?>
        <h1 class="h4 fw-bold mb-3">Meteorologia</h1>
        <div class="card border-0 shadow-sm rounded-4 p-4">
          <form method="post" class="row g-3">
            <input type="hidden" name="csrf_token" value="<?= e($token) ?>"><input type="hidden" name="form_action" value="save_weather">
            <div class="col-md-6"><label class="form-label small fw-bold">Localização</label><input class="form-control" name="city" value="<?= e(get_setting('weather_city')) ?>" required></div>
            <div class="col-md-6"><label class="form-label small fw-bold">Atualização (min)</label><input class="form-control" type="number" min="5" name="interval" value="<?= e(get_setting('weather_interval')) ?>" required></div>
            <div class="col-md-6"><label class="form-label small fw-bold">Latitude</label><input class="form-control" name="lat" value="<?= e(get_setting('weather_lat')) ?>" required></div>
            <div class="col-md-6"><label class="form-label small fw-bold">Longitude</label><input class="form-control" name="lon" value="<?= e(get_setting('weather_lon')) ?>" required></div>
            <div class="col-12"><div class="form-check"><input class="form-check-input" type="checkbox" name="auto" id="wauto" <?= get_setting('weather_auto') === '1' ? 'checked' : '' ?>><label class="form-check-label small" for="wauto">Atualização automática</label></div></div>
            <div class="col-12"><button class="btn btn-dark fw-bold" type="submit">Guardar Meteorologia</button></div>
          </form>
        </div>

      <?php elseif ($tab === 'pwa'): ?>
        <h1 class="h4 fw-bold mb-3">Aplicação PWA</h1>
        <div class="card border-0 shadow-sm rounded-4 p-4">
          <form method="post" enctype="multipart/form-data" class="row g-3">
            <input type="hidden" name="csrf_token" value="<?= e($token) ?>"><input type="hidden" name="form_action" value="save_pwa">
            <div class="col-md-6"><label class="form-label small fw-bold">Nome da aplicação</label><input class="form-control" name="pwa_name" value="<?= e(get_setting('pwa_name')) ?>"></div>
            <div class="col-md-6"><label class="form-label small fw-bold">Nome curto (máx. 12)</label><input class="form-control" maxlength="12" name="pwa_short_name" value="<?= e(get_setting('pwa_short_name')) ?>"></div>
            <div class="col-md-3"><label class="form-label small fw-bold">Cor principal</label><input class="form-control form-control-color w-100" type="color" name="pwa_theme_color" value="<?= e(get_setting('pwa_theme_color')) ?>"></div>
            <div class="col-md-3"><label class="form-label small fw-bold">Cor de fundo</label><input class="form-control form-control-color w-100" type="color" name="pwa_bg_color" value="<?= e(get_setting('pwa_bg_color')) ?>"></div>
            <div class="col-md-3"><label class="form-label small fw-bold">Modo</label><select class="form-select" name="pwa_display"><?php $pdisp = get_setting('pwa_display', 'standalone'); ?><option value="standalone" <?= $pdisp === 'standalone' ? 'selected' : '' ?>>Standalone</option><option value="fullscreen" <?= $pdisp === 'fullscreen' ? 'selected' : '' ?>>Fullscreen</option><option value="minimal-ui" <?= $pdisp === 'minimal-ui' ? 'selected' : '' ?>>Minimal UI</option></select></div>
            <div class="col-md-3"><label class="form-label small fw-bold">Estratégia SW</label><select class="form-select" name="pwa_sw_strategy"><?php $psw = get_setting('pwa_sw_strategy', 'network-first'); ?><option value="network-first" <?= $psw === 'network-first' ? 'selected' : '' ?>>Network First</option><option value="cache-first" <?= $psw === 'cache-first' ? 'selected' : '' ?>>Cache First</option></select></div>
            <div class="col-md-6"><label class="form-label small fw-bold">Logótipo / Ícone</label><input class="form-control" type="file" name="pwa_icon_file" accept="image/*"></div>
            <div class="col-md-6"><label class="form-label small fw-bold">Imagem de abertura (Splash)</label><input class="form-control" type="file" name="pwa_splash_file" accept="image/*"></div>
            <div class="col-12"><button class="btn btn-dark fw-bold" type="submit">Guardar PWA</button> <a href="/manifest.php" target="_blank" class="btn btn-outline-secondary">Ver manifest.php</a></div>
          </form>
        </div>

      <?php elseif ($tab === 'pedidos'): ?>
        <h1 class="h4 fw-bold mb-3">Pedidos Musicais</h1>
        <div class="card border-0 shadow-sm rounded-4 p-4">
          <table class="table table-sm align-middle mb-0">
            <thead><tr><th>Ouvinte</th><th>Música</th><th>Mensagem</th><th>Estado</th><th></th></tr></thead>
            <tbody>
              <?php foreach ($requests as $r): ?>
                <tr>
                  <td><?= e((string)$r['listener_name']) ?></td>
                  <td><strong><?= e((string)$r['song_title']) ?></strong></td>
                  <td class="small"><?= e((string)$r['message']) ?></td>
                  <td><?= $r['handled'] ? 'Atendido' : 'Novo' ?></td>
                  <td class="text-end">
                    <form method="post" class="d-inline"><input type="hidden" name="csrf_token" value="<?= e($token) ?>"><input type="hidden" name="form_action" value="toggle_request"><input type="hidden" name="id" value="<?= (int)$r['id'] ?>"><button class="btn btn-sm btn-success" type="submit">Atender</button></form>
                    <form method="post" class="d-inline"><input type="hidden" name="csrf_token" value="<?= e($token) ?>"><input type="hidden" name="form_action" value="delete_request"><input type="hidden" name="id" value="<?= (int)$r['id'] ?>"><button class="btn btn-sm btn-outline-danger" type="submit">Eliminar</button></form>
                  </td>
                </tr>
              <?php endforeach; ?>
            </tbody>
          </table>
        </div>

      <?php elseif ($tab === 'contactos'): ?>
        <h1 class="h4 fw-bold mb-3">Contactos e Formulário</h1>
        <div class="card border-0 shadow-sm rounded-4 p-4 mb-4">
          <form method="post" class="row g-2 align-items-end">
            <input type="hidden" name="csrf_token" value="<?= e($token) ?>"><input type="hidden" name="form_action" value="save_contact_email">
            <div class="col-md-8"><label class="form-label small fw-bold">Email de destino das mensagens</label><input class="form-control" type="email" name="contact_email" value="<?= e(get_setting('contact_email', 'estudio@radioportugalsarthe.fr')) ?>" required></div>
            <div class="col-md-4"><button class="btn btn-dark fw-bold w-100" type="submit">Guardar Email</button></div>
          </form>
        </div>
        <div class="card border-0 shadow-sm rounded-4 p-4">
          <h2 class="h6 fw-bold mb-3">Mensagens recebidas (<?= count($contactMessages) ?>)</h2>
          <?php if (!$contactMessages): ?>
            <p class="small text-muted mb-0">Ainda não foram enviadas mensagens pelo formulário.</p>
          <?php else: ?>
            <div class="list-group list-group-flush">
              <?php foreach ($contactMessages as $cm): ?>
                <div class="list-group-item px-0">
                  <div class="d-flex flex-wrap justify-content-between align-items-start gap-2">
                    <div>
                      <strong><?= !$cm['is_read'] ? '<span class="badge bg-danger me-1">Nova</span>' : '' ?><?= e((string)$cm['subject']) ?></strong>
                      <div class="small text-muted">De: <strong><?= e((string)$cm['name']) ?></strong> (<?= e((string)$cm['email']) ?>) · <?= e((string)$cm['created_at']) ?></div>
                      <p class="small mt-2 mb-0" style="white-space:pre-line"><?= e((string)$cm['message']) ?></p>
                    </div>
                    <div class="text-nowrap">
                      <a href="mailto:<?= rawurlencode((string)$cm['email']) ?>?subject=<?= rawurlencode('Re: ' . (string)$cm['subject']) ?>" class="btn btn-sm btn-outline-secondary">Responder</a>
                      <form method="post" class="d-inline"><input type="hidden" name="csrf_token" value="<?= e($token) ?>"><input type="hidden" name="form_action" value="toggle_contact_read"><input type="hidden" name="id" value="<?= (int)$cm['id'] ?>"><button class="btn btn-sm btn-success" type="submit"><?= $cm['is_read'] ? 'Não lida' : 'Lida' ?></button></form>
                      <form method="post" class="d-inline"><input type="hidden" name="csrf_token" value="<?= e($token) ?>"><input type="hidden" name="form_action" value="delete_contact"><input type="hidden" name="id" value="<?= (int)$cm['id'] ?>"><button class="btn btn-sm btn-outline-danger" type="submit">Eliminar</button></form>
                    </div>
                  </div>
                </div>
              <?php endforeach; ?>
            </div>
          <?php endif; ?>
        </div>

      <?php elseif ($tab === 'seguranca'): ?>
        <h1 class="h4 fw-bold mb-3">Segurança e Base de Dados SQLite</h1>
        <div class="card border-0 shadow-sm rounded-4 p-4 mb-4">
          <p class="mb-1"><strong>Base de dados:</strong> <code><?= e(DB_PATH) ?></code></p>
          <p class="mb-0 small text-muted">Protegida por <code>storage/.htaccess</code>, <code>storage/index.php (403)</code>, PDO prepared statements, CSRF, escape XSS e <code>uploads/.htaccess</code>.</p>
        </div>
        <div class="card border-0 shadow-sm rounded-4 p-4">
          <h2 class="h6 fw-bold mb-3">Alterar palavra-passe</h2>
          <form method="post" class="row g-2" style="max-width:420px">
            <input type="hidden" name="csrf_token" value="<?= e($token) ?>"><input type="hidden" name="form_action" value="change_password">
            <div class="col-12"><input class="form-control" type="password" name="new_password" required minlength="8" placeholder="Nova palavra-passe"></div>
            <div class="col-12"><button class="btn btn-dark fw-bold" type="submit">Atualizar</button></div>
          </form>
        </div>
      <?php endif; ?>
    </main>
  </div>
</div>

<script src="https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/js/bootstrap.bundle.min.js"></script>
<script>
  const CSRF = <?= json_encode($token) ?>;
  async function togglePageMenu(pageId, show) {
    await fetch('/api.php?action=toggle_page_menu', {
      method: 'POST', headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': CSRF },
      body: JSON.stringify({ page_id: pageId, show })
    });
  }
  document.querySelectorAll('.drag-list').forEach((list) => {
    let dragged = null;
    list.addEventListener('dragstart', (e) => { dragged = e.target.closest('.drag-item'); });
    list.addEventListener('dragover', (e) => {
      e.preventDefault();
      const target = e.target.closest('.drag-item');
      list.querySelectorAll('.drag-item').forEach((el) => el.classList.remove('over'));
      if (target && target !== dragged) target.classList.add('over');
    });
    list.addEventListener('drop', async (e) => {
      e.preventDefault();
      const target = e.target.closest('.drag-item');
      list.querySelectorAll('.drag-item').forEach((el) => el.classList.remove('over'));
      if (!dragged || !target || dragged === target) return;
      list.insertBefore(dragged, target);
      const items = [...list.querySelectorAll('.drag-item')].map((el) => ({
        id: Number(el.dataset.id),
        parent_id: el.dataset.parent ? Number(el.dataset.parent) : null,
        enabled: el.dataset.enabled === '1'
      }));
      await fetch('/api.php?action=' + list.dataset.endpoint, {
        method: 'POST', headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': CSRF },
        body: JSON.stringify({ items })
      });
    });
  });
</script>
</body>
</html>
