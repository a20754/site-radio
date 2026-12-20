# Rádio Portugal Sarthe — Bootstrap 5 + PHP 8 + SQLite Protegido

Este diretório contém o site **completo e 100% administrável**, usando **exclusivamente Bootstrap 5 + PHP 8 + SQLite**.

## Como funcionam as notícias RSS como Admin
- Os feeds RSS pré-configurados (`RTP Notícias` e `Observador`) são puxados automaticamente (`maybe_auto_sync_rss()` na abertura do site com cooldown configurável, ou via Cron `rss_cron.php`).
- Por omissão, a opção **Publicar RSS como Admin** está ativa (`rss_publish_as_admin = 1`), guardando cada notícia diretamente na tabela `news` com `status = 'published'` e autor **`Admin`**, extraindo automaticamente a imagem de capa (`media:content`, `enclosure` ou `<img>`).
- Prevenção de duplicados por `guid`, URL e título.
- Aprovação manual opcional (global ou individual por feed).

## Proteção da Base de Dados SQLite
- Guardada em `storage/radio_portugal_sarthe.sqlite` (bloqueada por `.htaccess`, `storage/.htaccess` e `storage/index.php` com `403 Forbidden`).
- Recomenda-se definir `RPS_DB_PATH=/home/SEU_UTILIZADOR/dados_privados/radio.sqlite` fora de `public_html`.
- Pasta `uploads/` protegida contra execução PHP via `.htaccess`.
- PDO com prepared statements, `password_hash()`, tokens CSRF e escape XSS em todas as páginas.

## Como publicar
Envie **apenas** o conteúdo da pasta `/php-site/` para o seu alojamento PHP 8.1+ (`pdo_sqlite`, `curl`, `simplexml`, `mbstring`).
Cron opcional:
```cron
0,15,30,45 * * * * php /caminho/para/rss_cron.php
```
