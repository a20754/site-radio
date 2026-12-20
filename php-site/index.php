<?php
declare(strict_types=1);
require_once __DIR__ . '/config.php';
require_once __DIR__ . '/rss_cron.php';

// Puxa automaticamente notícias dos feeds RSS quando o intervalo expira
// (publicando na tabela `news` exatamente como se fosse o Admin)
maybe_auto_sync_rss();

$pdo = db();
$stationName = get_setting('station_name', 'Rádio Portugal Sarthe');
$logoUrl = safe_url(get_setting('logo_url', ''));
$streamUrl = safe_url(get_setting('stream_url', ''));
$showName = get_setting('show_name', 'Sempre a tocar');
$showHost = get_setting('show_host', 'Auto DJ');
$showHours = get_setting('show_hours', '18:00 - 23:59');
$hostInitials = get_setting('host_initials', 'AUTO DJ');
$messengerUrl = safe_url(get_setting('messenger_url', 'https://m.me/'));
$messengerTitle = get_setting('messenger_title', 'Peça a sua música');
$messengerSubtitle = get_setting('messenger_subtitle', 'Fale connosco no Messenger');
$tickerLabel = get_setting('ticker_label', 'ÚLTIMAS NOTÍCIAS');
$tickerPxPerSec = max(12, min(80, (int)get_setting('ticker_px_per_sec', '22')));
$socialLinks = array_filter([
    'facebook' => ['label' => 'Facebook', 'icon' => 'bi-facebook', 'url' => safe_url(get_setting('social_facebook', '')), 'color' => '#1877F2'],
    'instagram' => ['label' => 'Instagram', 'icon' => 'bi-instagram', 'url' => safe_url(get_setting('social_instagram', '')), 'color' => '#E1306C'],
    'youtube' => ['label' => 'YouTube', 'icon' => 'bi-youtube', 'url' => safe_url(get_setting('social_youtube', '')), 'color' => '#FF0000'],
    'tiktok' => ['label' => 'TikTok', 'icon' => 'bi-tiktok', 'url' => safe_url(get_setting('social_tiktok', '')), 'color' => '#0F172A'],
    'twitter' => ['label' => 'X / Twitter', 'icon' => 'bi-twitter-x', 'url' => safe_url(get_setting('social_twitter', '')), 'color' => '#111827'],
    'whatsapp' => ['label' => 'WhatsApp', 'icon' => 'bi-whatsapp', 'url' => safe_url(get_setting('social_whatsapp', '')), 'color' => '#16A34A'],
], fn($s) => $s['url'] !== '');
$weatherCity = get_setting('weather_city', 'SARTHE, FRANÇA');
$weatherLat = (float)get_setting('weather_lat', '48.0061');
$weatherLon = (float)get_setting('weather_lon', '0.1996');
$weatherAuto = get_setting('weather_auto', '1') === '1';
$weatherInterval = max(5, (int)get_setting('weather_interval', '15'));
$pwaName = get_setting('pwa_name', $stationName);
$themeColor = get_setting('pwa_theme_color', '#0C1421');

$menus = $pdo->query('SELECT m.*, p.slug AS page_slug FROM menu_items m LEFT JOIN pages p ON m.page_id = p.id ORDER BY m.sort_order ASC, m.id ASC')->fetchAll();
$topMenus = array_values(array_filter($menus, fn($m) => $m['parent_id'] === null));
$subByParent = [];
foreach ($menus as $m) {
    if ($m['parent_id'] !== null) $subByParent[(int)$m['parent_id']][] = $m;
}

$blocks = $pdo->query('SELECT * FROM home_blocks WHERE enabled = 1 ORDER BY sort_order ASC')->fetchAll();
$news = $pdo->query("SELECT * FROM news WHERE status = 'published' AND feed_id IS NOT NULL ORDER BY published_at DESC, id DESC LIMIT 40")->fetchAll();
$tickerItems = array_slice($news, 0, 8);
$tickerChars = 0;
foreach ($tickerItems as $ti) $tickerChars += mb_strlen((string)$ti['title']) + 10;
$tickerDurationSec = max(60, (int)round((max(1600, $tickerChars * 7.8)) / $tickerPxPerSec));
$featured = $news[0] ?? null;
$rowNews = array_slice($news, 1, 4);
$sidebarAds = $pdo->query("SELECT * FROM ads WHERE active = 1 AND slot = 'sidebar' ORDER BY id DESC")->fetchAll();
$inlineAd = $pdo->query("SELECT * FROM ads WHERE active = 1 AND slot = 'inline' ORDER BY id DESC LIMIT 1")->fetch() ?: null;
$shows = $pdo->query('SELECT * FROM shows ORDER BY sort_order ASC, id ASC')->fetchAll();
$teamMembers = $pdo->query('SELECT * FROM team_members ORDER BY sort_order ASC, id ASC')->fetchAll();
$scheduleShows = $pdo->query('SELECT * FROM schedule_shows ORDER BY start_time ASC, id ASC')->fetchAll();
$photosList = $pdo->query('SELECT * FROM photos ORDER BY sort_order ASC, id DESC')->fetchAll();
$videosList = $pdo->query('SELECT * FROM videos WHERE enabled = 1 ORDER BY sort_order ASC, id DESC')->fetchAll();
$contactDestEmail = get_setting('contact_email', 'estudio@radioportugalsarthe.fr');
$weekdays = [
    'seg' => 'Segunda', 'ter' => 'Terça', 'qua' => 'Quarta',
    'qui' => 'Quinta', 'sex' => 'Sexta', 'sab' => 'Sábado', 'dom' => 'Domingo',
];
$dayMap = [1 => 'seg', 2 => 'ter', 3 => 'qua', 4 => 'qui', 5 => 'sex', 6 => 'sab', 7 => 'dom'];
$todayKey = $dayMap[(int)date('N')] ?? 'seg';
$nowHHMM = date('H:i');

function is_show_live(array $ss, string $todayKey, string $nowHHMM): bool {
    if (($ss['day_key'] ?? '') !== $todayKey) return false;
    $st = (string)($ss['start_time'] ?? '');
    $en = (string)($ss['end_time'] ?? '');
    if ($en >= $st) return $nowHHMM >= $st && $nowHHMM <= $en;
    return $nowHHMM >= $st || $nowHHMM <= $en;
}

$liveShow = null;
foreach ($scheduleShows as $ss) {
    if (is_show_live($ss, $todayKey, $nowHHMM)) { $liveShow = $ss; break; }
}
$onAirTitle = $liveShow ? (string)$liveShow['title'] : $showName;
$onAirHost = $liveShow ? (string)$liveShow['host'] : $showHost;
$onAirHours = $liveShow ? ((string)$liveShow['start_time'] . ' - ' . (string)$liveShow['end_time']) : $showHours;
$onAirPhoto = '';
foreach ($teamMembers as $tm) {
    if (mb_strtolower(trim((string)$tm['name'])) === mb_strtolower(trim($onAirHost)) && !empty($tm['photo_url'])) {
        $onAirPhoto = safe_url((string)$tm['photo_url']);
        break;
    }
}
$onAirInitials = mb_strtolower(trim($onAirHost)) === 'auto dj'
    ? 'AUTO DJ'
    : mb_strtoupper(implode('', array_map(fn($p) => mb_substr($p, 0, 1), array_slice(preg_split('/\s+/', trim($onAirHost)) ?: [], 0, 2))));

$currentSlug = trim((string)($_GET['p'] ?? ''));
$activePage = null;
$childPages = [];
if ($currentSlug !== '' && $currentSlug !== 'home') {
    $st = $pdo->prepare("SELECT * FROM pages WHERE slug = ? AND status = 'published' LIMIT 1");
    $st->execute([$currentSlug]);
    $activePage = $st->fetch() ?: null;
    if ($activePage) {
        $cs = $pdo->prepare("SELECT id, title, slug, excerpt FROM pages WHERE parent_id = ? AND status = 'published' ORDER BY sort_order ASC");
        $cs->execute([(int)$activePage['id']]);
        $childPages = $cs->fetchAll();
    }
}

$selectedNewsId = isset($_GET['n']) ? (int)$_GET['n'] : 0;
$activeArticle = null;
if ($selectedNewsId > 0) {
    $ns = $pdo->prepare("SELECT * FROM news WHERE id = ? AND status = 'published' LIMIT 1");
    $ns->execute([$selectedNewsId]);
    $activeArticle = $ns->fetch() ?: null;
    if ($activeArticle && !empty($activeArticle['source_url'])) {
        $existingText = (string)($activeArticle['content'] ?: $activeArticle['summary']);
        if (is_content_truncated($existingText)) {
            $fetchedFull = fetch_full_article_text((string)$activeArticle['source_url']);
            if ($fetchedFull !== '' && mb_strlen($fetchedFull) > mb_strlen(trim($existingText))) {
                $activeArticle['content'] = $fetchedFull;
                $upd = $pdo->prepare('UPDATE news SET content = ? WHERE id = ?');
                $upd->execute([$fetchedFull, (int)$activeArticle['id']]);
            }
        }
    }
}

$catFilter = trim((string)($_GET['cat'] ?? 'Todas'));
$allCategories = ['Todas'];
foreach ($news as $it) {
    if (!in_array($it['category'], $allCategories, true)) $allCategories[] = (string)$it['category'];
}
?><!doctype html>
<html lang="pt">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title><?= e($pwaName) ?> — Emissão em Direto</title>
  <meta name="theme-color" content="<?= e($themeColor) ?>">
  <meta name="mobile-web-app-capable" content="yes">
  <meta name="apple-mobile-web-app-capable" content="yes">
  <meta name="apple-mobile-web-app-title" content="<?= e(mb_substr(get_setting('pwa_short_name', 'RPS Rádio'), 0, 12)) ?>">
  <link rel="manifest" href="/manifest.php">
  <link rel="apple-touch-icon" href="/apple-touch-icon.png">
  <link rel="icon" type="image/svg+xml" href="/icon.svg">
  <link href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/css/bootstrap.min.css" rel="stylesheet">
  <link href="https://cdn.jsdelivr.net/npm/bootstrap-icons@1.11.3/font/bootstrap-icons.min.css" rel="stylesheet">
  <style>
    :root { --rps-navy: <?= e($themeColor) ?>; --rps-slate: #162135; --rps-crimson: #C81E1E; --rps-canvas: #F3F6FA; }
    body { background: var(--rps-canvas); color: #0F172A; }
    .rps-topbar { background: var(--rps-navy); color: #fff; height: 58px; }
    .rps-play-btn { width: 38px; height: 38px; border-radius: 50%; border: 0; background: #fff; color: var(--rps-navy); display: inline-flex; align-items: center; justify-content: center; }
    .rps-volume { accent-color: #DC2626; width: 100px; }
    .rps-onair-avatar { width: 46px; height: 46px; border-radius: 50%; background: #1E293B; border: 2px solid #DC2626; color: #fff; font-size: 9px; font-weight: 800; display: flex; align-items: center; justify-content: center; text-align: center; line-height: 1.05; }
    .rps-nav-shell { background: var(--rps-navy); border-radius: 10px; box-shadow: 0 6px 18px rgba(12,20,33,.12); }
    .rps-nav-shell .nav-link { color: #E2E8F0; font-size: 12px; font-weight: 800; letter-spacing: .04em; text-transform: uppercase; padding: 14px 12px; }
    .rps-nav-shell .nav-link:hover { color: #fff; }
    .rps-nav-shell .dropdown-menu { background: var(--rps-slate); border: 1px solid rgba(255,255,255,.12); }
    .rps-nav-shell .dropdown-item { color: #F1F5F9; font-size: 13px; font-weight: 600; }
    .rps-nav-shell .dropdown-item:hover { background: rgba(255,255,255,.12); color: #fff; }
    .rps-ticker { background: var(--rps-slate); color: #fff; overflow: hidden; border-radius: 0 0 10px 10px; }
    .rps-ticker-label { background: #B91C1C; font-size: 11px; font-weight: 800; white-space: nowrap; }
    .rps-ticker-track { display: flex; gap: 48px; white-space: nowrap; animation: rpsScroll <?= $tickerDurationSec ?>s linear infinite; width: max-content; }
    .rps-ticker-track:hover { animation-play-state: paused; }
    @keyframes rpsScroll { 0% { transform: translateX(0); } 100% { transform: translateX(-50%); } }
    .rps-footer { background: var(--rps-navy); color: #CBD5E1; border-top: 4px solid var(--rps-crimson); }
    .rps-footer a { color: #CBD5E1; text-decoration: none; }
    .rps-footer a:hover { color: #fff; }
    .rps-hero { position: relative; min-height: 380px; border-radius: 16px; overflow: hidden; background: linear-gradient(135deg, #1E293B, #0C1421); display: flex; align-items: flex-end; }
    .rps-hero img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
    .rps-scrim { position: relative; z-index: 1; width: 100%; background: linear-gradient(to top, rgba(0,0,0,.9), rgba(0,0,0,.4) 60%, transparent); }
    .rps-mini-card { position: relative; height: 176px; border-radius: 12px; overflow: hidden; background: linear-gradient(135deg, #1E293B, #0C1421); display: flex; align-items: flex-end; }
    .rps-mini-card img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
    .rps-mini-scrim { position: relative; z-index: 1; width: 100%; background: linear-gradient(to top, rgba(0,0,0,.94), transparent); font-size: 12.5px; line-height: 1.25; }
    .rps-ad-box { height: 220px; border-radius: 12px; overflow: hidden; display: flex; align-items: center; justify-content: center; color: #fff; font-size: 26px; font-weight: 500; text-align: center; }
    .rps-carousel-dots button { width: 8px; height: 6px; border: 0; border-radius: 999px; padding: 0; background: #CBD5E1; transition: width .25s ease, background-color .25s ease; }
    .rps-carousel-dots button.active { width: 20px; background: var(--rps-crimson); }
    .rps-messenger-fab { position: fixed; right: 20px; bottom: 20px; z-index: 1040; background: #585CE5; color: #fff; border: 0; border-radius: 16px; padding: 12px 16px; box-shadow: 0 12px 28px rgba(79,70,229,.38); }
  </style>
</head>
<body>

  <!-- Barra Superior de Áudio -->
  <header class="rps-topbar sticky-top shadow-sm">
    <div class="container-xl h-100 d-flex align-items-center justify-content-between gap-3">
      <div class="d-flex align-items-center gap-3 min-w-0">
        <button id="playBtn" class="rps-play-btn" aria-label="Ouvir em direto"><i class="bi bi-play-fill fs-5"></i></button>
        <strong class="text-truncate"><?= e($stationName) ?></strong>
      </div>
      <div class="d-flex align-items-center gap-3 flex-shrink-0">
        <i class="bi bi-volume-up d-none d-sm-inline"></i>
        <input id="volSlider" class="rps-volume d-none d-sm-block" type="range" min="0" max="1" step="0.05" value="0.8" aria-label="Volume">
        <span id="clock" class="fw-semibold small" style="font-variant-numeric:tabular-nums">--:--</span>
      </div>
    </div>
    <?php if ($streamUrl !== ''): ?><audio id="radioAudio" preload="none" src="<?= e($streamUrl) ?>"></audio><?php endif; ?>
  </header>

  <!-- Cabeçalho Branco com Logótipo e Cartão NO AR -->
  <section class="bg-white border-bottom py-2">
    <div class="container-xl d-flex flex-wrap align-items-center justify-content-between gap-3">
      <a href="/" class="text-decoration-none d-inline-flex align-items-center py-1">
        <?php if ($logoUrl !== ''): ?>
          <img src="<?= e($logoUrl) ?>" alt="<?= e($stationName) ?>" style="height:56px;width:auto;object-fit:contain">
        <?php else: ?>
          <span class="fw-bold fst-italic" style="font-family:Georgia,serif;font-size:26px;color:#DC2626"><?= e($stationName) ?></span>
        <?php endif; ?>
      </a>
      <div id="rpsOnAirCard" class="d-flex align-items-center gap-3 border rounded-3 bg-white px-3 py-2 shadow-sm" style="min-width:265px">
        <div id="onAirMedia" class="flex-shrink-0">
          <?php if ($onAirPhoto !== ''): ?>
            <img src="<?= e($onAirPhoto) ?>" alt="<?= e($onAirHost) ?>" class="rounded-circle border border-2 border-danger" style="width:46px;height:46px;object-fit:cover">
          <?php else: ?>
            <div class="rps-onair-avatar"><?= e($onAirInitials) ?></div>
          <?php endif; ?>
        </div>
        <div>
          <div class="d-flex align-items-center gap-2 small text-muted">
            <span class="badge rounded-pill bg-danger">● NO AR</span>
            <span id="onAirHours" style="font-variant-numeric:tabular-nums"><?= e($onAirHours) ?></span>
          </div>
          <div id="onAirTitle" class="fw-bold text-dark"><?= e($onAirTitle) ?></div>
          <div class="small text-muted">Locutor: <strong id="onAirHost" class="text-dark"><?= e($onAirHost) ?></strong></div>
        </div>
      </div>
    </div>
  </section>

  <!-- Conteúdo Principal -->
  <main class="container-xl pt-3 pb-5 mb-5">
    <!-- Menu Bootstrap + Ticker Últimas Notícias -->
    <div class="rps-nav-shell mb-4">
      <nav class="navbar navbar-expand-md navbar-dark py-0 px-3">
        <button class="navbar-toggler my-2" type="button" data-bs-toggle="collapse" data-bs-target="#rpsMainNav" aria-label="Abrir menu">
          <span class="navbar-toggler-icon"></span>
        </button>
        <div class="collapse navbar-collapse" id="rpsMainNav">
          <ul class="navbar-nav me-auto">
            <?php foreach ($topMenus as $m):
              $href = $m['page_slug'] ? ($m['page_slug'] === 'home' ? '/' : '/?p=' . urlencode((string)$m['page_slug'])) : safe_url((string)$m['custom_url']);
              $subs = $subByParent[(int)$m['id']] ?? [];
            ?>
              <?php if ($subs): ?>
                <li class="nav-item dropdown">
                  <a class="nav-link dropdown-toggle" href="<?= e($href ?: '/') ?>" data-bs-toggle="dropdown"><?= e((string)$m['label']) ?></a>
                  <ul class="dropdown-menu">
                    <li><a class="dropdown-item" href="<?= e($href ?: '/') ?>"><?= e((string)$m['label']) ?></a></li>
                    <?php foreach ($subs as $s):
                      $shref = $s['page_slug'] ? '/?p=' . urlencode((string)$s['page_slug']) : safe_url((string)$s['custom_url']);
                    ?>
                      <li><a class="dropdown-item" href="<?= e($shref ?: '/') ?>"><?= e((string)$s['label']) ?></a></li>
                    <?php endforeach; ?>
                  </ul>
                </li>
              <?php else: ?>
                <li class="nav-item"><a class="nav-link" href="<?= e($href ?: '/') ?>"><?= e((string)$m['label']) ?></a></li>
              <?php endif; ?>
            <?php endforeach; ?>
          </ul>
          <a href="/admin.php" class="btn btn-sm btn-outline-light fw-bold my-2 my-md-0 text-uppercase" style="font-size:11px">
            <i class="bi bi-gear me-1"></i>Administração
          </a>
        </div>
      </nav>
      <div class="rps-ticker d-flex align-items-stretch">
        <div class="rps-ticker-label px-3 py-2 d-flex align-items-center gap-1">
          <i class="bi bi-lightning-fill"></i> <?= e($tickerLabel) ?>
        </div>
        <div class="overflow-hidden flex-grow-1 d-flex align-items-center py-2">
          <div class="rps-ticker-track px-3 small">
            <?php
              foreach (array_merge($tickerItems, $tickerItems) as $n):
            ?>
              <a href="/?n=<?= (int)$n['id'] ?>" class="text-white text-decoration-none">• <?= e((string)$n['title']) ?></a>
            <?php endforeach; ?>
          </div>
        </div>
      </div>
    </div>

    <div class="row g-4">
      <!-- Coluna Esquerda -->
      <div class="col-12 col-lg-8">
        <?php if ($activeArticle): ?>
          <article class="card border-0 shadow-sm rounded-4 p-4">
            <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 small text-muted fw-semibold mb-2">
              <span><span class="badge bg-danger text-uppercase me-1"><?= e((string)$activeArticle['category']) ?></span> Publicado por <strong class="text-dark"><?= e((string)$activeArticle['source_name']) ?></strong></span>
              <span><?= e((string)$activeArticle['published_at']) ?></span>
            </div>
            <h1 class="h3 fw-bold mb-3"><?= e((string)$activeArticle['title']) ?></h1>
            <?php if (!empty($activeArticle['summary']) && $activeArticle['summary'] !== $activeArticle['content']): ?>
              <p class="lead fs-6 text-secondary mb-3"><?= e((string)$activeArticle['summary']) ?></p>
            <?php endif; ?>
            <?php if (!empty($activeArticle['image_url'])): ?>
              <img src="<?= e(safe_url((string)$activeArticle['image_url'])) ?>" alt="<?= e((string)$activeArticle['title']) ?>" class="img-fluid rounded-3 mb-4" style="max-height:420px;object-fit:cover;width:100%">
            <?php endif; ?>
            <div class="text-secondary lh-lg" style="white-space:pre-line"><?= e((string)($activeArticle['content'] ?: $activeArticle['summary'])) ?></div>
            <?php $sourceSite = source_site_name((string)($activeArticle['source_url'] ?? ''), (string)($activeArticle['source_name'] ?? '')); ?>
            <?php if ($sourceSite !== ''): ?>
              <div class="mt-4 pt-3 border-top">
                <p class="small text-muted mb-0">Fonte: <strong class="text-dark"><?= e($sourceSite) ?></strong></p>
              </div>
            <?php endif; ?>
            <?php
              $otherNews = array_slice(array_filter($news, fn($item) => (int)$item['id'] !== (int)$activeArticle['id']), 0, 5);
              if ($otherNews):
            ?>
              <hr class="my-4">
              <h2 class="h6 text-uppercase fw-bold text-dark mb-3">Outras Notícias</h2>
              <div class="list-group list-group-flush">
                <?php foreach ($otherNews as $on): ?>
                  <a href="/?n=<?= (int)$on['id'] ?>" class="list-group-item list-group-item-action px-0 d-flex justify-content-between align-items-center gap-3">
                    <div class="min-w-0">
                      <div class="small text-muted"><span class="text-danger fw-semibold"><?= e((string)$on['category']) ?></span> · <?= e((string)$on['published_at']) ?></div>
                      <div class="fw-bold text-dark text-truncate"><?= e((string)$on['title']) ?></div>
                    </div>
                    <i class="bi bi-arrow-right text-muted"></i>
                  </a>
                <?php endforeach; ?>
              </div>
            <?php endif; ?>
          </article>
        <?php elseif ($activePage): ?>
          <article class="card border-0 shadow-sm rounded-4 p-4">
            <?php if (!empty($activePage['image_url'])): ?>
              <img src="<?= e(safe_url((string)$activePage['image_url'])) ?>" alt="<?= e((string)$activePage['title']) ?>" class="img-fluid rounded-3 mb-3" style="max-height:340px;object-fit:cover;width:100%">
            <?php endif; ?>
            <h1 class="h3 fw-bold mb-2"><?= e((string)$activePage['title']) ?></h1>
            <?php if (!empty($activePage['excerpt'])): ?><p class="text-muted"><?= e((string)$activePage['excerpt']) ?></p><?php endif; ?>
            <?php if (!empty($activePage['content']) && !in_array($activePage['slug'], ['programacao', 'equipa'], true)): ?>
              <div class="text-secondary lh-lg" style="white-space:pre-line"><?= e((string)$activePage['content']) ?></div>
            <?php endif; ?>
            <?php if ($childPages): ?>
              <hr class="my-4">
              <h2 class="h6 text-uppercase text-muted fw-bold mb-3">Subpáginas</h2>
              <div class="row g-3">
                <?php foreach ($childPages as $cp): ?>
                  <div class="col-12 col-sm-6">
                    <a href="/?p=<?= urlencode((string)$cp['slug']) ?>" class="card h-100 p-3 text-decoration-none text-dark border shadow-none">
                      <strong><?= e((string)$cp['title']) ?></strong>
                      <?php if (!empty($cp['excerpt'])): ?><small class="text-muted mt-1"><?= e((string)$cp['excerpt']) ?></small><?php endif; ?>
                    </a>
                  </div>
                <?php endforeach; ?>
              </div>
            <?php endif; ?>
            <?php if ($activePage['slug'] === 'equipa' && $teamMembers): ?>
              <hr class="my-4">
              <div class="row g-3">
                <?php foreach ($teamMembers as $tm):
                  $initials = mb_strtoupper(implode('', array_map(fn($p) => mb_substr($p, 0, 1), array_slice(preg_split('/\s+/', trim((string)$tm['name'])) ?: [], 0, 2))));
                ?>
                  <div class="col-12 col-md-6">
                    <div class="card h-100 border rounded-4 p-3 bg-light bg-opacity-50">
                      <div class="d-flex align-items-start gap-3">
                        <?php if (!empty($tm['photo_url'])): ?>
                          <img src="<?= e(safe_url((string)$tm['photo_url'])) ?>" alt="<?= e((string)$tm['name']) ?>" class="rounded-4 flex-shrink-0" style="width:84px;height:84px;object-fit:cover">
                        <?php else: ?>
                          <div class="rounded-4 flex-shrink-0 d-flex align-items-center justify-content-center text-white fw-bold fs-4" style="width:84px;height:84px;background:#0C1421;border:2px solid #C81E1E"><?= e($initials) ?></div>
                        <?php endif; ?>
                        <div class="min-w-0">
                          <span class="badge bg-danger bg-opacity-10 text-danger text-uppercase mb-1" style="font-size:10px"><?= e((string)$tm['role']) ?></span>
                          <h3 class="h6 fw-bold mb-1 text-dark"><?= e((string)$tm['name']) ?></h3>
                          <?php if (!empty($tm['show_label'])): ?><div class="small fw-semibold text-secondary mb-1"><i class="bi bi-broadcast text-danger me-1"></i><?= e((string)$tm['show_label']) ?></div><?php endif; ?>
                          <?php if (!empty($tm['bio'])): ?><p class="small text-muted mb-0"><?= e((string)$tm['bio']) ?></p><?php endif; ?>
                        </div>
                      </div>
                    </div>
                  </div>
                <?php endforeach; ?>
              </div>
            <?php endif; ?>
            <?php if ($activePage['slug'] === 'programacao' && $scheduleShows): ?>
              <hr class="my-4">
              <div class="rounded-4 p-4 text-white mb-4 d-flex flex-wrap justify-content-between align-items-center gap-3" style="background:#0C1421">
                <div>
                  <div class="d-flex align-items-center gap-2 small text-light mb-1">
                    <span class="badge rounded-pill bg-danger">● NO AR AGORA</span>
                    <span id="progLiveClock"><?= e($weekdays[$todayKey] ?? '') ?> · <?= e($nowHHMM) ?></span>
                  </div>
                  <div id="progLiveTitle" class="h5 fw-bold mb-0"><?= e($onAirTitle) ?></div>
                  <div id="progLiveMeta" class="small text-secondary"><?= e("$onAirHours · Locutor: $onAirHost") ?></div>
                </div>
              </div>
              <ul class="nav nav-pills flex-wrap gap-2 mb-3" role="tablist">
                <?php foreach ($weekdays as $dk => $dlbl): ?>
                  <li class="nav-item" role="presentation">
                    <button class="nav-link fw-bold small <?= $dk === $todayKey ? 'active bg-danger' : 'border bg-white text-dark' ?>" data-bs-toggle="pill" data-bs-target="#day-<?= e($dk) ?>" type="button"><?= e($dlbl) ?><?= $dk === $todayKey ? ' •' : '' ?></button>
                  </li>
                <?php endforeach; ?>
              </ul>
              <div class="tab-content">
                <?php foreach ($weekdays as $dk => $dlbl): ?>
                  <div class="tab-pane fade <?= $dk === $todayKey ? 'show active' : '' ?>" id="day-<?= e($dk) ?>">
                    <div class="d-flex flex-column gap-2">
                      <?php foreach ($scheduleShows as $ss): if ($ss['day_key'] !== $dk) continue;
                        $isLive = is_show_live($ss, $todayKey, $nowHHMM);
                      ?>
                        <div class="rounded-3 border p-3 d-flex flex-wrap justify-content-between align-items-center gap-2 <?= $isLive ? 'border-danger bg-danger bg-opacity-10' : 'bg-white' ?>">
                          <div class="d-flex flex-wrap align-items-center gap-3">
                            <span class="badge <?= $isLive ? 'bg-danger' : 'bg-light text-dark border' ?> font-monospace"><?= e((string)$ss['start_time']) ?> - <?= e((string)$ss['end_time']) ?></span>
                            <div>
                              <strong class="text-dark"><?= e((string)$ss['title']) ?></strong>
                              <?php if ($isLive): ?><span class="badge rounded-pill bg-danger ms-1" style="font-size:9px">● NO AR</span><?php endif; ?>
                              <?php if (!empty($ss['description'])): ?><div class="small text-muted"><?= e((string)$ss['description']) ?></div><?php endif; ?>
                            </div>
                          </div>
                          <small class="text-muted">Locutor: <strong class="text-dark"><?= e((string)$ss['host']) ?></strong></small>
                        </div>
                      <?php endforeach; ?>
                    </div>
                  </div>
                <?php endforeach; ?>
              </div>
            <?php endif; ?>
            <?php if ($activePage['slug'] === 'noticias'): ?>
              <hr class="my-4">
              <div class="d-flex flex-wrap gap-2 mb-3">
                <?php foreach ($allCategories as $c): ?>
                  <a href="/?p=noticias&cat=<?= urlencode($c) ?>" class="btn btn-sm <?= $catFilter === $c ? 'btn-dark' : 'btn-outline-secondary' ?>"><?= e($c) ?></a>
                <?php endforeach; ?>
              </div>
              <div class="list-group list-group-flush">
                <?php foreach ($news as $n): if ($catFilter !== 'Todas' && $n['category'] !== $catFilter) continue; ?>
                  <a href="/?n=<?= (int)$n['id'] ?>" class="list-group-item list-group-item-action px-0 py-3">
                    <div class="small fw-semibold text-danger"><?= e((string)$n['category']) ?> · <?= e((string)$n['source_name']) ?> · <?= e((string)$n['published_at']) ?></div>
                    <div class="fw-bold text-dark mt-1"><?= e((string)$n['title']) ?></div>
                  </a>
                <?php endforeach; ?>
              </div>
            <?php endif; ?>
            <?php if ($activePage['slug'] === 'fotos'): ?>
              <hr class="my-4">
              <?php if (!$photosList): ?>
                <div class="alert alert-light border text-center text-muted mb-0">
                  As fotografias adicionadas na administração aparecerão aqui.
                </div>
              <?php else: ?>
                <div class="row g-3">
                  <?php foreach ($photosList as $ph):
                    $phImg = safe_url((string)$ph['image_url']);
                    if ($phImg === '') continue;
                  ?>
                    <div class="col-6 col-md-4">
                      <button type="button" class="card h-100 w-100 text-start border rounded-4 overflow-hidden p-0 bg-white rps-photo-trigger" data-bs-toggle="modal" data-bs-target="#photoLightboxModal" data-src="<?= e($phImg) ?>" data-title="<?= e((string)$ph['title']) ?>" data-caption="<?= e((string)$ph['caption']) ?>" data-cat="<?= e((string)$ph['category']) ?>">
                        <img src="<?= e($phImg) ?>" alt="<?= e((string)$ph['title']) ?>" class="w-100" style="height:170px;object-fit:cover">
                        <div class="p-3">
                          <div class="small fw-bold text-danger text-uppercase" style="font-size:10px"><?= e((string)$ph['category']) ?></div>
                          <div class="fw-bold text-dark small text-truncate"><?= e((string)$ph['title']) ?></div>
                          <?php if (!empty($ph['caption'])): ?><div class="small text-muted text-truncate"><?= e((string)$ph['caption']) ?></div><?php endif; ?>
                        </div>
                      </button>
                    </div>
                  <?php endforeach; ?>
                </div>
              <?php endif; ?>
            <?php endif; ?>
            <?php if ($activePage['slug'] === 'videos'): ?>
              <hr class="my-4">
              <?php if (!$videosList): ?>
                <div class="alert alert-light border text-center text-muted mb-0">
                  Os vídeos adicionados na administração aparecerão aqui automaticamente.
                </div>
              <?php else: ?>
                <div class="row g-3">
                  <?php foreach ($videosList as $vid):
                    $emb = video_embed_info((string)$vid['url']);
                    if (!$emb) continue;
                  ?>
                    <div class="col-12 col-md-6">
                      <div class="card h-100 border rounded-4 overflow-hidden">
                        <div class="ratio ratio-16x9 bg-dark">
                          <?php if ($emb['kind'] === 'iframe'): ?>
                            <iframe src="<?= e($emb['src']) ?>" title="<?= e((string)$vid['title']) ?>" loading="lazy" allowfullscreen></iframe>
                          <?php else: ?>
                            <video src="<?= e($emb['src']) ?>" controls class="w-100 h-100"></video>
                          <?php endif; ?>
                        </div>
                        <div class="p-3">
                          <h3 class="h6 fw-bold mb-1"><?= e((string)$vid['title']) ?></h3>
                          <?php if (!empty($vid['description'])): ?><p class="small text-muted mb-0"><?= e((string)$vid['description']) ?></p><?php endif; ?>
                        </div>
                      </div>
                    </div>
                  <?php endforeach; ?>
                </div>
              <?php endif; ?>
            <?php endif; ?>
            <?php if ($activePage['slug'] === 'contacte-nos'): ?>
              <hr class="my-4">
              <div class="alert alert-light border d-flex align-items-center gap-3 mb-4">
                <i class="bi bi-envelope-fill text-danger fs-4"></i>
                <div>
                  <div class="small text-muted fw-semibold">Destinatário do formulário</div>
                  <div class="fw-bold text-dark"><?= e($contactDestEmail) ?></div>
                </div>
              </div>
              <form id="contactForm" class="row g-3">
                <div class="col-md-6">
                  <label class="form-label small fw-bold">Nome completo</label>
                  <input class="form-control" name="name" required placeholder="O seu nome">
                </div>
                <div class="col-md-6">
                  <label class="form-label small fw-bold">Email</label>
                  <input class="form-control" type="email" name="email" required placeholder="seuemail@exemplo.com">
                </div>
                <div class="col-12">
                  <label class="form-label small fw-bold">Assunto</label>
                  <input class="form-control" name="subject" placeholder="Ex: Publicidade, Entrevista, Mensagem ao estúdio">
                </div>
                <div class="col-12">
                  <label class="form-label small fw-bold">Mensagem</label>
                  <textarea class="form-control" name="message" rows="5" required placeholder="Escreva a sua mensagem..."></textarea>
                </div>
                <div class="col-12">
                  <button class="btn btn-dark fw-bold px-4" type="submit"><i class="bi bi-send me-1"></i>Enviar mensagem</button>
                </div>
              </form>
              <div id="contactFeedback" class="alert py-2 small mt-3 d-none"></div>
            <?php endif; ?>
          </article>
        <?php else: ?>
          <?php foreach ($blocks as $blk): ?>
            <?php if ($blk['block_key'] === 'hero_and_grid'): ?>
              <?php if ($featured): ?>
                <a href="/?n=<?= (int)$featured['id'] ?>" class="rps-hero text-decoration-none shadow-sm mb-3">
                  <?php if (!empty($featured['image_url'])): ?>
                    <img src="<?= e(safe_url((string)$featured['image_url'])) ?>" alt="<?= e((string)$featured['title']) ?>">
                  <?php endif; ?>
                  <div class="rps-scrim p-4 p-md-5 text-white">
                    <span class="badge bg-danger text-uppercase mb-2">DESTAQUE</span>
                    <h1 class="h2 fw-bold mb-2 lh-sm"><?= e((string)$featured['title']) ?></h1>
                    <div class="small text-light">Publicado por <?= e((string)$featured['source_name']) ?> em <?= e((string)$featured['published_at']) ?></div>
                  </div>
                </a>
              <?php else: ?>
                <div class="card border-0 shadow-sm rounded-4 p-5 text-center text-muted mb-3">
                  <i class="bi bi-rss fs-1 mb-2"></i>
                  <p class="mb-0">As notícias RSS serão publicadas automaticamente aqui assim que os feeds sincronizarem.</p>
                </div>
              <?php endif; ?>

              <?php if ($rowNews): ?>
                <div class="row g-3 mb-4">
                  <?php foreach ($rowNews as $rn): ?>
                    <div class="col-6 col-md-3">
                      <a href="/?n=<?= (int)$rn['id'] ?>" class="rps-mini-card text-decoration-none shadow-sm">
                        <?php if (!empty($rn['image_url'])): ?>
                          <img src="<?= e(safe_url((string)$rn['image_url'])) ?>" alt="<?= e((string)$rn['title']) ?>">
                        <?php endif; ?>
                        <div class="rps-mini-scrim p-3 text-white fw-bold"><?= e((string)$rn['title']) ?></div>
                      </a>
                    </div>
                  <?php endforeach; ?>
                </div>
              <?php endif; ?>
            <?php elseif ($blk['block_key'] === 'inline_ad' && $inlineAd): ?>
              <div class="card border-0 shadow-sm rounded-4 p-2 mb-4">
                <a href="<?= e(safe_url((string)$inlineAd['target_url']) ?: '#') ?>" target="_blank" rel="noopener" onclick="fetch('/api.php?action=ad_click',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:<?= (int)$inlineAd['id'] ?>})})">
                  <div class="rps-ad-box" style="height:130px;background:<?= e((string)$inlineAd['bg_color']) ?>">
                    <?php if (!empty($inlineAd['image_url'])): ?>
                      <img src="<?= e(safe_url((string)$inlineAd['image_url'])) ?>" alt="<?= e((string)$inlineAd['label']) ?>" class="w-100 h-100" style="object-fit:cover">
                    <?php else: ?>
                      <?= e((string)$inlineAd['label']) ?>
                    <?php endif; ?>
                  </div>
                </a>
              </div>
            <?php elseif ($blk['block_key'] === 'videos' && $videosList):
              $homeVideos = array_slice($videosList, 0, (int)$blk['item_limit']);
            ?>
              <section class="card border-0 shadow-sm rounded-4 p-4 mb-4">
                <div class="d-flex justify-content-between align-items-baseline border-bottom pb-2 mb-3">
                  <div>
                    <h2 class="h6 fw-bold mb-0"><?= e((string)$blk['title']) ?></h2>
                    <?php if (!empty($blk['subtitle'])): ?><small class="text-muted"><?= e((string)$blk['subtitle']) ?></small><?php endif; ?>
                  </div>
                  <a href="/?p=videos" class="small fw-bold text-danger text-decoration-none">Ver todos <i class="bi bi-arrow-right"></i></a>
                </div>
                <div class="row g-3">
                  <?php foreach ($homeVideos as $vid):
                    $emb = video_embed_info((string)$vid['url']);
                    if (!$emb) continue;
                  ?>
                    <div class="col-12 col-sm-6">
                      <div class="border rounded-4 overflow-hidden bg-light h-100">
                        <div class="ratio ratio-16x9 bg-dark">
                          <?php if ($emb['kind'] === 'iframe'): ?>
                            <iframe src="<?= e($emb['src']) ?>" title="<?= e((string)$vid['title']) ?>" loading="lazy" allowfullscreen></iframe>
                          <?php else: ?>
                            <video src="<?= e($emb['src']) ?>" controls class="w-100 h-100"></video>
                          <?php endif; ?>
                        </div>
                        <div class="p-3">
                          <div class="fw-bold small text-dark text-truncate"><?= e((string)$vid['title']) ?></div>
                          <?php if (!empty($vid['description'])): ?><div class="small text-muted text-truncate"><?= e((string)$vid['description']) ?></div><?php endif; ?>
                        </div>
                      </div>
                    </div>
                  <?php endforeach; ?>
                </div>
              </section>
            <?php elseif ($blk['block_key'] === 'shows' && $scheduleShows):
              $todayBlockShows = array_slice(array_values(array_filter($scheduleShows, fn($ss) => $ss['day_key'] === $todayKey)), 0, (int)$blk['item_limit']);
            ?>
              <section class="card border-0 shadow-sm rounded-4 p-4 mb-4">
                <div class="d-flex justify-content-between align-items-baseline border-bottom pb-2 mb-3">
                  <h2 class="h6 fw-bold mb-0"><?= e((string)$blk['title']) ?></h2>
                  <small class="text-muted"><?= e($weekdays[$todayKey] ?? (string)$blk['subtitle']) ?></small>
                </div>
                <div class="row g-2">
                  <?php foreach ($todayBlockShows as $sh):
                    $isShLive = is_show_live($sh, $todayKey, $nowHHMM);
                  ?>
                    <div class="col-12 col-sm-6">
                      <div class="d-flex justify-content-between align-items-center border rounded-3 px-3 py-2 <?= $isShLive ? 'border-danger bg-danger bg-opacity-10' : 'bg-light' ?>">
                        <div>
                          <div class="small fw-bold text-danger" style="font-variant-numeric:tabular-nums">
                            <?= e((string)$sh['start_time']) ?> - <?= e((string)$sh['end_time']) ?>
                            <?php if ($isShLive): ?><span class="badge rounded-pill bg-danger ms-1" style="font-size:9px">NO AR</span><?php endif; ?>
                          </div>
                          <div class="fw-bold small"><?= e((string)$sh['title']) ?></div>
                        </div>
                        <small class="text-muted"><?= e((string)$sh['host']) ?></small>
                      </div>
                    </div>
                  <?php endforeach; ?>
                </div>
              </section>
            <?php elseif ($blk['block_key'] === 'category_news' && $news): ?>
              <section class="card border-0 shadow-sm rounded-4 p-4 mb-4">
                <div class="d-flex justify-content-between align-items-baseline border-bottom pb-2 mb-2">
                  <h2 class="h6 fw-bold mb-0"><?= e((string)$blk['title']) ?></h2>
                  <small class="text-muted"><?= e((string)$blk['category_filter']) ?></small>
                </div>
                <div class="list-group list-group-flush">
                  <?php
                    $cnt = 0;
                    foreach ($news as $n):
                      if ($blk['category_filter'] !== 'Todas' && $n['category'] !== $blk['category_filter']) continue;
                      if (++$cnt > (int)$blk['item_limit']) break;
                  ?>
                    <a href="/?n=<?= (int)$n['id'] ?>" class="list-group-item list-group-item-action px-0 d-flex justify-content-between align-items-center gap-3">
                      <div class="min-w-0">
                        <div class="small text-muted fw-semibold"><?= e((string)$n['category']) ?> · <?= e((string)$n['source_name']) ?> · <?= e((string)$n['published_at']) ?></div>
                        <div class="fw-bold text-dark text-truncate"><?= e((string)$n['title']) ?></div>
                      </div>
                      <i class="bi bi-arrow-right text-muted"></i>
                    </a>
                  <?php endforeach; ?>
                </div>
              </section>
            <?php endif; ?>
          <?php endforeach; ?>
        <?php endif; ?>
      </div>

      <!-- Coluna Direita -->
      <aside class="col-12 col-lg-4">
        <?php if ($sidebarAds): ?>
          <div class="card border-0 shadow-sm rounded-4 p-2 mb-4">
            <div id="rpsPartnersCarousel" class="carousel slide" data-bs-ride="carousel" data-bs-interval="4500" data-bs-pause="hover">
              <div class="carousel-inner rounded-3 overflow-hidden">
                <?php foreach ($sidebarAds as $idx => $ad):
                  $adUrl = safe_url((string)$ad['target_url']);
                  $adImg = safe_url((string)$ad['image_url']);
                ?>
                  <div class="carousel-item <?= $idx === 0 ? 'active' : '' ?>">
                    <a href="<?= e($adUrl ?: '#') ?>" <?= $adUrl ? 'target="_blank" rel="noopener"' : '' ?> class="text-decoration-none d-block" onclick="<?= $adUrl ? '' : 'event.preventDefault();' ?>fetch('/api.php?action=ad_click',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:<?= (int)$ad['id'] ?>})})">
                      <div class="rps-ad-box" style="background:<?= $adImg !== '' ? '#FFFFFF' : e((string)$ad['bg_color']) ?>">
                        <?php if ($adImg !== ''): ?>
                          <img src="<?= e($adImg) ?>" alt="<?= e((string)($ad['name'] ?: $ad['label'])) ?>" class="w-100 h-100 p-3" style="object-fit:contain">
                        <?php else: ?>
                          <?= e((string)$ad['label']) ?>
                        <?php endif; ?>
                      </div>
                    </a>
                  </div>
                <?php endforeach; ?>
              </div>
              <?php if (count($sidebarAds) > 1): ?>
                <button class="carousel-control-prev" type="button" data-bs-target="#rpsPartnersCarousel" data-bs-slide="prev" aria-label="Parceiro anterior">
                  <span class="carousel-control-prev-icon rounded-circle bg-dark bg-opacity-50 p-2" aria-hidden="true"></span>
                </button>
                <button class="carousel-control-next" type="button" data-bs-target="#rpsPartnersCarousel" data-bs-slide="next" aria-label="Parceiro seguinte">
                  <span class="carousel-control-next-icon rounded-circle bg-dark bg-opacity-50 p-2" aria-hidden="true"></span>
                </button>
              <?php endif; ?>
            </div>
            <?php if (count($sidebarAds) > 1): ?>
              <div class="d-flex justify-content-between align-items-center px-1 pt-2">
                <div class="rps-carousel-dots d-flex gap-1">
                  <?php foreach ($sidebarAds as $idx => $ad): ?>
                    <button type="button" data-bs-target="#rpsPartnersCarousel" data-bs-slide-to="<?= $idx ?>" class="<?= $idx === 0 ? 'active' : '' ?>" <?= $idx === 0 ? 'aria-current="true"' : '' ?> aria-label="Ver parceiro <?= $idx + 1 ?>"></button>
                  <?php endforeach; ?>
                </div>
                <small class="text-muted fw-semibold" style="font-size:11px"><?= count($sidebarAds) ?> parceiros</small>
              </div>
            <?php endif; ?>
          </div>
        <?php endif; ?>

        <div class="card border-0 shadow-sm rounded-4 p-4 text-center mb-4">
          <div class="small fw-bold text-uppercase text-muted" style="letter-spacing:.06em"><?= e($weatherCity) ?></div>
          <div id="wIcon" class="my-2" style="font-size:44px">⛅</div>
          <div id="wTemp" class="display-6 fw-bold" style="font-variant-numeric:tabular-nums">--°C</div>
          <div id="wCond" class="text-muted mb-3">A atualizar...</div>
          <div id="wMeta" class="small text-muted border-top pt-2">Humidade --% · Vento -- km/h</div>
          <div id="wUpdated" class="text-muted mt-1" style="font-size:11px"></div>
        </div>

        <div class="card border-0 shadow-sm rounded-4 p-4 mb-4">
          <strong class="d-block"><?= e($pwaName) ?></strong>
          <small class="text-muted d-block mb-3">Instale no Android, iPhone ou computador</small>
          <button id="pwaInstallBtn" class="btn btn-dark w-100 fw-bold" type="button">
            <i class="bi bi-download me-1"></i> Instalar aplicação
          </button>
        </div>

        <?php if ($socialLinks): ?>
          <div class="card border-0 shadow-sm rounded-4 p-4">
            <div class="small fw-bold text-uppercase text-muted mb-3" style="letter-spacing:.06em">Redes Sociais</div>
            <div class="d-flex flex-wrap gap-2">
              <?php foreach ($socialLinks as $soc): ?>
                <a href="<?= e($soc['url']) ?>" target="_blank" rel="noopener" class="btn btn-sm text-white fw-bold" style="background:<?= e($soc['color']) ?>">
                  <i class="bi <?= e($soc['icon']) ?> me-1"></i><?= e($soc['label']) ?>
                </a>
              <?php endforeach; ?>
            </div>
          </div>
        <?php endif; ?>
      </aside>
    </div>
  </main>

  <footer class="rps-footer mt-4 pt-5 pb-4">
    <div class="container-xl">
      <div class="row g-4">
        <div class="col-12 col-md-5">
          <?php if ($logoUrl !== ''): ?>
            <img src="<?= e($logoUrl) ?>" alt="<?= e($stationName) ?>" style="height:48px;width:auto;object-fit:contain" class="mb-2">
          <?php else: ?>
            <div class="fw-bold fst-italic mb-2" style="font-family:Georgia,serif;font-size:24px;color:#DC2626"><?= e($stationName) ?></div>
          <?php endif; ?>
          <p class="small text-secondary mb-0"><?= e($stationName) ?> — emissão em direto 24 horas por dia com música portuguesa, notícias e proximidade à comunidade.</p>
        </div>
        <div class="col-6 col-md-3">
          <h3 class="h6 text-white text-uppercase fw-bold small mb-3" style="letter-spacing:.06em">Navegação</h3>
          <ul class="list-unstyled small mb-0">
            <?php foreach ($topMenus as $fm):
              $fhref = $fm['page_slug'] ? ($fm['page_slug'] === 'home' ? '/' : '/?p=' . urlencode((string)$fm['page_slug'])) : safe_url((string)$fm['custom_url']);
            ?>
              <li class="mb-2"><a href="<?= e($fhref ?: '/') ?>"><?= e((string)$fm['label']) ?></a></li>
            <?php endforeach; ?>
          </ul>
        </div>
        <div class="col-6 col-md-4">
          <h3 class="h6 text-white text-uppercase fw-bold small mb-3" style="letter-spacing:.06em">Siga-nos e Emissão</h3>
          <p class="small text-secondary mb-3">No ar: <strong id="footerOnAirTitle" class="text-white"><?= e($onAirTitle) ?></strong> (<span id="footerOnAirHours"><?= e($onAirHours) ?></span>)</p>
          <?php if ($socialLinks): ?>
            <div class="d-flex flex-wrap gap-2">
              <?php foreach ($socialLinks as $soc): ?>
                <a href="<?= e($soc['url']) ?>" target="_blank" rel="noopener" class="btn btn-sm text-white fw-semibold" style="background:#162135;border:1px solid rgba(255,255,255,.12)">
                  <i class="bi <?= e($soc['icon']) ?> me-1"></i><?= e($soc['label']) ?>
                </a>
              <?php endforeach; ?>
            </div>
          <?php endif; ?>
        </div>
      </div>
      <div class="border-top border-secondary border-opacity-25 mt-4 pt-3 pb-5 pb-md-0 d-flex flex-wrap justify-content-between align-items-center gap-2 small text-secondary">
        <span>© <?= date('Y') ?> <?= e($stationName) ?>. Todos os direitos reservados.</span>
        <a href="/admin.php" class="fw-semibold text-light">Administração</a>
      </div>
    </div>
  </footer>

  <!-- Botão Flutuante Messenger -->
  <button class="rps-messenger-fab d-flex align-items-center gap-3 text-start" type="button" data-bs-toggle="modal" data-bs-target="#reqModal">
    <span class="bg-white rounded-circle d-inline-flex align-items-center justify-content-center" style="width:36px;height:36px;color:#585CE5">
      <i class="bi bi-messenger fs-5"></i>
    </span>
    <span class="lh-sm">
      <strong class="d-block" style="font-size:14px"><?= e($messengerTitle) ?></strong>
      <small class="opacity-75"><span class="text-success">●</span> <?= e($messengerSubtitle) ?></small>
    </span>
    <i class="bi bi-arrow-right"></i>
  </button>

  <!-- Modal Pedido Musical -->
  <div class="modal fade" id="reqModal" tabindex="-1" aria-hidden="true">
    <div class="modal-dialog modal-dialog-centered">
      <div class="modal-content rounded-4 border-0 shadow-lg">
        <div class="modal-header border-0 pb-0">
          <h5 class="modal-title fw-bold">Peça a sua música</h5>
          <button type="button" class="btn-close" data-bs-dismiss="modal"></button>
        </div>
        <div class="modal-body">
          <form id="reqForm">
            <div class="mb-2"><label class="form-label small fw-bold">O seu nome</label><input class="form-control" name="listener_name" required></div>
            <div class="mb-2"><label class="form-label small fw-bold">Música e artista</label><input class="form-control" name="song_title" required></div>
            <div class="mb-3"><label class="form-label small fw-bold">Dedicatória</label><textarea class="form-control" name="message" rows="2"></textarea></div>
            <button class="btn btn-dark w-100 fw-bold" type="submit">Enviar pedido ao estúdio</button>
          </form>
          <div id="reqFeedback" class="alert alert-success py-2 small mt-3 d-none">Pedido enviado com sucesso!</div>
          <a href="<?= e($messengerUrl) ?>" target="_blank" rel="noopener" class="btn w-100 fw-bold text-white mt-2" style="background:#585CE5">
            <i class="bi bi-messenger me-1"></i> Abrir no Messenger
          </a>
        </div>
      </div>
    </div>
  </div>

  <!-- Modal Lightbox Fotos -->
  <div class="modal fade" id="photoLightboxModal" tabindex="-1" aria-hidden="true">
    <div class="modal-dialog modal-lg modal-dialog-centered">
      <div class="modal-content bg-dark text-white border-0 rounded-4 overflow-hidden">
        <div class="modal-header border-secondary border-opacity-25">
          <div>
            <div id="plCat" class="small fw-bold text-danger text-uppercase"></div>
            <h5 id="plTitle" class="modal-title fw-bold mb-0"></h5>
          </div>
          <button type="button" class="btn-close btn-close-white" data-bs-dismiss="modal"></button>
        </div>
        <div class="modal-body p-0 text-center bg-black">
          <img id="plImg" src="" alt="" class="img-fluid" style="max-height:72vh;object-fit:contain">
        </div>
        <div id="plCaption" class="modal-footer justify-content-start border-secondary border-opacity-25 small text-light d-none"></div>
      </div>
    </div>
  </div>

  <!-- Modal Guia PWA -->
  <div class="modal fade" id="pwaModal" tabindex="-1" aria-hidden="true">
    <div class="modal-dialog modal-dialog-centered">
      <div class="modal-content rounded-4 border-0 shadow-lg">
        <div class="modal-header border-0"><h5 class="modal-title fw-bold">Instalar <?= e($pwaName) ?></h5><button type="button" class="btn-close" data-bs-dismiss="modal"></button></div>
        <div class="modal-body small text-secondary">
          <p><strong>iPhone / iPad (Safari):</strong> toque em <strong>Partilhar</strong> e escolha <strong>Adicionar ao Ecrã Principal</strong>.</p>
          <p class="mb-0"><strong>Android / Computador (Chrome/Edge):</strong> abra o menu do navegador e selecione <strong>Instalar aplicação</strong>.</p>
        </div>
      </div>
    </div>
  </div>

  <script src="https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/js/bootstrap.bundle.min.js"></script>
  <script>
    if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.php').catch(() => {});
    const tickerTrack = document.querySelector('.rps-ticker-track');
    const tickerPxPerSec = <?= $tickerPxPerSec ?>;
    const syncTickerSpeed = () => {
      if (tickerTrack && tickerTrack.scrollWidth > 0) {
        tickerTrack.style.animationDuration = Math.max(40, Math.round((tickerTrack.scrollWidth / 2) / tickerPxPerSec)) + 's';
      }
    };
    syncTickerSpeed();
    window.addEventListener('resize', syncTickerSpeed);
    let deferredPrompt = null;
    window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferredPrompt = e; });
    document.getElementById('pwaInstallBtn').onclick = async () => {
      if (deferredPrompt) { deferredPrompt.prompt(); await deferredPrompt.userChoice; deferredPrompt = null; }
      else { new bootstrap.Modal(document.getElementById('pwaModal')).show(); }
    };
    const clockEl = document.getElementById('clock');
    const rpsSchedule = <?= json_encode($scheduleShows, JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT | JSON_UNESCAPED_UNICODE) ?>;
    const rpsWeekdays = <?= json_encode($weekdays, JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT | JSON_UNESCAPED_UNICODE) ?>;
    const rpsTeamPhotos = <?= json_encode(
      array_reduce($teamMembers, function ($acc, $tm) {
        $p = safe_url((string)($tm['photo_url'] ?? ''));
        if ($p !== '') $acc[mb_strtolower(trim((string)$tm['name']))] = $p;
        return $acc;
      }, []),
      JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT | JSON_UNESCAPED_UNICODE
    ) ?>;
    const rpsDayKeys = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sab'];
    const rpsFallbackOnAir = {
      title: <?= json_encode($showName, JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT | JSON_UNESCAPED_UNICODE) ?>,
      host: <?= json_encode($showHost, JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT | JSON_UNESCAPED_UNICODE) ?>,
      hours: <?= json_encode($showHours, JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT | JSON_UNESCAPED_UNICODE) ?>,
      initials: <?= json_encode($hostInitials, JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT | JSON_UNESCAPED_UNICODE) ?>,
    };
    const isLiveShow = (s, dk, hhmm) => {
      if (s.day_key !== dk) return false;
      if (s.end_time >= s.start_time) return hhmm >= s.start_time && hhmm <= s.end_time;
      return hhmm >= s.start_time || hhmm <= s.end_time;
    };
    const hostInitials = (name) => {
      const t = (name || '').trim();
      if (t.toLowerCase() === 'auto dj') return 'AUTO DJ';
      return t.split(/\s+/).slice(0, 2).map((p) => (p[0] || '').toUpperCase()).join('');
    };
    const syncClockAndOnAir = () => {
      const now = new Date();
      const hhmm = String(now.getHours()).padStart(2, '0') + ':' + String(now.getMinutes()).padStart(2, '0');
      const dk = rpsDayKeys[now.getDay()] || 'seg';
      clockEl.textContent = hhmm;
      const live = rpsSchedule.find((s) => isLiveShow(s, dk, hhmm));
      const title = live ? live.title : rpsFallbackOnAir.title;
      const host = live ? live.host : rpsFallbackOnAir.host;
      const hours = live ? (live.start_time + ' - ' + live.end_time) : rpsFallbackOnAir.hours;
      const elTitle = document.getElementById('onAirTitle');
      const elHost = document.getElementById('onAirHost');
      const elHours = document.getElementById('onAirHours');
      const elMedia = document.getElementById('onAirMedia');
      const elFootTitle = document.getElementById('footerOnAirTitle');
      const elFootHours = document.getElementById('footerOnAirHours');
      const elProgClock = document.getElementById('progLiveClock');
      const elProgTitle = document.getElementById('progLiveTitle');
      const elProgMeta = document.getElementById('progLiveMeta');
      if (elTitle) elTitle.textContent = title;
      if (elHost) elHost.textContent = host;
      if (elHours) elHours.textContent = hours;
      if (elMedia) {
        const photo = rpsTeamPhotos[(host || '').trim().toLowerCase()];
        elMedia.textContent = '';
        if (photo) {
          const img = document.createElement('img');
          img.src = photo;
          img.alt = host;
          img.className = 'rounded-circle border border-2 border-danger';
          img.style.cssText = 'width:46px;height:46px;object-fit:cover';
          elMedia.appendChild(img);
        } else {
          const div = document.createElement('div');
          div.className = 'rps-onair-avatar';
          div.textContent = live ? hostInitials(host) : rpsFallbackOnAir.initials;
          elMedia.appendChild(div);
        }
      }
      if (elFootTitle) elFootTitle.textContent = title;
      if (elFootHours) elFootHours.textContent = hours;
      if (elProgClock) elProgClock.textContent = (rpsWeekdays[dk] || '') + ' · ' + hhmm;
      if (elProgTitle) elProgTitle.textContent = title;
      if (elProgMeta) elProgMeta.textContent = hours + ' · Locutor: ' + host;
    };
    syncClockAndOnAir(); setInterval(syncClockAndOnAir, 15000);
    const audio = document.getElementById('radioAudio');
    const playBtn = document.getElementById('playBtn');
    const volSlider = document.getElementById('volSlider');
    if (audio && playBtn) {
      playBtn.onclick = () => {
        if (audio.paused) { audio.play().catch(() => {}); playBtn.innerHTML = '<i class="bi bi-stop-fill fs-5"></i>'; }
        else { audio.pause(); playBtn.innerHTML = '<i class="bi bi-play-fill fs-5"></i>'; }
      };
      if (volSlider) volSlider.oninput = (e) => { audio.volume = Number(e.target.value); };
    }
    document.getElementById('reqForm').onsubmit = async (e) => {
      e.preventDefault();
      const res = await fetch('/api.php?action=song_request', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(Object.fromEntries(new FormData(e.target).entries()))
      });
      if (res.ok) { e.target.reset(); document.getElementById('reqFeedback').classList.remove('d-none'); }
    };
    const plModal = document.getElementById('photoLightboxModal');
    if (plModal) {
      plModal.addEventListener('show.bs.modal', (ev) => {
        const btn = ev.relatedTarget;
        if (!btn) return;
        document.getElementById('plImg').src = btn.dataset.src || '';
        document.getElementById('plImg').alt = btn.dataset.title || '';
        document.getElementById('plTitle').textContent = btn.dataset.title || '';
        document.getElementById('plCat').textContent = btn.dataset.cat || '';
        const cap = document.getElementById('plCaption');
        cap.textContent = btn.dataset.caption || '';
        cap.classList.toggle('d-none', !btn.dataset.caption);
      });
    }
    const contactForm = document.getElementById('contactForm');
    if (contactForm) {
      contactForm.onsubmit = async (e) => {
        e.preventDefault();
        const fb = document.getElementById('contactFeedback');
        fb.className = 'alert py-2 small mt-3 d-none';
        const res = await fetch('/api.php?action=contact', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(Object.fromEntries(new FormData(contactForm).entries()))
        });
        const data = await res.json().catch(() => ({}));
        if (res.ok) {
          contactForm.reset();
          fb.className = 'alert alert-success py-2 small mt-3';
          fb.textContent = 'Mensagem enviada para ' + (data.recipient || 'o estúdio') + ' com sucesso!';
        } else {
          fb.className = 'alert alert-danger py-2 small mt-3';
          fb.textContent = data.error || 'Não foi possível enviar a mensagem.';
        }
      };
    }
    async function loadWeather() {
      try {
        const res = await fetch('https://api.open-meteo.com/v1/forecast?latitude=<?= $weatherLat ?>&longitude=<?= $weatherLon ?>&current=temperature_2m,relative_humidity_2m,weather_code,wind_speed_10m');
        const c = (await res.json()).current;
        document.getElementById('wTemp').textContent = Math.round(c.temperature_2m) + '°C';
        document.getElementById('wMeta').textContent = 'Humidade ' + Math.round(c.relative_humidity_2m) + '% · Vento ' + Math.round(c.wind_speed_10m) + ' km/h';
        document.getElementById('wCond').textContent = c.weather_code === 0 ? 'Céu limpo' : c.weather_code <= 3 ? 'Nublado' : c.weather_code < 60 ? 'Nevoeiro / Chuvisco' : 'Chuva';
        document.getElementById('wUpdated').textContent = 'Atualizado às ' + new Date().toLocaleTimeString('pt-PT', { hour: '2-digit', minute: '2-digit' });
      } catch {}
    }
    loadWeather();
    <?php if ($weatherAuto): ?>setInterval(loadWeather, <?= $weatherInterval * 60000 ?>);<?php endif; ?>
  </script>
</body>
</html>
