import { useCallback, useEffect, useRef, useState } from 'react';
import { DEFAULT_SITE_STATE } from '../data/defaultState';
import type { SiteState, NewsArticle } from '../types/cms';
import { buildManifestJson } from '../utils/pwaGenerator';

const STORAGE_KEY = 'rps_portal_state_v1';

function normalizeKey(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function loadInitialState(): SiteState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_SITE_STATE;
    const parsed = JSON.parse(raw) as Partial<SiteState>;
    return {
      ...DEFAULT_SITE_STATE,
      ...parsed,
      radio: {
        ...DEFAULT_SITE_STATE.radio,
        ...(parsed.radio || {}),
        tickerSpeedSeconds:
          typeof parsed.radio?.tickerSpeedSeconds === 'number'
            ? parsed.radio.tickerSpeedSeconds
            : DEFAULT_SITE_STATE.radio.tickerSpeedSeconds,
        tickerPxPerSec:
          typeof parsed.radio?.tickerPxPerSec === 'number'
            ? Math.max(10, Math.min(80, parsed.radio.tickerPxPerSec))
            : DEFAULT_SITE_STATE.radio.tickerPxPerSec,
        socialLinks: {
          ...DEFAULT_SITE_STATE.radio.socialLinks,
          ...(parsed.radio?.socialLinks || {}),
        },
      },
      weather: { ...DEFAULT_SITE_STATE.weather, ...(parsed.weather || {}) },
      pwa: { ...DEFAULT_SITE_STATE.pwa, ...(parsed.pwa || {}) },
      pages: (() => {
        if (!Array.isArray(parsed.pages)) return DEFAULT_SITE_STATE.pages;
        const oldHistoria = parsed.pages.find((p) => p.id === 'page-historia' || p.slug === 'historia');
        const cleaned = parsed.pages
          .filter((p) => p.id !== 'page-historia' && p.slug !== 'historia')
          .map((p) => {
            const cleanImage =
              typeof p.imageUrl === 'string' && p.imageUrl.startsWith('/src/assets/images/')
                ? ''
                : p.imageUrl;
            const isOldProgText =
              p.slug === 'programacao' &&
              typeof p.content === 'string' &&
              p.content.includes('Despertar em Sarthe');
            const isOldTeamText =
              p.slug === 'equipa' &&
              typeof p.content === 'string' &&
              p.content.includes('Direção & Programação — Carlos Mendes');
            let nextContent = isOldProgText || isOldTeamText ? '' : p.content;
            if (
              p.slug === 'a-radio' &&
              oldHistoria?.content &&
              typeof nextContent === 'string' &&
              !nextContent.includes(oldHistoria.content.slice(0, 30))
            ) {
              nextContent = `${nextContent.trim()}\n\nHistória\n${oldHistoria.content.trim()}`;
            }
            return {
              ...p,
              imageUrl: cleanImage,
              content: nextContent,
            };
          });
        if (!cleaned.some((p) => p.slug === 'fotos')) {
          const defFotos = DEFAULT_SITE_STATE.pages.find((p) => p.slug === 'fotos');
          if (defFotos) cleaned.push(defFotos);
        }
        if (!cleaned.some((p) => p.slug === 'videos')) {
          const defVideos = DEFAULT_SITE_STATE.pages.find((p) => p.slug === 'videos');
          if (defVideos) cleaned.push(defVideos);
        }
        return cleaned;
      })(),
      menus: (() => {
        if (!Array.isArray(parsed.menus)) return DEFAULT_SITE_STATE.menus;
        const list = parsed.menus.filter(
          (m) => m.id !== 'menu-2-sub' && m.pageId !== 'page-historia'
        );
        const pagesList = Array.isArray(parsed.pages) ? parsed.pages : DEFAULT_SITE_STATE.pages;
        const hasFotos = list.some(
          (m) => m.pageId === 'page-fotos' || m.label.trim().toUpperCase() === 'FOTOS'
        );
        const hasVideos = list.some(
          (m) =>
            m.pageId === 'page-videos' ||
            m.label.trim().toUpperCase() === 'VÍDEOS' ||
            m.label.trim().toUpperCase() === 'VIDEOS'
        );
        const toInsert: typeof list = [];
        if (!hasFotos) {
          const fp = pagesList.find((p) => p.slug === 'fotos');
          toInsert.push({
            id: 'menu-fotos',
            parentId: null,
            label: 'FOTOS',
            pageId: fp?.id || 'page-fotos',
            customUrl: '',
            order: list.length,
          });
        }
        if (!hasVideos) {
          const vp = pagesList.find((p) => p.slug === 'videos');
          toInsert.push({
            id: 'menu-videos',
            parentId: null,
            label: 'VÍDEOS',
            pageId: vp?.id || 'page-videos',
            customUrl: '',
            order: list.length + 1,
          });
        }
        if (!toInsert.length) return list;
        const contactIdx = list.findIndex(
          (m) => m.pageId === 'page-contactos' || m.label.trim().toUpperCase() === 'CONTACTE-NOS'
        );
        const merged =
          contactIdx >= 0
            ? [...list.slice(0, contactIdx), ...toInsert, ...list.slice(contactIdx)]
            : [...list, ...toInsert];
        return merged.map((m, i) => ({ ...m, order: i }));
      })(),
      homeBlocks: (() => {
        if (!Array.isArray(parsed.homeBlocks)) return DEFAULT_SITE_STATE.homeBlocks;
        const list = [...parsed.homeBlocks];
        if (!list.some((b) => b.type === 'videos')) {
          const defVideos = DEFAULT_SITE_STATE.homeBlocks.find((b) => b.type === 'videos');
          if (defVideos) {
            const heroIdx = list.findIndex((b) => b.type === 'hero_and_grid');
            const insertAt = heroIdx >= 0 ? heroIdx + 1 : 0;
            list.splice(insertAt, 0, defVideos);
            return list.map((b, i) => ({ ...b, order: i }));
          }
        }
        return list;
      })(),
      ads: Array.isArray(parsed.ads) ? parsed.ads : DEFAULT_SITE_STATE.ads,
      rssFeeds: Array.isArray(parsed.rssFeeds)
        ? parsed.rssFeeds
        : DEFAULT_SITE_STATE.rssFeeds,
      news: Array.isArray(parsed.news)
        ? parsed.news.filter((n) => n.feedId !== null)
        : [],
      songRequests: Array.isArray(parsed.songRequests)
        ? parsed.songRequests
        : DEFAULT_SITE_STATE.songRequests,
      team:
        Array.isArray(parsed.team) && parsed.team.length > 0
          ? parsed.team
          : DEFAULT_SITE_STATE.team,
      schedule:
        Array.isArray(parsed.schedule) && parsed.schedule.length > 0
          ? parsed.schedule
          : DEFAULT_SITE_STATE.schedule,
      photos: Array.isArray(parsed.photos) ? parsed.photos : [],
      videos: Array.isArray(parsed.videos) ? parsed.videos : [],
      contactMessages: Array.isArray(parsed.contactMessages) ? parsed.contactMessages : [],
    };
  } catch {
    return DEFAULT_SITE_STATE;
  }
}

export interface RssSyncSummary {
  inserted: number;
  skipped: number;
  errors: string[];
}

export function useCmsStore() {
  const [state, setState] = useState<SiteState>(loadInitialState);
  const [syncingRss, setSyncingRss] = useState(false);

  // Persist to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore quota overflow silently
    }
  }, [state]);

  // Keep dynamic PWA manifest, theme-color, and title synced live
  useEffect(() => {
    document.title = `${state.pwa.appName || state.radio.stationName} — Emissão em Direto`;
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', state.pwa.themeColor || '#0C1421');
    }
    const appleTitle = document.querySelector('meta[name="apple-mobile-web-app-title"]');
    if (appleTitle) {
      appleTitle.setAttribute('content', (state.pwa.shortName || 'RPS Rádio').slice(0, 12));
    }

    // Attach dynamic Blob manifest so changes in "Aplicação PWA" preview live
    const manifestJson = buildManifestJson(state.pwa);
    const blob = new Blob([manifestJson], { type: 'application/manifest+json' });
    const manifestUrl = URL.createObjectURL(blob);
    let link = document.querySelector<HTMLLinkElement>('link[rel="manifest"][data-dynamic="1"]');
    if (!link) {
      link = document.createElement('link');
      link.rel = 'manifest';
      link.dataset.dynamic = '1';
      document.head.appendChild(link);
    }
    link.href = manifestUrl;

    return () => {
      URL.revokeObjectURL(manifestUrl);
    };
  }, [state.pwa, state.radio.stationName]);

  const syncRssFeeds = useCallback(
    async (onlyFeedId?: string): Promise<RssSyncSummary> => {
      setSyncingRss(true);
      const summary: RssSyncSummary = { inserted: 0, skipped: 0, errors: [] };

      try {
        const targets = state.rssFeeds.filter(
          (f) => f.active && (onlyFeedId ? f.id === onlyFeedId : true)
        );
        if (!targets.length) return summary;

        const existingGuids = new Set(state.news.map((n) => normalizeKey(n.guid)));
        const existingUrls = new Set(
          state.news.map((n) => n.sourceUrl.trim().toLowerCase()).filter(Boolean)
        );
        const existingTitles = new Set(state.news.map((n) => normalizeKey(n.title)));

        const newlyImported: NewsArticle[] = [];
        const categoryUpdates = new Map<string, string>();
        const feedUpdates = new Map<
          string,
          { lastSyncAt: string; lastInserted: number; lastSkipped: number; lastError: string | null }
        >();

        const existingByKey = new Map<string, NewsArticle>();
        for (const n of state.news) {
          existingByKey.set(normalizeKey(n.guid), n);
          if (n.sourceUrl.trim()) existingByKey.set(`url:${n.sourceUrl.trim().toLowerCase()}`, n);
          existingByKey.set(`title:${normalizeKey(n.title)}`, n);
        }

        for (const feed of targets) {
          let inserted = 0;
          let skipped = 0;
          let lastError: string | null = null;
          try {
            const res = await fetch(`/api/rss?url=${encodeURIComponent(feed.url)}`);
            const json = await res.json();
            if (!res.ok || !Array.isArray(json.items)) {
              throw new Error(json?.error || 'Não foi possível ler este feed RSS.');
            }

            const requiresApproval = state.rssGlobalApproval || feed.manualApproval;
            for (const raw of json.items) {
              const title = String(raw.title || '').trim();
              if (!title) continue;
              const guid = String(raw.guid || raw.link || title).trim();
              const link = String(raw.link || '').trim();
              const normGuid = normalizeKey(guid);
              const normUrl = link.toLowerCase();
              const normTitle = normalizeKey(title);
              const detectedCategory = String(raw.category || '').trim();
              const itemCategory = detectedCategory || feed.category;

              if (
                existingGuids.has(normGuid) ||
                (normUrl && existingUrls.has(normUrl)) ||
                existingTitles.has(normTitle)
              ) {
                const existing =
                  existingByKey.get(normGuid) ||
                  (normUrl ? existingByKey.get(`url:${normUrl}`) : undefined) ||
                  existingByKey.get(`title:${normTitle}`);
                if (
                  existing &&
                  detectedCategory &&
                  existing.feedId === feed.id &&
                  existing.category === feed.category &&
                  existing.category !== detectedCategory
                ) {
                  categoryUpdates.set(existing.id, detectedCategory);
                }
                skipped += 1;
                summary.skipped += 1;
                continue;
              }

              existingGuids.add(normGuid);
              if (normUrl) existingUrls.add(normUrl);
              existingTitles.add(normTitle);

              const dateObj = raw.publishedAt ? new Date(String(raw.publishedAt)) : new Date();
              const formattedDate = Number.isNaN(dateObj.getTime())
                ? new Date().toISOString().slice(0, 16).replace('T', ' ')
                : `${dateObj.getFullYear()}-${String(dateObj.getMonth() + 1).padStart(
                    2,
                    '0'
                  )}-${String(dateObj.getDate()).padStart(2, '0')} ${String(
                    dateObj.getHours()
                  ).padStart(2, '0')}:${String(dateObj.getMinutes()).padStart(2, '0')}`;

              newlyImported.push({
                id: `rss-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
                feedId: feed.id,
                guid,
                title,
                summary: String(raw.summary || '').slice(0, 280),
                content: String(raw.content || raw.summary || title),
                category: itemCategory,
                imageUrl: String(raw.imageUrl || ''),
                sourceUrl: link,
                sourceName: 'Admin',
                status: requiresApproval ? 'pending' : 'published',
                isFeatured: false,
                publishedAt: formattedDate,
              });
              inserted += 1;
              summary.inserted += 1;
            }
          } catch (err) {
            lastError = err instanceof Error ? err.message : 'Erro ao sincronizar feed.';
            summary.errors.push(`${feed.name}: ${lastError}`);
          }

          feedUpdates.set(feed.id, {
            lastSyncAt: new Date().toLocaleTimeString('pt-PT', {
              hour: '2-digit',
              minute: '2-digit',
            }),
            lastInserted: inserted,
            lastSkipped: skipped,
            lastError,
          });
        }

        setState((prev) => {
          const mergedNews =
            newlyImported.length > 0 || categoryUpdates.size > 0
              ? [
                  ...newlyImported,
                  ...prev.news.map((n) =>
                    categoryUpdates.has(n.id) ? { ...n, category: categoryUpdates.get(n.id)! } : n
                  ),
                ]
              : prev.news;

          let nextNews = mergedNews;
          if (newlyImported.length > 0) {
            const latestRss = [...mergedNews]
              .filter((n) => n.status === 'published' && n.feedId !== null)
              .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt))[0];
            if (latestRss) {
              nextNews = mergedNews.map((n) => ({
                ...n,
                isFeatured: n.id === latestRss.id,
              }));
            }
          }

          return {
            ...prev,
            news: nextNews,
            rssFeeds: prev.rssFeeds.map((f) =>
              feedUpdates.has(f.id) ? { ...f, ...feedUpdates.get(f.id)! } : f
            ),
          };
        });
      } finally {
        setSyncingRss(false);
      }

      return summary;
    },
    [state.rssFeeds, state.news, state.rssGlobalApproval]
  );

  // One-time initial RSS sync if no RSS articles have been imported yet
  const initialSyncRanRef = useRef(false);
  useEffect(() => {
    if (initialSyncRanRef.current) return;
    const hasAutoFeed = state.rssFeeds.some((f) => f.active && f.autoImport);
    const hasRssNews = state.news.some((n) => n.feedId !== null);
    if (hasAutoFeed && !hasRssNews) {
      initialSyncRanRef.current = true;
      syncRssFeeds();
    }
  }, [state.rssFeeds, state.news, syncRssFeeds]);

  // Automatic RSS background polling for enabled autoImport feeds
  useEffect(() => {
    const autoFeeds = state.rssFeeds.filter((f) => f.active && f.autoImport);
    if (!autoFeeds.length) return;
    const minInterval = Math.max(5, Math.min(...autoFeeds.map((f) => f.intervalMinutes || 15)));
    const timer = window.setInterval(() => {
      syncRssFeeds();
    }, minInterval * 60_000);
    return () => window.clearInterval(timer);
  }, [state.rssFeeds, syncRssFeeds]);

  const resetToDefaults = useCallback(() => {
    setState(DEFAULT_SITE_STATE);
    localStorage.removeItem(STORAGE_KEY);
  }, []);

  return {
    state,
    setState,
    syncRssFeeds,
    syncingRss,
    resetToDefaults,
  };
}
