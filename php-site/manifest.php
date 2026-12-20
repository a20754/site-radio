<?php
declare(strict_types=1);
require_once __DIR__ . '/config.php';

header('Content-Type: application/manifest+json; charset=utf-8');
header('Cache-Control: no-store');

$manifest = [
    'id' => '/',
    'name' => get_setting('pwa_name', 'Rádio Portugal Sarthe'),
    'short_name' => mb_substr(get_setting('pwa_short_name', 'RPS Rádio'), 0, 12),
    'description' => get_setting('pwa_description', 'Rádio Portugal Sarthe em direto.'),
    'start_url' => '/',
    'scope' => '/',
    'display' => get_setting('pwa_display', 'standalone'),
    'theme_color' => get_setting('pwa_theme_color', '#0C1421'),
    'background_color' => get_setting('pwa_bg_color', '#F3F6FA'),
    'icons' => [
        ['src' => '/pwa-192x192.png', 'sizes' => '192x192', 'type' => 'image/png', 'purpose' => 'any'],
        ['src' => '/pwa-512x512.png', 'sizes' => '512x512', 'type' => 'image/png', 'purpose' => 'any'],
        ['src' => '/pwa-maskable-512x512.png', 'sizes' => '512x512', 'type' => 'image/png', 'purpose' => 'maskable'],
    ],
];

echo json_encode($manifest, JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES);
