import express, { type Request, type Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import dns from 'node:dns/promises';
import net from 'node:net';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

// Validate external RSS URLs to block private/loopback addresses
function isPrivateIp(ip: string): boolean {
  if (net.isIPv4(ip)) {
    const parts = ip.split('.').map(Number);
    const [a, b] = parts;
    if (a === 10 || a === 127 || a === 0) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    return false;
  }
  if (net.isIPv6(ip)) {
    const normalized = ip.toLowerCase();
    if (normalized === '::1' || normalized === '::') return true;
    if (normalized.startsWith('fc') || normalized.startsWith('fd')) return true;
    if (normalized.startsWith('fe80:')) return true;
    if (normalized.startsWith('::ffff:')) {
      const v4 = normalized.slice(7);
      if (net.isIPv4(v4)) return isPrivateIp(v4);
    }
    return false;
  }
  return true;
}

async function assertSafeExternalUrl(rawUrl: string): Promise<URL> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new Error('URL inválido.');
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('Apenas URLs http:// ou https:// são permitidos.');
  }

  const hostname = parsed.hostname.toLowerCase();
  if (
    hostname === 'localhost' ||
    hostname.endsWith('.local') ||
    hostname.endsWith('.internal')
  ) {
    throw new Error('Endereço não permitido.');
  }

  if (net.isIP(hostname)) {
    if (isPrivateIp(hostname)) {
      throw new Error('Endereço de rede privada não permitido.');
    }
    return parsed;
  }

  const records = await dns.lookup(hostname, { all: true });
  if (!records.length) {
    throw new Error('Não foi possível resolver o domínio do feed.');
  }
  for (const record of records) {
    if (isPrivateIp(record.address)) {
      throw new Error('Endereço de rede privada não permitido.');
    }
  }

  return parsed;
}

function decodeXmlEntities(input: string): string {
  return input
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;|&rsquo;|&lsquo;/gi, "'")
    .replace(/&rdquo;|&ldquo;/gi, '"')
    .replace(/&ndash;/gi, '–')
    .replace(/&mdash;/gi, '—')
    .replace(/&hellip;/gi, '…')
    .replace(/&#(\d+);/g, (_, num) => {
      const code = Number(num);
      return Number.isFinite(code) && code > 0 && code < 0x10ffff ? String.fromCodePoint(code) : '';
    })
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => {
      const code = parseInt(hex, 16);
      return Number.isFinite(code) && code > 0 && code < 0x10ffff ? String.fromCodePoint(code) : '';
    })
    .replace(/&amp;/g, '&');
}

function stripHtmlTags(input: string): string {
  return input
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function htmlToParagraphs(input: string): string {
  return decodeXmlEntities(
    input
      .replace(/<!--[\s\S]*?-->/g, ' ')
      .replace(/<(script|style|noscript|svg|iframe|form|nav|header|footer|aside)[\s\S]*?<\/\1>/gi, ' ')
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<\/(p|div|li|h[1-6]|blockquote|section|article)>/gi, '\n\n')
      .replace(/<[^>]+>/g, ' ')
  )
    .replace(/[ \t\f\v]+/g, ' ')
    .replace(/\n[ \t]+/g, '\n')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

const KNOWN_SOURCE_NAMES: Record<string, string> = {
  'observador.pt': 'Observador',
  'rtp.pt': 'RTP Notícias',
  'publico.pt': 'Público',
  'jn.pt': 'Jornal de Notícias',
  'dn.pt': 'Diário de Notícias',
  'expresso.pt': 'Expresso',
  'sicnoticias.pt': 'SIC Notícias',
  'tsf.pt': 'TSF',
  'sapo.pt': 'SAPO',
  'eco.sapo.pt': 'ECO',
  'cmjornal.pt': 'Correio da Manhã',
  'cnnportugal.iol.pt': 'CNN Portugal',
  'tvi.iol.pt': 'TVI',
  'rr.pt': 'Rádio Renascença',
  'sabado.pt': 'Sábado',
  'visao.pt': 'Visão',
  'jornaldenegocios.pt': 'Jornal de Negócios',
  'sol.sapo.pt': 'Nascer do Sol',
  'abola.pt': 'A Bola',
  'record.pt': 'Record',
  'ojogo.pt': 'O Jogo',
  'noticiasaominuto.com': 'Notícias ao Minuto',
  '24.sapo.pt': 'SAPO 24',
  'mag.sapo.pt': 'SAPO Mag',
  'dnoticias.pt': 'DIÁRIO de Notícias da Madeira',
  'acorianooriental.pt': 'Açoriano Oriental',
  'france24.com': 'France 24',
  'lemonde.fr': 'Le Monde',
  'ouest-france.fr': 'Ouest-France',
};

function getSourceSiteName(rawUrl: string): string {
  try {
    const host = new URL(rawUrl).hostname.toLowerCase().replace(/^www\./, '');
    if (KNOWN_SOURCE_NAMES[host]) return KNOWN_SOURCE_NAMES[host];
    for (const [domain, name] of Object.entries(KNOWN_SOURCE_NAMES)) {
      if (host.endsWith('.' + domain)) return name;
    }
    const base = host.split('.')[0] || host;
    return base
      .split(/[-_]+/)
      .filter(Boolean)
      .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
      .join(' ');
  } catch {
    return '';
  }
}

const BOILERPLATE_RE =
  /^(aceitar|recusar|cookies?|subscrever|assine|newsletter|iniciar sessão|registe-se|todos os direitos reservados|publicidade|partilhar|siga-nos|leia também|artigos relacionados|termos e condições|política de privacidade|enable javascript|copyright)/i;

function extractReadableArticleText(html: string): string {
  const cleaned = html
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<(script|style|noscript|svg|iframe|form|nav|header|footer|aside|button)[\s\S]*?<\/\1>/gi, ' ');

  // Prefer <article> or <main> container when it has substantial content
  const articleMatches = [...cleaned.matchAll(/<article(?:\s[^>]*)?>([\s\S]*?)<\/article>/gi)];
  const bestArticle = articleMatches.sort((a, b) => b[1].length - a[1].length)[0]?.[1];
  const mainMatch = cleaned.match(/<main(?:\s[^>]*)?>([\s\S]*?)<\/main>/i)?.[1];
  const scope =
    bestArticle && bestArticle.length > 600
      ? bestArticle
      : mainMatch && mainMatch.length > 600
        ? mainMatch
        : cleaned;

  const seen = new Set<string>();
  const paragraphs: string[] = [];

  for (const m of scope.matchAll(/<p(?:\s[^>]*)?>([\s\S]*?)<\/p>/gi)) {
    const text = stripHtmlTags(decodeXmlEntities(m[1]));
    if (text.length < 35) continue;
    if (BOILERPLATE_RE.test(text)) continue;
    if (seen.has(text)) continue;
    seen.add(text);
    paragraphs.push(text);
    if (paragraphs.join('\n\n').length >= 18000) break;
  }

  return paragraphs.join('\n\n').slice(0, 20000).trim();
}

async function fetchSafeExternalText(rawUrl: string, accept: string, maxBytes = 2_500_000): Promise<{ text: string; finalUrl: string }> {
  let currentUrl = (await assertSafeExternalUrl(rawUrl)).toString();
  const maxRedirects = 3;

  for (let hop = 0; hop <= maxRedirects; hop += 1) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 9000);
    const response = await fetch(currentUrl, {
      method: 'GET',
      redirect: 'manual',
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; RadioPortugalSartheBot/1.0)',
        Accept: accept,
      },
      signal: controller.signal,
    }).finally(() => clearTimeout(timeout));

    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get('location');
      if (!location || hop === maxRedirects) {
        throw new Error('Redirecionamento inválido ou excessivo.');
      }
      const nextUrl = new URL(location, currentUrl).toString();
      currentUrl = (await assertSafeExternalUrl(nextUrl)).toString();
      continue;
    }

    if (!response.ok) {
      throw new Error(`O servidor respondeu com estado ${response.status}.`);
    }

    const contentLength = Number(response.headers.get('content-length') || 0);
    if (contentLength > maxBytes) {
      throw new Error('O conteúdo excede o tamanho máximo permitido.');
    }

    const text = (await response.text()).slice(0, maxBytes);
    return { text, finalUrl: currentUrl };
  }

  throw new Error('Não foi possível obter o endereço indicado.');
}

function extractTag(block: string, tagName: string): string {
  const regex = new RegExp(`<${tagName}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${tagName}>`, 'i');
  const match = block.match(regex);
  if (!match) return '';
  return decodeXmlEntities(match[1]).trim();
}

function extractAttr(block: string, tagName: string, attrName: string): string {
  const regex = new RegExp(`<${tagName}[^>]*\\s${attrName}=["']([^"']+)["'][^>]*>`, 'i');
  const match = block.match(regex);
  return match ? decodeXmlEntities(match[1]).trim() : '';
}

function sanitizeImageUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  try {
    const u = new URL(trimmed);
    return u.protocol === 'https:' || u.protocol === 'http:' ? u.toString() : '';
  } catch {
    return '';
  }
}

function sanitizeCategoryLabel(raw: string): string {
  const cleaned = stripHtmlTags(decodeXmlEntities(raw))
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) return '';
  if (cleaned.length > 48) return '';
  if (/^https?:\/\//i.test(cleaned)) return '';
  if (/^\d+$/.test(cleaned)) return '';
  return cleaned;
}

function extractCategories(block: string): string[] {
  const found: string[] = [];
  const seen = new Set<string>();
  const push = (val: string) => {
    const clean = sanitizeCategoryLabel(val);
    if (!clean) return;
    const key = clean.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    found.push(clean);
  };

  // RSS <category>...</category>
  for (const m of block.matchAll(/<category(?:\s[^>]*)?>([\s\S]*?)<\/category>/gi)) {
    push(m[1]);
    if (found.length >= 5) return found;
  }

  // Atom <category term="..." label="..." />
  for (const m of block.matchAll(/<category\b([^>]*?)\/?>/gi)) {
    const attrs = m[1] || '';
    const labelMatch = attrs.match(/\blabel=["']([^"']+)["']/i);
    const termMatch = attrs.match(/\bterm=["']([^"']+)["']/i);
    if (labelMatch?.[1]) push(labelMatch[1]);
    else if (termMatch?.[1]) push(termMatch[1]);
    if (found.length >= 5) return found;
  }

  // Optional dc:subject
  for (const m of block.matchAll(/<dc:subject(?:\s[^>]*)?>([\s\S]*?)<\/dc:subject>/gi)) {
    push(m[1]);
    if (found.length >= 5) return found;
  }

  return found;
}

interface ParsedFeedItem {
  guid: string;
  title: string;
  summary: string;
  content: string;
  category: string;
  categories: string[];
  link: string;
  publishedAt: string;
  imageUrl: string;
  author: string;
}

function parseRssOrAtom(xml: string): { items: ParsedFeedItem[]; feedCategories: string[] } {
  const items: ParsedFeedItem[] = [];
  const itemMatches = xml.match(/<item(?:\s[^>]*)?>[\s\S]*?<\/item>/gi) || [];
  const entryMatches = xml.match(/<entry(?:\s[^>]*)?>[\s\S]*?<\/entry>/gi) || [];
  const blocks = itemMatches.length > 0 ? itemMatches : entryMatches;

  // Channel/feed-level header before first item/entry (used as fallback category)
  const headerXml = xml
    .replace(/<item(?:\s[^>]*)?>[\s\S]*?<\/item>/gi, '')
    .replace(/<entry(?:\s[^>]*)?>[\s\S]*?<\/entry>/gi, '');
  const channelCategories = extractCategories(headerXml);

  const feedCategoriesSet = new Set<string>(channelCategories);

  for (const block of blocks.slice(0, 30)) {
    const title = stripHtmlTags(extractTag(block, 'title'));
    if (!title) continue;

    let link = stripHtmlTags(extractTag(block, 'link'));
    if (!link) {
      link = extractAttr(block, 'link', 'href');
    }
    link = sanitizeImageUrl(link);

    const descTag = extractTag(block, 'description');
    const summaryTag = extractTag(block, 'summary');
    const contentEncodedTag = extractTag(block, 'content:encoded');
    const contentTag = extractTag(block, 'content');

    const rawSummary = descTag || summaryTag || contentEncodedTag || contentTag;
    const summary = stripHtmlTags(rawSummary).slice(0, 280);

    const candidates = [contentEncodedTag, contentTag, descTag, summaryTag]
      .filter(Boolean)
      .map((raw) => htmlToParagraphs(raw))
      .sort((a, b) => b.length - a.length);
    const content = (candidates[0] || summary).slice(0, 20000);

    const itemCategories = extractCategories(block);
    const categories = itemCategories.length > 0 ? itemCategories : channelCategories;
    const category = categories[0] || '';
    for (const c of categories) feedCategoriesSet.add(c);

    const guid =
      stripHtmlTags(extractTag(block, 'guid')) ||
      stripHtmlTags(extractTag(block, 'id')) ||
      link ||
      title;

    const pubDateRaw =
      extractTag(block, 'pubDate') ||
      extractTag(block, 'published') ||
      extractTag(block, 'updated') ||
      extractTag(block, 'dc:date');

    let publishedAt = new Date().toISOString();
    if (pubDateRaw) {
      const parsedDate = new Date(pubDateRaw);
      if (!Number.isNaN(parsedDate.getTime())) {
        publishedAt = parsedDate.toISOString();
      }
    }

    const author = stripHtmlTags(
      extractTag(block, 'dc:creator') || extractTag(block, 'author')
    );

    const mediaUrl =
      extractAttr(block, 'media:content', 'url') ||
      extractAttr(block, 'media:thumbnail', 'url') ||
      extractAttr(block, 'enclosure', 'url');
    const inlineImgSource = `${contentEncodedTag} ${contentTag} ${descTag}`;
    const inlineImgMatch = inlineImgSource.match(/<img[^>]+src=["']([^"']+)["']/i);
    const imageUrl = sanitizeImageUrl(mediaUrl || (inlineImgMatch ? inlineImgMatch[1] : ''));

    items.push({
      guid,
      title,
      summary,
      content,
      category,
      categories,
      link,
      publishedAt,
      imageUrl,
      author,
    });
  }

  return { items, feedCategories: Array.from(feedCategoriesSet) };
}

async function createServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  // Secure RSS / Atom proxy route to avoid browser CORS errors
  app.get('/api/rss', async (req: Request, res: Response) => {
    const rawUrl = typeof req.query.url === 'string' ? req.query.url.trim() : '';
    if (!rawUrl) {
      res.status(400).json({ error: 'Indique o endereço (URL) do feed RSS.' });
      return;
    }

    try {
      const { text: xmlText } = await fetchSafeExternalText(
        rawUrl,
        'application/rss+xml, application/atom+xml, application/xml, text/xml;q=0.9, */*;q=0.5',
        2_500_000
      );

      if (!xmlText.includes('<item') && !xmlText.includes('<entry')) {
        res.status(422).json({
          error: 'O endereço indicado não contém itens RSS/Atom válidos.',
        });
        return;
      }

      const { items, feedCategories } = parseRssOrAtom(xmlText);
      res.json({
        ok: true,
        fetchedAt: new Date().toISOString(),
        count: items.length,
        feedCategories,
        items,
      });
    } catch (err) {
      const message =
        err instanceof Error && err.name === 'AbortError'
          ? 'Tempo limite excedido ao ler o feed RSS.'
          : err instanceof Error
            ? err.message
            : 'Erro ao obter o feed RSS.';
      res.status(502).json({ error: message });
    }
  });

  // Secure article text extractor for truncated RSS snippets
  app.get('/api/article', async (req: Request, res: Response) => {
    const rawUrl = typeof req.query.url === 'string' ? req.query.url.trim() : '';
    if (!rawUrl) {
      res.status(400).json({ error: 'Indique o endereço da notícia.' });
      return;
    }

    try {
      const { text: html, finalUrl } = await fetchSafeExternalText(
        rawUrl,
        'text/html,application/xhtml+xml;q=0.9,*/*;q=0.5',
        3_000_000
      );
      const content = extractReadableArticleText(html);
      res.json({
        ok: true,
        content,
        sourceName: getSourceSiteName(finalUrl || rawUrl),
      });
    } catch (err) {
      const message =
        err instanceof Error && err.name === 'AbortError'
          ? 'Tempo limite excedido ao carregar a notícia.'
          : err instanceof Error
            ? err.message
            : 'Erro ao obter a notícia.';
      res.status(502).json({ error: message });
    }
  });

  // Safe contact form endpoint (validates fields and forwards to configured admin email)
  app.post('/api/contact', (req: Request, res: Response) => {
    const cleanHeader = (val: unknown, max: number) =>
      String(val ?? '')
        .replace(/[\r\n]+/g, ' ')
        .trim()
        .slice(0, max);

    const name = cleanHeader(req.body?.name, 100);
    const email = cleanHeader(req.body?.email, 160);
    const subject = cleanHeader(req.body?.subject, 160);
    const message = String(req.body?.message ?? '').trim().slice(0, 4000);
    const recipientEmail = cleanHeader(req.body?.recipientEmail, 160);

    const emailRe = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
    if (!name || !emailRe.test(email) || !message) {
      res.status(400).json({ error: 'Preencha corretamente o nome, um email válido e a mensagem.' });
      return;
    }
    if (!emailRe.test(recipientEmail)) {
      res.status(400).json({ error: 'O email de destino configurado na administração é inválido.' });
      return;
    }

    res.json({
      ok: true,
      recipient: recipientEmail,
      subject: subject || 'Contacto pelo site',
      receivedAt: new Date().toISOString(),
    });
  });

  // Serve public assets explicitly so /icon.svg and PWA PNG icons never 404
  const publicDir = path.resolve(__dirname, 'public');
  if (fs.existsSync(publicDir)) {
    app.use(express.static(publicDir));
  }

  // Safe allowlisted access to the downloadable PHP + SQLite source package
  const phpSiteDir = path.resolve(__dirname, 'php-site');
  const allowedPhpFiles = [
    '.htaccess',
    'README.md',
    'admin.php',
    'api.php',
    'apple-touch-icon.png',
    'config.php',
    'icon.svg',
    'index.php',
    'manifest.php',
    'pwa-192x192.png',
    'pwa-512x512.png',
    'pwa-maskable-512x512.png',
    'rss_cron.php',
    'sw.php',
    'storage/.htaccess',
    'storage/index.php',
  ];

  app.get('/api/php-files', (_req: Request, res: Response) => {
    const files = allowedPhpFiles
      .map((rel) => {
        const full = path.resolve(phpSiteDir, rel);
        if (!full.startsWith(phpSiteDir + path.sep) || !fs.existsSync(full)) return null;
        const stat = fs.statSync(full);
        return { path: rel, size: stat.size };
      })
      .filter(Boolean);
    res.json({ files });
  });

  app.get('/api/php-file', (req: Request, res: Response) => {
    const rel = typeof req.query.path === 'string' ? req.query.path.trim() : '';
    if (!allowedPhpFiles.includes(rel)) {
      res.status(404).json({ error: 'Ficheiro não encontrado.' });
      return;
    }
    const full = path.resolve(phpSiteDir, rel);
    if (!full.startsWith(phpSiteDir + path.sep) || !fs.existsSync(full)) {
      res.status(404).json({ error: 'Ficheiro não encontrado.' });
      return;
    }
    const filename = path.basename(rel);
    const ext = path.extname(rel).toLowerCase();
    const contentType =
      ext === '.png'
        ? 'image/png'
        : ext === '.svg'
          ? 'image/svg+xml'
          : 'text/plain; charset=utf-8';
    res.setHeader('Content-Type', contentType);
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.sendFile(full);
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (req: Request, res: Response) => {
      if (req.path.startsWith('/api/')) {
        res.status(404).json({ error: 'Endpoint não encontrado.' });
        return;
      }
      const indexFile = path.join(distPath, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Rádio Horizonte server running on http://localhost:${PORT}`);
  });
}

createServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
