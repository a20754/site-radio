import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Image as ImageIcon,
  Mail,
  Menu,
  MessageCircle,
  Play,
  Radio,
  Settings,
  Square,
  Video as VideoIcon,
  Volume2,
  VolumeX,
  X,
  Zap,
  Send,
  Check,
  Smartphone,
} from 'lucide-react';
import { WEEKDAYS } from '../data/defaultState';
import type { CmsPage, ContactMessage, DayKey, NewsArticle, ScheduleShow, SiteState, SongRequest } from '../types/cms';
import { parseVideoEmbed } from '../utils/videoEmbed';
import { RpsLogo } from './RpsLogo';
import { WeatherWidget } from './WeatherWidget';
import { PWAInstallButton } from './PWAInstallButton';

const JS_DAY_TO_KEY: DayKey[] = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sab'];

function getCurrentDayKey(): DayKey {
  return JS_DAY_TO_KEY[new Date().getDay()] || 'seg';
}

function getCurrentHHMM(): string {
  const now = new Date();
  return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
}

function isShowOnAir(show: ScheduleShow, todayKey: DayKey, nowHHMM: string): boolean {
  if (show.day !== todayKey) return false;
  if (show.endTime >= show.startTime) {
    return nowHHMM >= show.startTime && nowHHMM <= show.endTime;
  }
  return nowHHMM >= show.startTime || nowHHMM <= show.endTime;
}

function memberInitials(name: string): string {
  const trimmed = name.trim();
  if (trimmed.toLowerCase() === 'auto dj') return 'AUTO DJ';
  return trimmed
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('');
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

function getSourceSiteName(sourceUrl?: string, fallback?: string): string {
  if (sourceUrl) {
    try {
      const host = new URL(sourceUrl).hostname.toLowerCase().replace(/^www\./, '');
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
      // Ignore invalid URL and use fallback
    }
  }
  return fallback && fallback !== 'Admin' ? fallback : '';
}

function isContentTruncated(text: string): boolean {
  const trimmed = text.trim();
  if (!trimmed) return true;
  if (trimmed.length < 450) return true;
  if (/(\.\.\.|…|\[…\]|\[\.\.\.\])\s*$/.test(trimmed)) return true;
  return false;
}

interface PublicPortalProps {
  state: SiteState;
  onOpenAdmin: () => void;
  onAdClick: (adId: string) => void;
  onSubmitSongRequest: (req: Omit<SongRequest, 'id' | 'createdAt' | 'handled'>) => void;
  onUpdateArticleContent?: (articleId: string, content: string) => void;
  onSubmitContactMessage?: (msg: Omit<ContactMessage, 'id' | 'createdAt' | 'read'>) => void;
}

export const PublicPortal: React.FC<PublicPortalProps> = ({
  state,
  onOpenAdmin,
  onAdClick,
  onSubmitSongRequest,
  onUpdateArticleContent,
  onSubmitContactMessage,
}) => {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const tickerTrackRef = useRef<HTMLDivElement | null>(null);
  const attemptedArticleFetchRef = useRef<Set<string>>(new Set());
  const [tickerDurationSec, setTickerDurationSec] = useState(160);
  const [isPlaying, setIsPlaying] = useState(false);
  const [volume, setVolume] = useState(0.8);
  const [muted, setMuted] = useState(false);
  const [audioNotice, setAudioNotice] = useState<string | null>(null);
  const [nowDate, setNowDate] = useState(() => new Date());
  const clock = nowDate.toLocaleTimeString('pt-PT', { hour: '2-digit', minute: '2-digit' });
  const todayKey: DayKey = JS_DAY_TO_KEY[nowDate.getDay()] || 'seg';
  const nowHHMM = `${String(nowDate.getHours()).padStart(2, '0')}:${String(
    nowDate.getMinutes()
  ).padStart(2, '0')}`;

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [openDropdownId, setOpenDropdownId] = useState<string | null>(null);
  const [activePageId, setActivePageId] = useState<string | null>(null);
  const [selectedArticle, setSelectedArticle] = useState<NewsArticle | null>(null);
  const [loadingFullArticle, setLoadingFullArticle] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<string>('Todas');
  const [scheduleDay, setScheduleDay] = useState<DayKey>(() => getCurrentDayKey());

  // Floating Messenger / Song Request modal
  const [requestOpen, setRequestOpen] = useState(false);
  const [listenerName, setListenerName] = useState('');
  const [songTitle, setSongTitle] = useState('');
  const [requestMsg, setRequestMsg] = useState('');
  const [requestSent, setRequestSent] = useState(false);

  // Photos lightbox & Contact form state
  const [lightboxPhotoIdx, setLightboxPhotoIdx] = useState<number | null>(null);
  const [contactName, setContactName] = useState('');
  const [contactEmailFrom, setContactEmailFrom] = useState('');
  const [contactSubject, setContactSubject] = useState('');
  const [contactBody, setContactBody] = useState('');
  const [contactSending, setContactSending] = useState(false);
  const [contactError, setContactError] = useState<string | null>(null);
  const [contactSuccess, setContactSuccess] = useState<string | null>(null);

  // Live clock ticking every 15s (keeps clock, NO AR card, footer & Programação in sync)
  useEffect(() => {
    const id = window.setInterval(() => {
      setNowDate(new Date());
    }, 15_000);
    return () => window.clearInterval(id);
  }, []);

  // Unified live on-air show derived from the weekly schedule (fallback to radio defaults)
  const liveNowShow = useMemo(
    () => state.schedule.find((sh) => isShowOnAir(sh, todayKey, nowHHMM)) || null,
    [state.schedule, todayKey, nowHHMM]
  );

  const onAir = useMemo(() => {
    const title = liveNowShow ? liveNowShow.title : state.radio.showTitle;
    const host = liveNowShow ? liveNowShow.host : state.radio.showHost;
    const hours = liveNowShow
      ? `${liveNowShow.startTime} - ${liveNowShow.endTime}`
      : state.radio.showHours;
    const matchedMember = state.team.find(
      (m) => m.name.trim().toLowerCase() === host.trim().toLowerCase()
    );
    const initials = liveNowShow ? memberInitials(host) : state.radio.hostInitials;
    return {
      title,
      host,
      hours,
      initials,
      photoUrl: matchedMember?.photoUrl || '',
    };
  }, [liveNowShow, state.radio.showTitle, state.radio.showHost, state.radio.showHours, state.radio.hostInitials, state.team]);

  // Fetch full article text when opening a truncated RSS snippet
  useEffect(() => {
    if (!selectedArticle || !selectedArticle.sourceUrl) {
      setLoadingFullArticle(false);
      return;
    }
    const currentText = selectedArticle.content || selectedArticle.summary || '';
    if (!isContentTruncated(currentText)) {
      setLoadingFullArticle(false);
      return;
    }
    if (attemptedArticleFetchRef.current.has(selectedArticle.id)) {
      return;
    }
    attemptedArticleFetchRef.current.add(selectedArticle.id);

    const controller = new AbortController();
    const articleId = selectedArticle.id;
    setLoadingFullArticle(true);

    fetch(`/api/article?url=${encodeURIComponent(selectedArticle.sourceUrl)}`, {
      signal: controller.signal,
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        const fetched = typeof data?.content === 'string' ? data.content.trim() : '';
        if (fetched && fetched.length > currentText.trim().length) {
          setSelectedArticle((prev) =>
            prev && prev.id === articleId ? { ...prev, content: fetched } : prev
          );
          onUpdateArticleContent?.(articleId, fetched);
        }
      })
      .catch(() => {
        // Keep existing article text silently if source blocks remote reading
      })
      .finally(() => {
        setLoadingFullArticle(false);
      });

    return () => controller.abort();
  }, [selectedArticle, onUpdateArticleContent]);

  // Sync audio volume
  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.volume = muted ? 0 : volume;
    }
  }, [volume, muted]);

  // Reload audio element when streaming URL changes
  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.load();
      setIsPlaying(false);
    }
  }, [state.radio.streamUrl]);

  const togglePlay = async () => {
    setAudioNotice(null);
    const el = audioRef.current;
    if (!el || !state.radio.streamUrl) {
      setIsPlaying((p) => !p);
      setAudioNotice('Emissão configurável em Administração → Blocos da Página Inicial.');
      return;
    }
    if (isPlaying) {
      el.pause();
      setIsPlaying(false);
      return;
    }
    try {
      await el.play();
      setIsPlaying(true);
    } catch {
      setIsPlaying(false);
      setAudioNotice('Não foi possível reproduzir o stream neste navegador.');
    }
  };

  // Published news strictly from RSS feeds, ordered newest to oldest
  const publishedNews = useMemo(
    () =>
      state.news
        .filter((n) => n.status === 'published' && n.feedId !== null)
        .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt)),
    [state.news]
  );

  const featuredNews = publishedNews[0] || null;
  const gridFourNews = useMemo(
    () => publishedNews.slice(1, 5),
    [publishedNews]
  );
  const categories = useMemo(() => {
    const set = new Set<string>(['Todas']);
    publishedNews.forEach((n) => set.add(n.category));
    return Array.from(set);
  }, [publishedNews]);

  const filteredNews = useMemo(() => {
    if (selectedCategory === 'Todas') return publishedNews;
    return publishedNews.filter((n) => n.category === selectedCategory);
  }, [publishedNews, selectedCategory]);

  // Menu hierarchy
  const topMenuItems = useMemo(
    () =>
      state.menus
        .filter((m) => m.parentId === null)
        .sort((a, b) => a.order - b.order),
    [state.menus]
  );

  const subMenuMap = useMemo(() => {
    const map = new Map<string, typeof state.menus>();
    state.menus.forEach((m) => {
      if (m.parentId) {
        const list = map.get(m.parentId) || [];
        list.push(m);
        list.sort((a, b) => a.order - b.order);
        map.set(m.parentId, list);
      }
    });
    return map;
  }, [state.menus]);

  const activePage: CmsPage | null = useMemo(() => {
    if (!activePageId) return null;
    return state.pages.find((p) => p.id === activePageId) || null;
  }, [activePageId, state.pages]);

  const subPagesOfActive = useMemo(() => {
    if (!activePage) return [];
    return state.pages
      .filter((p) => p.parentId === activePage.id && p.status === 'published')
      .sort((a, b) => a.order - b.order);
  }, [activePage, state.pages]);

  const openArticle = (article: NewsArticle) => {
    setSelectedArticle(article);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleMenuNavigate = (item: SiteState['menus'][number]) => {
    setOpenDropdownId(null);
    setMobileMenuOpen(false);
    setSelectedArticle(null);
    if (item.pageId) {
      const target = state.pages.find((p) => p.id === item.pageId);
      if (target?.slug === 'home') {
        setActivePageId(null);
        return;
      }
      if (target) {
        setActivePageId(target.id);
        return;
      }
    }
    if (item.customUrl) {
      try {
        const parsed = new URL(item.customUrl);
        if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
          window.open(parsed.toString(), '_blank', 'noopener,noreferrer');
        }
      } catch {
        setActivePageId(null);
      }
    }
  };

  const sidebarAds = state.ads.filter((a) => a.active && a.slot === 'sidebar');
  const [partnerSlideIndex, setPartnerSlideIndex] = useState(0);
  const [carouselPaused, setCarouselPaused] = useState(false);

  const activePartnerSlide = sidebarAds.length > 0 ? partnerSlideIndex % sidebarAds.length : 0;

  useEffect(() => {
    if (sidebarAds.length <= 1 || carouselPaused) return;
    const timer = window.setInterval(() => {
      setPartnerSlideIndex((prev) => (prev + 1) % sidebarAds.length);
    }, 4500);
    return () => window.clearInterval(timer);
  }, [sidebarAds.length, carouselPaused]);

  const inlineAd = state.ads.find((a) => a.active && a.slot === 'inline');
  const enabledBlocks = [...state.homeBlocks]
    .filter((b) => b.enabled)
    .sort((a, b) => a.order - b.order);

  const handleRequestSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!listenerName.trim() || !songTitle.trim()) return;
    onSubmitSongRequest({
      listenerName: listenerName.trim(),
      songTitle: songTitle.trim(),
      message: requestMsg.trim(),
    });
    setRequestSent(true);
    setListenerName('');
    setSongTitle('');
    setRequestMsg('');
    window.setTimeout(() => setRequestSent(false), 3500);
  };

  const sortedPhotos = useMemo(
    () => [...state.photos].sort((a, b) => a.order - b.order),
    [state.photos]
  );

  const activeVideos = useMemo(
    () =>
      [...state.videos]
        .filter((v) => v.enabled && Boolean(parseVideoEmbed(v.url)))
        .sort((a, b) => a.order - b.order),
    [state.videos]
  );

  const destinationEmail = state.radio.contactEmail?.trim() || 'estudio@radioportugalsarthe.fr';

  const handleContactSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setContactError(null);
    setContactSuccess(null);
    setContactSending(true);
    try {
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: contactName.trim(),
          email: contactEmailFrom.trim(),
          subject: contactSubject.trim(),
          message: contactBody.trim(),
          recipientEmail: destinationEmail,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(json?.error || 'Não foi possível enviar a mensagem.');
      }
      onSubmitContactMessage?.({
        name: contactName.trim(),
        email: contactEmailFrom.trim(),
        subject: contactSubject.trim() || 'Contacto pelo site',
        message: contactBody.trim(),
        recipientEmail: destinationEmail,
      });
      setContactSuccess(`Mensagem enviada para ${destinationEmail} com sucesso!`);
      setContactName('');
      setContactEmailFrom('');
      setContactSubject('');
      setContactBody('');
    } catch (err) {
      setContactError(err instanceof Error ? err.message : 'Erro ao enviar mensagem.');
    } finally {
      setContactSending(false);
    }
  };

  const volumePercent = Math.round((muted ? 0 : volume) * 100);
  const activeSocials = useMemo(() => {
    const links = state.radio.socialLinks;
    if (!links) return [];
    const items: Array<{ key: string; label: string; url: string; color: string }> = [
      { key: 'facebook', label: 'Facebook', url: links.facebook, color: '#1877F2' },
      { key: 'instagram', label: 'Instagram', url: links.instagram, color: '#E1306C' },
      { key: 'youtube', label: 'YouTube', url: links.youtube, color: '#FF0000' },
      { key: 'tiktok', label: 'TikTok', url: links.tiktok, color: '#0F172A' },
      { key: 'twitter', label: 'X / Twitter', url: links.twitter, color: '#111827' },
      { key: 'whatsapp', label: 'WhatsApp', url: links.whatsapp, color: '#16A34A' },
    ];
    return items.filter((item) => {
      try {
        const u = new URL(item.url);
        return u.protocol === 'https:' || u.protocol === 'http:';
      } catch {
        return false;
      }
    });
  }, [state.radio.socialLinks]);

  const tickerItems = useMemo(() => publishedNews.slice(0, 8), [publishedNews]);
  const tickerPxPerSec = Math.max(12, Math.min(80, state.radio.tickerPxPerSec || 22));

  useEffect(() => {
    const updateDuration = () => {
      const el = tickerTrackRef.current;
      const estimatedHalfWidth =
        tickerItems.reduce((acc, item) => acc + item.title.length * 7.8 + 64, 0) || 1600;
      const halfWidth = el && el.scrollWidth > 0 ? el.scrollWidth / 2 : estimatedHalfWidth;
      setTickerDurationSec(Math.max(40, Math.round(halfWidth / tickerPxPerSec)));
    };
    updateDuration();
    window.addEventListener('resize', updateDuration);
    return () => window.removeEventListener('resize', updateDuration);
  }, [tickerItems, tickerPxPerSec]);

  return (
    <div className="min-h-screen bg-[#F3F6FA] text-slate-900">
      {/* Hidden audio element for live stream */}
      {state.radio.streamUrl && (
        <audio ref={audioRef} src={state.radio.streamUrl} preload="none" />
      )}

      {/* 1. TOP FIXED DARK NAVY AUDIO BAR (exact match to screenshot) */}
      <header className="sticky top-0 z-40 h-14 w-full bg-[#0C1421] text-white shadow-md">
        <div className="mx-auto flex h-full max-w-[1380px] items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-3.5">
            <button
              type="button"
              onClick={togglePlay}
              aria-label={isPlaying ? 'Parar emissão' : 'Ouvir em direto'}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white text-[#0C1421] shadow-sm transition hover:scale-105 active:scale-95"
            >
              {isPlaying ? (
                <Square className="h-3.5 w-3.5 fill-[#0C1421]" />
              ) : (
                <Play className="h-4 w-4 translate-x-[1px] fill-[#0C1421]" />
              )}
            </button>
            <span className="truncate text-[15px] font-bold tracking-tight whitespace-nowrap sm:text-[16px]">
              {state.radio.stationName}
            </span>
            {audioNotice && (
              <span className="hidden text-xs text-slate-300 lg:inline">{audioNotice}</span>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-3 sm:gap-4">
            <button
              type="button"
              onClick={() => setMuted((m) => !m)}
              aria-label={muted ? 'Ativar som' : 'Silenciar'}
              className="rounded p-1 text-slate-200 transition hover:text-white"
            >
              {muted || volume === 0 ? (
                <VolumeX className="h-4 w-4" />
              ) : (
                <Volume2 className="h-4 w-4" />
              )}
            </button>
            <input
              type="range"
              min={0}
              max={1}
              step={0.02}
              value={muted ? 0 : volume}
              onChange={(e) => {
                setMuted(false);
                setVolume(Number(e.target.value));
              }}
              aria-label="Volume da rádio"
              className="rps-volume hidden w-24 cursor-pointer sm:block md:w-28"
              style={{
                background: `linear-gradient(to right, #DC2626 0%, #DC2626 ${volumePercent}%, #334155 ${volumePercent}%, #334155 100%)`,
              }}
            />
            <span className="text-[13px] font-semibold tracking-wide text-slate-200 tabular-nums">
              {clock}
            </span>
          </div>
        </div>
      </header>

      {/* 2. WHITE BRAND & ON-AIR HEADER STRIP */}
      <section className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-[1280px] flex-wrap items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <button
            type="button"
            onClick={() => {
              setSelectedArticle(null);
              setActivePageId(null);
            }}
            className="text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C81E1E]"
            title="Ir para a página inicial"
          >
            <RpsLogo
              stationName={state.radio.stationName}
              customLogoUrl={
                state.radio.logoUrl?.trim()
                  ? state.radio.logoUrl
                  : state.pwa.logoDataUrl.startsWith('data:image/')
                    ? state.pwa.logoDataUrl
                    : undefined
              }
            />
          </button>

          {/* Right "NO AR" Card (synced live with Programação) */}
          <div className="flex items-center gap-3.5 rounded-xl border border-slate-200 bg-white px-4 py-2.5 shadow-[0_1px_3px_rgba(15,23,42,0.04)] min-w-[260px] sm:min-w-[300px]">
            {onAir.photoUrl ? (
              <img
                src={onAir.photoUrl}
                alt={onAir.host}
                referrerPolicy="no-referrer"
                className="h-12 w-12 shrink-0 rounded-full border-2 border-[#DC2626] object-cover"
              />
            ) : (
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border-2 border-[#DC2626] bg-[#1E293B] text-center text-[9px] font-bold leading-tight tracking-wider text-white">
                {onAir.initials}
              </div>
            )}
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-[11px] text-slate-500">
                <span className="inline-flex items-center gap-1 rounded-full bg-[#E11D48] px-2 py-0.5 text-[10px] font-extrabold tracking-wide text-white uppercase">
                  <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-white" />
                  NO AR
                </span>
                <span className="tabular-nums font-medium">{onAir.hours}</span>
              </div>
              <p className="mt-0.5 truncate text-[15px] font-bold text-slate-900">
                {onAir.title}
              </p>
              <p className="truncate text-xs text-slate-500">
                Locutor: <strong className="font-semibold text-slate-800">{onAir.host}</strong>
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 3. MAIN CONTAINER WITH NAVY NAV + CRIMSON TICKER + 2-COLUMN GRID */}
      <main className="mx-auto max-w-[1280px] px-4 pb-24 pt-5 sm:px-6">
        {/* Combined Nav + Breaking News Bar */}
        <div className="rounded-lg bg-[#0C1421] shadow-[0_6px_18px_rgba(12,20,33,0.12)]">
          <nav
            className="flex items-center justify-between gap-4 px-4 sm:px-5"
            aria-label="Navegação principal"
          >
            {/* Desktop links */}
            <div className="hidden md:flex flex-wrap items-center gap-1 lg:gap-5">
              {topMenuItems.map((item) => {
                const subs = subMenuMap.get(item.id) || [];
                const isActive =
                  (item.pageId && activePageId === item.pageId) ||
                  (!activePageId &&
                    state.pages.find((p) => p.id === item.pageId)?.slug === 'home');

                return (
                  <div
                    key={item.id}
                    className="relative"
                    onMouseEnter={() => subs.length > 0 && setOpenDropdownId(item.id)}
                    onMouseLeave={() => setOpenDropdownId(null)}
                  >
                    <button
                      type="button"
                      onClick={() => handleMenuNavigate(item)}
                      className={`inline-flex items-center gap-1 px-1 py-3.5 text-[12px] font-bold tracking-[0.04em] uppercase transition whitespace-nowrap shrink-0 ${
                        isActive ? 'text-white' : 'text-slate-200 hover:text-white'
                      }`}
                    >
                      <span>{item.label}</span>
                      {subs.length > 0 && <ChevronDown className="h-3.5 w-3.5 opacity-80" />}
                    </button>

                    {subs.length > 0 && openDropdownId === item.id && (
                      <div className="absolute left-0 top-full z-30 min-w-[210px] rounded-b-lg border border-slate-700/80 bg-[#162135] p-1.5 shadow-xl">
                        {subs.map((sub) => (
                          <button
                            key={sub.id}
                            type="button"
                            onClick={() => handleMenuNavigate(sub)}
                            className="block w-full rounded-md px-3 py-2 text-left text-xs font-semibold text-slate-100 transition hover:bg-white/10"
                          >
                            {sub.label}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Mobile menu toggle */}
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="inline-flex items-center gap-2 py-3 text-xs font-bold tracking-wide text-white uppercase md:hidden"
              aria-label="Abrir menu"
            >
              {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
              <span>Menu</span>
            </button>

            {/* Clean Admin trigger on right */}
            <button
              type="button"
              onClick={onOpenAdmin}
              className="inline-flex items-center gap-1.5 rounded-md bg-white/10 px-3 py-1.5 text-[11px] font-bold tracking-wide text-slate-100 uppercase transition hover:bg-white/20 whitespace-nowrap shrink-0"
            >
              <Settings className="h-3.5 w-3.5" />
              <span>Administração</span>
            </button>
          </nav>

          {/* Mobile dropdown nav */}
          {mobileMenuOpen && (
            <div className="border-t border-slate-800 bg-[#111B2E] px-4 py-2 md:hidden">
              {topMenuItems.map((item) => {
                const subs = subMenuMap.get(item.id) || [];
                return (
                  <div key={item.id} className="border-b border-slate-800/60 last:border-0">
                    <button
                      type="button"
                      onClick={() => handleMenuNavigate(item)}
                      className="block w-full py-2.5 text-left text-xs font-bold tracking-wider text-white uppercase"
                    >
                      {item.label}
                    </button>
                    {subs.length > 0 && (
                      <div className="space-y-1 pb-2 pl-4">
                        {subs.map((sub) => (
                          <button
                            key={sub.id}
                            type="button"
                            onClick={() => handleMenuNavigate(sub)}
                            className="block w-full py-1 text-left text-xs text-slate-300 hover:text-white"
                          >
                            {sub.label}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* Crimson "ÚLTIMAS NOTÍCIAS" ticker bar */}
          <div className="flex items-stretch overflow-hidden rounded-b-lg bg-[#162135] text-white">
            <div className="inline-flex shrink-0 items-center gap-1.5 bg-[#B91C1C] px-3.5 py-2 text-[11px] font-extrabold tracking-wide uppercase sm:px-4 sm:text-[12px]">
              <Zap className="h-3.5 w-3.5 fill-white" />
              <span>{state.radio.tickerLabel || 'ÚLTIMAS NOTÍCIAS'}</span>
            </div>
            <div className="relative flex-1 overflow-hidden py-2">
              <div
                ref={tickerTrackRef}
                className="rps-ticker-track items-center gap-12 px-4 text-[13px] font-medium text-slate-100"
                style={{ animationDuration: `${tickerDurationSec}s` }}
              >
                {[...tickerItems, ...tickerItems].map((article, idx) => (
                  <button
                    key={`${article.id}-${idx}`}
                    type="button"
                    onClick={() => openArticle(article)}
                    className="inline-flex shrink-0 items-center gap-2 transition hover:text-amber-300 whitespace-nowrap"
                  >
                    <span className="text-slate-400">•</span>
                    <span>{article.title}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* 4. TWO-COLUMN PORTAL CONTENT GRID */}
        <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* LEFT MAIN COLUMN */}
          <div className="space-y-5 lg:col-span-8">
            {selectedArticle ? (
              <article className="overflow-hidden rounded-2xl border border-slate-200 bg-white p-6 shadow-[0_2px_10px_rgba(15,23,42,0.04)] sm:p-8">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-slate-500">
                  <span className="inline-flex items-center gap-2">
                    <span className="rounded bg-[#C81E1E] px-2 py-0.5 text-[10px] font-extrabold text-white uppercase">
                      {selectedArticle.category}
                    </span>
                    <span>
                      Publicado por <strong className="text-slate-800">{selectedArticle.sourceName}</strong>
                    </span>
                  </span>
                  <span className="tabular-nums">{selectedArticle.publishedAt}</span>
                </div>

                <h1 className="text-2xl font-extrabold leading-tight text-slate-900 sm:text-3xl">
                  {selectedArticle.title}
                </h1>

                {selectedArticle.summary &&
                  selectedArticle.summary !== selectedArticle.content && (
                    <p className="mt-3 text-base font-medium leading-relaxed text-slate-600">
                      {selectedArticle.summary}
                    </p>
                  )}

                {selectedArticle.imageUrl && (
                  <img
                    src={selectedArticle.imageUrl}
                    alt={selectedArticle.title}
                    referrerPolicy="no-referrer"
                    className="my-5 max-h-[420px] w-full rounded-xl object-cover"
                  />
                )}

                {loadingFullArticle && (
                  <p className="mt-4 text-xs font-semibold text-slate-400">
                    A carregar notícia completa...
                  </p>
                )}

                <div className="mt-4 space-y-4 text-[15px] leading-relaxed text-slate-700 whitespace-pre-line">
                  {selectedArticle.content || selectedArticle.summary}
                </div>

                {getSourceSiteName(selectedArticle.sourceUrl, selectedArticle.sourceName) && (
                  <div className="mt-6 border-t border-slate-100 pt-4">
                    <p className="text-xs font-semibold text-slate-500">
                      Fonte:{' '}
                      <span className="font-bold text-slate-800">
                        {getSourceSiteName(selectedArticle.sourceUrl, selectedArticle.sourceName)}
                      </span>
                    </p>
                  </div>
                )}

                {/* Outras Notícias */}
                {publishedNews.filter((n) => n.id !== selectedArticle.id).length > 0 && (
                  <div className="mt-8 border-t border-slate-200 pt-6">
                    <h2 className="text-sm font-extrabold tracking-wide text-slate-900 uppercase">
                      Outras Notícias
                    </h2>
                    <div className="mt-3 divide-y divide-slate-100">
                      {publishedNews
                        .filter((n) => n.id !== selectedArticle.id)
                        .slice(0, 5)
                        .map((item) => (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => openArticle(item)}
                            className="flex w-full items-center justify-between gap-4 py-3 text-left transition hover:bg-slate-50"
                          >
                            <div className="min-w-0 flex-1">
                              <p className="text-[11px] font-semibold text-slate-500">
                                <span className="text-[#C81E1E]">{item.category}</span> · {item.publishedAt}
                              </p>
                              <p className="mt-0.5 truncate text-sm font-bold text-slate-900">
                                {item.title}
                              </p>
                            </div>
                            <ArrowRight className="h-4 w-4 shrink-0 text-slate-400" />
                          </button>
                        ))}
                    </div>
                  </div>
                )}
              </article>
            ) : activePage ? (
              <article className="overflow-hidden rounded-2xl border border-slate-200 bg-white p-6 shadow-[0_2px_10px_rgba(15,23,42,0.04)] sm:p-8">
                {activePage.imageUrl && (
                  <img
                    src={activePage.imageUrl}
                    alt={activePage.title}
                    referrerPolicy="no-referrer"
                    className="mb-5 max-h-[340px] w-full rounded-xl object-cover"
                  />
                )}

                <h1 className="text-2xl font-extrabold text-slate-900 sm:text-3xl">
                  {activePage.title}
                </h1>

                {activePage.excerpt && (
                  <p className="mt-2 mb-5 text-base font-medium leading-relaxed text-slate-600">
                    {activePage.excerpt}
                  </p>
                )}

                {activePage.content &&
                  activePage.slug !== 'programacao' &&
                  activePage.slug !== 'equipa' && (
                    <div className="space-y-3 text-[15px] leading-relaxed text-slate-700 whitespace-pre-line">
                      {activePage.content}
                    </div>
                  )}

                  {/* Child Subpages */}
                  {subPagesOfActive.length > 0 && (
                    <div className="mt-8 border-t border-slate-200 pt-6">
                      <h2 className="text-sm font-bold tracking-wide text-slate-500 uppercase">
                        Subpáginas
                      </h2>
                      <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                        {subPagesOfActive.map((sub) => (
                          <button
                            key={sub.id}
                            type="button"
                            onClick={() => setActivePageId(sub.id)}
                            className="rounded-xl border border-slate-200 p-4 text-left transition hover:border-[#C81E1E] hover:bg-slate-50"
                          >
                            <p className="font-bold text-slate-900">{sub.title}</p>
                            {sub.excerpt && (
                              <p className="mt-1 line-clamp-2 text-xs text-slate-500">
                                {sub.excerpt}
                              </p>
                            )}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Dedicated Equipa grid (foto, cargo, nome, programa e bio) */}
                  {activePage.slug === 'equipa' && (
                    <div className="mt-8 border-t border-slate-200 pt-6">
                      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        {[...state.team]
                          .sort((a, b) => a.order - b.order)
                          .map((member) => (
                            <div
                              key={member.id}
                              className="flex flex-col items-center rounded-2xl border border-slate-200 bg-slate-50/60 p-5 text-center transition hover:border-[#C81E1E]/40 hover:bg-white sm:flex-row sm:items-start sm:text-left sm:gap-4"
                            >
                              {member.photoUrl ? (
                                <img
                                  src={member.photoUrl}
                                  alt={member.name}
                                  referrerPolicy="no-referrer"
                                  className="h-24 w-24 shrink-0 rounded-2xl object-cover shadow-sm ring-2 ring-white"
                                />
                              ) : (
                                <div className="flex h-24 w-24 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#0C1421] to-[#1E293B] text-2xl font-extrabold text-white shadow-sm ring-2 ring-[#C81E1E]/80">
                                  {memberInitials(member.name)}
                                </div>
                              )}
                              <div className="mt-3 min-w-0 flex-1 sm:mt-0">
                                <span className="inline-block rounded bg-[#FEF2F2] px-2 py-0.5 text-[10px] font-extrabold tracking-wide text-[#C81E1E] uppercase">
                                  {member.role}
                                </span>
                                <h3 className="mt-1.5 text-lg font-extrabold leading-tight text-slate-900">
                                  {member.name}
                                </h3>
                                {member.showLabel && (
                                  <p className="mt-1 inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600">
                                    <Radio className="h-3.5 w-3.5 text-[#C81E1E]" />
                                    <span>{member.showLabel}</span>
                                  </p>
                                )}
                                {member.bio && (
                                  <p className="mt-2 text-xs leading-relaxed text-slate-600">
                                    {member.bio}
                                  </p>
                                )}
                              </div>
                            </div>
                          ))}
                      </div>
                    </div>
                  )}

                  {/* Dedicated Programação weekly grid with live NO AR highlight */}
                  {activePage.slug === 'programacao' && (() => {
                    const dayShows = state.schedule
                      .filter((sh) => sh.day === scheduleDay)
                      .sort((a, b) => a.startTime.localeCompare(b.startTime));

                    return (
                      <div className="mt-8 space-y-5 border-t border-slate-200 pt-6">
                        {/* Live NOW banner */}
                        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-[#0C1421] p-5 text-white shadow-sm">
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 text-xs text-slate-300">
                              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#DC2626] px-2.5 py-0.5 text-[10px] font-extrabold tracking-wide text-white uppercase">
                                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-white" />
                                NO AR AGORA
                              </span>
                              <span className="tabular-nums">
                                {WEEKDAYS.find((d) => d.key === todayKey)?.label} · {nowHHMM}
                              </span>
                            </div>
                            <h3 className="mt-2 text-xl font-extrabold leading-tight">
                              {onAir.title}
                            </h3>
                            <p className="mt-0.5 text-sm text-slate-300">
                              {onAir.hours} · Locutor:{' '}
                              <strong className="text-white">{onAir.host}</strong>
                            </p>
                          </div>
                        </div>

                        {/* Day-of-week tabs */}
                        <div className="flex flex-wrap gap-2">
                          {WEEKDAYS.map((day) => {
                            const isToday = day.key === todayKey;
                            const isSelected = day.key === scheduleDay;
                            return (
                              <button
                                key={day.key}
                                type="button"
                                onClick={() => setScheduleDay(day.key)}
                                className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                                  isSelected
                                    ? 'bg-[#C81E1E] text-white shadow-sm'
                                    : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                                }`}
                              >
                                <span className="hidden sm:inline">{day.label.split('-')[0]}</span>
                                <span className="sm:hidden">{day.short}</span>
                                {isToday && (
                                  <span
                                    className={`h-1.5 w-1.5 rounded-full ${
                                      isSelected ? 'bg-white' : 'bg-[#C81E1E]'
                                    }`}
                                    title="Hoje"
                                  />
                                )}
                              </button>
                            );
                          })}
                        </div>

                        {/* Schedule rows */}
                        <div className="space-y-2.5">
                          {dayShows.length === 0 ? (
                            <div className="rounded-xl border border-slate-200 bg-slate-50 p-6 text-center text-sm text-slate-500">
                              Ainda não existem programas definidos para este dia.
                            </div>
                          ) : (
                            dayShows.map((sh) => {
                              const live = isShowOnAir(sh, todayKey, nowHHMM);
                              return (
                                <div
                                  key={sh.id}
                                  className={`flex flex-col gap-2 rounded-xl border p-4 transition sm:flex-row sm:items-center sm:justify-between ${
                                    live
                                      ? 'border-[#C81E1E] bg-[#FEF2F2]/70 shadow-sm ring-1 ring-[#C81E1E]/20'
                                      : 'border-slate-200 bg-white hover:border-slate-300'
                                  }`}
                                >
                                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-5">
                                    <div className="w-32 shrink-0">
                                      <span
                                        className={`inline-block rounded-lg px-2.5 py-1 text-xs font-extrabold tabular-nums ${
                                          live
                                            ? 'bg-[#C81E1E] text-white'
                                            : 'bg-slate-100 text-slate-800'
                                        }`}
                                      >
                                        {sh.startTime} - {sh.endTime}
                                      </span>
                                    </div>
                                    <div>
                                      <div className="flex flex-wrap items-center gap-2">
                                        <h4 className="text-[15px] font-extrabold text-slate-900">
                                          {sh.title}
                                        </h4>
                                        {live && (
                                          <span className="inline-flex items-center gap-1 rounded-full bg-[#DC2626] px-2 py-0.5 text-[10px] font-extrabold text-white uppercase">
                                            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-white" />
                                            NO AR
                                          </span>
                                        )}
                                      </div>
                                      {sh.description && (
                                        <p className="mt-0.5 text-xs text-slate-600">{sh.description}</p>
                                      )}
                                    </div>
                                  </div>
                                  <div className="shrink-0 text-xs font-semibold text-slate-500">
                                    Locutor: <strong className="text-slate-900">{sh.host}</strong>
                                  </div>
                                </div>
                              );
                            })
                          )}
                        </div>
                      </div>
                    );
                  })()}

                  {/* If viewing Notícias page, also show filterable full archive */}
                  {activePage.slug === 'noticias' && (
                    <div className="mt-8 border-t border-slate-200 pt-6">
                      <div className="mb-4 flex flex-wrap gap-2">
                        {categories.map((cat) => (
                          <button
                            key={cat}
                            type="button"
                            onClick={() => setSelectedCategory(cat)}
                            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                              selectedCategory === cat
                                ? 'bg-[#0C1421] text-white'
                                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                            }`}
                          >
                            {cat}
                          </button>
                        ))}
                      </div>
                      <div className="divide-y divide-slate-100">
                        {filteredNews.map((item) => (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => openArticle(item)}
                            className="flex w-full items-start gap-4 py-4 text-left transition hover:bg-slate-50"
                          >
                            {item.imageUrl ? (
                              <img
                                src={item.imageUrl}
                                alt={item.title}
                                referrerPolicy="no-referrer"
                                className="h-20 w-28 shrink-0 rounded-lg object-cover"
                              />
                            ) : (
                              <div className="flex h-20 w-28 shrink-0 items-center justify-center rounded-lg bg-slate-200 text-slate-400">
                                <Radio className="h-6 w-6" />
                              </div>
                            )}
                            <div className="min-w-0 flex-1">
                              <p className="text-xs font-semibold text-[#C81E1E]">
                                {item.category} · {item.publishedAt}
                              </p>
                              <h3 className="mt-0.5 line-clamp-2 text-[15px] font-bold text-slate-900">
                                {item.title}
                              </h3>
                              <p className="mt-1 line-clamp-2 text-xs text-slate-500">
                                {item.summary}
                              </p>
                            </div>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Dedicated Fotos gallery page */}
                  {activePage.slug === 'fotos' && (
                    <div className="mt-8 border-t border-slate-200 pt-6">
                      {sortedPhotos.length === 0 ? (
                        <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-10 text-center text-sm text-slate-500">
                          <ImageIcon className="mx-auto mb-2 h-8 w-8 text-slate-400" />
                          As fotografias adicionadas na administração aparecerão aqui.
                        </div>
                      ) : (
                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3">
                          {sortedPhotos.map((photo, idx) => (
                            <button
                              key={photo.id}
                              type="button"
                              onClick={() => setLightboxPhotoIdx(idx)}
                              className="group overflow-hidden rounded-xl border border-slate-200 bg-white text-left transition hover:border-[#C81E1E] hover:shadow-md"
                            >
                              <div className="aspect-[4/3] w-full overflow-hidden bg-slate-100">
                                <img
                                  src={photo.imageUrl}
                                  alt={photo.title}
                                  loading="lazy"
                                  className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                                />
                              </div>
                              <div className="p-3">
                                <p className="text-[10px] font-extrabold tracking-wide text-[#C81E1E] uppercase">
                                  {photo.category}
                                </p>
                                <p className="mt-0.5 truncate text-sm font-bold text-slate-900">
                                  {photo.title}
                                </p>
                                {photo.caption && (
                                  <p className="mt-0.5 line-clamp-2 text-xs text-slate-500">
                                    {photo.caption}
                                  </p>
                                )}
                              </div>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Dedicated Vídeos page */}
                  {activePage.slug === 'videos' && (
                    <div className="mt-8 border-t border-slate-200 pt-6">
                      {activeVideos.length === 0 ? (
                        <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-10 text-center text-sm text-slate-500">
                          <VideoIcon className="mx-auto mb-2 h-8 w-8 text-slate-400" />
                          Os vídeos inseridos na administração aparecerão aqui automaticamente.
                        </div>
                      ) : (
                        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                          {activeVideos.map((vid) => {
                            const embed = parseVideoEmbed(vid.url);
                            if (!embed) return null;
                            return (
                              <div
                                key={vid.id}
                                className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm"
                              >
                                <div className="aspect-video w-full bg-slate-900">
                                  {embed.kind === 'iframe' ? (
                                    <iframe
                                      src={embed.src}
                                      title={vid.title}
                                      loading="lazy"
                                      className="h-full w-full"
                                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                                      allowFullScreen
                                    />
                                  ) : (
                                    <video src={embed.src} controls className="h-full w-full object-cover" />
                                  )}
                                </div>
                                <div className="p-4">
                                  <h3 className="text-base font-extrabold text-slate-900">
                                    {vid.title}
                                  </h3>
                                  {vid.description && (
                                    <p className="mt-1 text-xs leading-relaxed text-slate-600">
                                      {vid.description}
                                    </p>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Dedicated Contacte-nos form */}
                  {activePage.slug === 'contacte-nos' && (
                    <div className="mt-8 border-t border-slate-200 pt-6">
                      <div className="mb-5 flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm">
                        <Mail className="h-5 w-5 shrink-0 text-[#C81E1E]" />
                        <div>
                          <p className="text-xs font-semibold text-slate-500">
                            Destinatário do formulário
                          </p>
                          <p className="font-bold text-slate-900">{destinationEmail}</p>
                        </div>
                      </div>

                      <form onSubmit={handleContactSubmit} className="space-y-4">
                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                          <div>
                            <label className="text-xs font-bold text-slate-700">Nome completo</label>
                            <input
                              required
                              value={contactName}
                              onChange={(e) => setContactName(e.target.value)}
                              placeholder="O seu nome"
                              className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm focus:border-[#0C1421] focus:outline-none"
                            />
                          </div>
                          <div>
                            <label className="text-xs font-bold text-slate-700">Email</label>
                            <input
                              required
                              type="email"
                              value={contactEmailFrom}
                              onChange={(e) => setContactEmailFrom(e.target.value)}
                              placeholder="seuemail@exemplo.com"
                              className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm focus:border-[#0C1421] focus:outline-none"
                            />
                          </div>
                        </div>
                        <div>
                          <label className="text-xs font-bold text-slate-700">Assunto</label>
                          <input
                            value={contactSubject}
                            onChange={(e) => setContactSubject(e.target.value)}
                            placeholder="Ex: Publicidade, Pedido de entrevista, Mensagem ao estúdio"
                            className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm focus:border-[#0C1421] focus:outline-none"
                          />
                        </div>
                        <div>
                          <label className="text-xs font-bold text-slate-700">Mensagem</label>
                          <textarea
                            required
                            rows={5}
                            value={contactBody}
                            onChange={(e) => setContactBody(e.target.value)}
                            placeholder="Escreva a sua mensagem..."
                            className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm focus:border-[#0C1421] focus:outline-none"
                          />
                        </div>

                        {contactError && (
                          <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-semibold text-rose-700">
                            {contactError}
                          </div>
                        )}
                        {contactSuccess && (
                          <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-semibold text-emerald-800">
                            <Check className="h-4 w-4 shrink-0" />
                            <span>{contactSuccess}</span>
                          </div>
                        )}

                        <button
                          type="submit"
                          disabled={contactSending}
                          className="inline-flex items-center gap-2 rounded-xl bg-[#0C1421] px-5 py-2.5 text-sm font-bold text-white transition hover:bg-[#162135] disabled:opacity-60"
                        >
                          <Send className="h-4 w-4" />
                          {contactSending ? 'A enviar...' : 'Enviar mensagem'}
                        </button>
                      </form>
                    </div>
                  )}
              </article>
            ) : (
              /* CONFIGURABLE HOMEPAGE BLOCKS */
              enabledBlocks.map((block) => {
                if (block.type === 'hero_and_grid') {
                  return (
                    <div key={block.id} className="space-y-5">
                      {/* Big DESTAQUE Hero Card (latest RSS news) */}
                      {featuredNews ? (
                        <button
                          type="button"
                          onClick={() => openArticle(featuredNews)}
                          className="group relative block h-[340px] w-full overflow-hidden rounded-2xl bg-[#0C1421] text-left shadow-[0_4px_14px_rgba(15,23,42,0.08)] sm:h-[400px]"
                        >
                          {featuredNews.imageUrl && (
                            <img
                              src={featuredNews.imageUrl}
                              alt={featuredNews.title}
                              referrerPolicy="no-referrer"
                              className="absolute inset-0 h-full w-full object-cover transition duration-500 group-hover:scale-[1.02]"
                            />
                          )}
                          <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/40 to-black/10" />
                          <div className="absolute bottom-0 left-0 right-0 p-5 sm:p-8">
                            <span className="inline-block rounded bg-[#DC2626] px-2.5 py-0.5 text-[11px] font-extrabold tracking-wide text-white uppercase">
                              DESTAQUE
                            </span>
                            <h1 className="mt-2.5 max-w-3xl text-[22px] font-extrabold leading-[1.18] tracking-tight text-white sm:text-[30px]">
                              {featuredNews.title}
                            </h1>
                            <p className="mt-2.5 text-[13px] font-medium text-slate-200 tabular-nums">
                              Publicado em {featuredNews.publishedAt}
                            </p>
                          </div>
                        </button>
                      ) : (
                        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500 shadow-sm">
                          <Radio className="mx-auto mb-2 h-8 w-8 text-slate-400" />
                          <p>As notícias do feed RSS serão apresentadas aqui automaticamente.</p>
                        </div>
                      )}

                      {/* 4 News Cards Row Underneath (exact screenshot look) */}
                      {gridFourNews.length > 0 && (
                        <div className="grid grid-cols-2 gap-3.5 md:grid-cols-4 sm:gap-4">
                          {gridFourNews.map((item) => (
                            <button
                              key={item.id}
                              type="button"
                              onClick={() => openArticle(item)}
                              className="group relative block h-[175px] overflow-hidden rounded-xl bg-slate-900 text-left shadow-sm"
                            >
                              {item.imageUrl ? (
                                <img
                                  src={item.imageUrl}
                                  alt={item.title}
                                  referrerPolicy="no-referrer"
                                  className="absolute inset-0 h-full w-full object-cover transition duration-300 group-hover:scale-105"
                                />
                              ) : (
                                <div className="absolute inset-0 bg-gradient-to-br from-slate-800 to-[#0C1421]" />
                              )}
                              <div className="absolute inset-0 bg-gradient-to-t from-black/95 via-black/50 to-transparent" />
                              <div className="absolute bottom-0 left-0 right-0 p-3">
                                <h2 className="line-clamp-4 text-[12.5px] font-bold leading-snug text-white">
                                  {item.title}
                                </h2>
                              </div>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                }

                if (block.type === 'inline_ad' && inlineAd) {
                  return (
                    <a
                      key={block.id}
                      href={inlineAd.targetUrl || '#'}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => onAdClick(inlineAd.id)}
                      className="group relative block overflow-hidden rounded-2xl border border-slate-200 bg-white p-2.5 shadow-sm"
                    >
                      <div
                        className="relative flex h-32 items-center justify-center overflow-hidden rounded-xl"
                        style={{ backgroundColor: inlineAd.bgColor }}
                      >
                        {inlineAd.imageUrl && (
                          <img
                            src={inlineAd.imageUrl}
                            alt={inlineAd.label}
                            referrerPolicy="no-referrer"
                            className="absolute inset-0 h-full w-full object-cover opacity-80 transition group-hover:scale-[1.02]"
                          />
                        )}
                        <div className="absolute inset-0 bg-black/40" />
                        <div className="relative z-10 text-center text-white">
                          <p className="text-[11px] font-semibold tracking-wider text-slate-200 uppercase">
                            Publicidade · {inlineAd.advertiser}
                          </p>
                          <p className="mt-0.5 text-lg font-extrabold">{inlineAd.label}</p>
                        </div>
                      </div>
                    </a>
                  );
                }

                if (block.type === 'videos' && activeVideos.length > 0) {
                  const blockVideos = activeVideos.slice(0, block.itemLimit || 4);
                  const videosPage = state.pages.find((p) => p.slug === 'videos');
                  return (
                    <section
                      key={block.id}
                      className="rounded-2xl border border-slate-200 bg-white p-5 shadow-[0_2px_10px_rgba(15,23,42,0.03)]"
                    >
                      <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
                        <div>
                          <h2 className="text-base font-extrabold text-slate-900">{block.title}</h2>
                          {block.subtitle && (
                            <p className="text-xs text-slate-500">{block.subtitle}</p>
                          )}
                        </div>
                        {videosPage && (
                          <button
                            type="button"
                            onClick={() => {
                              setActivePageId(videosPage.id);
                              window.scrollTo({ top: 0, behavior: 'smooth' });
                            }}
                            className="inline-flex items-center gap-1 text-xs font-bold text-[#C81E1E] hover:underline whitespace-nowrap"
                          >
                            Ver todos
                            <ArrowRight className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                      <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                        {blockVideos.map((vid) => {
                          const embed = parseVideoEmbed(vid.url);
                          if (!embed) return null;
                          return (
                            <div
                              key={vid.id}
                              className="overflow-hidden rounded-xl border border-slate-200 bg-slate-50"
                            >
                              <div className="aspect-video w-full bg-slate-900">
                                {embed.kind === 'iframe' ? (
                                  <iframe
                                    src={embed.src}
                                    title={vid.title}
                                    loading="lazy"
                                    className="h-full w-full"
                                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                                    allowFullScreen
                                  />
                                ) : (
                                  <video src={embed.src} controls className="h-full w-full object-cover" />
                                )}
                              </div>
                              <div className="p-3">
                                <h3 className="truncate text-sm font-bold text-slate-900">
                                  {vid.title}
                                </h3>
                                {vid.description && (
                                  <p className="mt-0.5 line-clamp-2 text-xs text-slate-500">
                                    {vid.description}
                                  </p>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </section>
                  );
                }

                if (block.type === 'shows') {
                  const shows = state.schedule
                    .filter((sh) => sh.day === todayKey)
                    .sort((a, b) => a.startTime.localeCompare(b.startTime))
                    .slice(0, block.itemLimit || 4);

                  return (
                    <section
                      key={block.id}
                      className="rounded-2xl border border-slate-200 bg-white p-5 shadow-[0_2px_10px_rgba(15,23,42,0.03)]"
                    >
                      <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
                        <h2 className="text-base font-extrabold text-slate-900">{block.title}</h2>
                        <span className="text-xs text-slate-500">
                          {WEEKDAYS.find((d) => d.key === todayKey)?.label || block.subtitle}
                        </span>
                      </div>
                      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                        {shows.map((s) => {
                          const live = isShowOnAir(s, todayKey, nowHHMM);
                          return (
                            <div
                              key={s.id}
                              className={`flex items-center justify-between rounded-xl border px-4 py-3 ${
                                live
                                  ? 'border-[#C81E1E] bg-[#FEF2F2]/70'
                                  : 'border-slate-100 bg-slate-50/70'
                              }`}
                            >
                              <div>
                                <p className="flex items-center gap-1.5 text-[11px] font-semibold text-[#C81E1E] tabular-nums">
                                  <span>
                                    {s.startTime} - {s.endTime}
                                  </span>
                                  {live && (
                                    <span className="rounded-full bg-[#DC2626] px-1.5 py-0.5 text-[9px] font-extrabold text-white uppercase">
                                      NO AR
                                    </span>
                                  )}
                                </p>
                                <p className="text-sm font-bold text-slate-900">{s.title}</p>
                              </div>
                              <span className="text-xs font-medium text-slate-500">{s.host}</span>
                            </div>
                          );
                        })}
                      </div>
                    </section>
                  );
                }

                if (block.type === 'category_news') {
                  const list = (
                    block.targetCategory && block.targetCategory !== 'Todas'
                      ? publishedNews.filter((n) => n.category === block.targetCategory)
                      : publishedNews
                  ).slice(0, block.itemLimit || 6);

                  return (
                    <section
                      key={block.id}
                      className="rounded-2xl border border-slate-200 bg-white p-5 shadow-[0_2px_10px_rgba(15,23,42,0.03)]"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                        <h2 className="text-base font-extrabold text-slate-900">{block.title}</h2>
                        <span className="text-xs text-slate-500">
                          {block.targetCategory && block.targetCategory !== 'Todas'
                            ? block.targetCategory
                            : block.subtitle}
                        </span>
                      </div>
                      <div className="mt-3 divide-y divide-slate-100">
                        {list.map((article) => (
                          <button
                            key={article.id}
                            type="button"
                            onClick={() => openArticle(article)}
                            className="flex w-full items-center gap-4 py-3 text-left transition hover:bg-slate-50"
                          >
                            <div className="min-w-0 flex-1">
                              <p className="text-[11px] font-semibold text-slate-500">
                                {article.category} · {article.sourceName} · {article.publishedAt}
                              </p>
                              <h3 className="mt-0.5 truncate text-sm font-bold text-slate-900">
                                {article.title}
                              </h3>
                            </div>
                            <ArrowRight className="h-4 w-4 shrink-0 text-slate-400" />
                          </button>
                        ))}
                      </div>
                    </section>
                  );
                }

                return null;
              })
            )}
          </div>

          {/* RIGHT SIDEBAR COLUMN (exact match: PUBLICIDADE 2 + SARTHE, FRANÇA WEATHER) */}
          <aside className="space-y-5 lg:col-span-4">
            {/* Partners / Ads Carousel */}
            {sidebarAds.length > 0 && (
              <div
                className="group relative rounded-2xl border border-slate-200/90 bg-white p-2.5 shadow-[0_2px_10px_rgba(15,23,42,0.04)]"
                onMouseEnter={() => setCarouselPaused(true)}
                onMouseLeave={() => setCarouselPaused(false)}
              >
                <div className="relative overflow-hidden rounded-xl">
                  <div
                    className="flex transition-transform duration-500 ease-out"
                    style={{ transform: `translateX(-${activePartnerSlide * 100}%)` }}
                  >
                    {sidebarAds.map((ad) => (
                      <a
                        key={ad.id}
                        href={ad.targetUrl || '#'}
                        target={ad.targetUrl ? '_blank' : undefined}
                        rel={ad.targetUrl ? 'noopener noreferrer' : undefined}
                        onClick={(e) => {
                          if (!ad.targetUrl) e.preventDefault();
                          onAdClick(ad.id);
                        }}
                        className="block w-full shrink-0"
                        title={ad.advertiser ? `${ad.advertiser} — ${ad.name}` : ad.name}
                      >
                        <div
                          className="relative flex h-[220px] items-center justify-center px-6 text-center text-white transition hover:brightness-[0.98]"
                          style={{
                            backgroundColor: ad.imageUrl ? '#FFFFFF' : ad.bgColor || '#C81E1E',
                          }}
                        >
                          {ad.imageUrl ? (
                            <img
                              src={ad.imageUrl}
                              alt={ad.name || ad.label}
                              referrerPolicy="no-referrer"
                              className="h-full w-full object-contain p-3"
                            />
                          ) : (
                            <span className="text-[28px] font-normal tracking-wide uppercase">
                              {ad.label}
                            </span>
                          )}
                        </div>
                      </a>
                    ))}
                  </div>

                  {sidebarAds.length > 1 && (
                    <>
                      <button
                        type="button"
                        onClick={() =>
                          setPartnerSlideIndex(
                            (prev) => (prev - 1 + sidebarAds.length) % sidebarAds.length
                          )
                        }
                        aria-label="Parceiro anterior"
                        className="absolute left-2 top-1/2 -translate-y-1/2 rounded-full bg-slate-900/60 p-1.5 text-white opacity-0 transition hover:bg-slate-900/80 group-hover:opacity-100 focus:opacity-100"
                      >
                        <ChevronLeft className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setPartnerSlideIndex((prev) => (prev + 1) % sidebarAds.length)
                        }
                        aria-label="Parceiro seguinte"
                        className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full bg-slate-900/60 p-1.5 text-white opacity-0 transition hover:bg-slate-900/80 group-hover:opacity-100 focus:opacity-100"
                      >
                        <ChevronRight className="h-4 w-4" />
                      </button>
                    </>
                  )}
                </div>

                {sidebarAds.length > 1 && (
                  <div className="mt-2 flex items-center justify-between px-1">
                    <div className="flex items-center gap-1.5">
                      {sidebarAds.map((ad, idx) => (
                        <button
                          key={ad.id}
                          type="button"
                          onClick={() => setPartnerSlideIndex(idx)}
                          aria-label={`Ver parceiro ${idx + 1}`}
                          className={`h-1.5 rounded-full transition-all ${
                            idx === activePartnerSlide
                              ? 'w-5 bg-[#C81E1E]'
                              : 'w-1.5 bg-slate-300 hover:bg-slate-400'
                          }`}
                        />
                      ))}
                    </div>
                    <span className="text-[11px] font-semibold text-slate-400 tabular-nums">
                      {activePartnerSlide + 1} / {sidebarAds.length}
                    </span>
                  </div>
                )}
              </div>
            )}

            {/* Weather Card */}
            <WeatherWidget config={state.weather} />

            {/* Compact PWA Install Card */}
            <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-[0_2px_10px_rgba(15,23,42,0.04)]">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#0C1421] text-white">
                  <Smartphone className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold text-slate-900">
                    {state.pwa.appName}
                  </p>
                  <p className="text-xs text-slate-500">
                    Instale no Android, iPhone ou computador
                  </p>
                </div>
              </div>
              <div className="mt-4">
                <PWAInstallButton appName={state.pwa.appName} />
              </div>
            </div>

            {/* Social Networks Card */}
            {activeSocials.length > 0 && (
              <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-[0_2px_10px_rgba(15,23,42,0.04)]">
                <p className="text-xs font-extrabold tracking-wider text-slate-500 uppercase">
                  Redes Sociais
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {activeSocials.map((soc) => (
                    <a
                      key={soc.key}
                      href={soc.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      style={{ backgroundColor: soc.color }}
                      className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold text-white transition hover:opacity-90"
                    >
                      <span>{soc.label}</span>
                      <ExternalLink className="h-3 w-3 opacity-80" />
                    </a>
                  ))}
                </div>
              </div>
            )}
          </aside>
        </div>
      </main>

      {/* Full Dark Navy Footer matching the Menu (#0C1421) */}
      <footer className="mt-6 border-t-4 border-[#C81E1E] bg-[#0C1421] text-slate-300">
        <div className="mx-auto max-w-[1280px] px-4 py-10 sm:px-6">
          <div className="grid grid-cols-1 gap-8 md:grid-cols-12">
            {/* Brand & Description */}
            <div className="md:col-span-5">
              <div className="inline-flex items-center">
                <RpsLogo
                  stationName={state.radio.stationName}
                  customLogoUrl={
                    state.radio.logoUrl?.trim()
                      ? state.radio.logoUrl
                      : state.pwa.logoDataUrl.startsWith('data:image/')
                        ? state.pwa.logoDataUrl
                        : undefined
                  }
                />
              </div>
              <p className="mt-3 max-w-sm text-sm leading-relaxed text-slate-400">
                {state.radio.stationName} — emissão em direto 24 horas por dia com música portuguesa, notícias e proximidade à comunidade.
              </p>
            </div>

            {/* Navigation Links */}
            <div className="md:col-span-3">
              <h3 className="text-xs font-extrabold tracking-wider text-white uppercase">
                Navegação
              </h3>
              <ul className="mt-3 space-y-2 text-sm">
                {topMenuItems.map((item) => (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => {
                        handleMenuNavigate(item);
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }}
                      className="text-slate-300 transition hover:text-white"
                    >
                      {item.label}
                    </button>
                  </li>
                ))}
              </ul>
            </div>

            {/* Social Networks & Contact */}
            <div className="md:col-span-4">
              <h3 className="text-xs font-extrabold tracking-wider text-white uppercase">
                Siga-nos e Fale Connosco
              </h3>
              <p className="mt-3 text-sm text-slate-400">
                No ar: <strong className="text-white">{onAir.title}</strong> ({onAir.hours})
              </p>
              {activeSocials.length > 0 && (
                <div className="mt-4 flex flex-wrap gap-2">
                  {activeSocials.map((soc) => (
                    <a
                      key={soc.key}
                      href={soc.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#162135] px-3 py-1.5 text-xs font-bold text-slate-100 ring-1 ring-white/10 transition hover:bg-[#C81E1E] hover:text-white"
                    >
                      <span>{soc.label}</span>
                      <ExternalLink className="h-3 w-3 opacity-80" />
                    </a>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-5 pb-16 text-xs text-slate-400 sm:pb-0">
            <span>
              © {new Date().getFullYear()} {state.radio.stationName}. Todos os direitos reservados.
            </span>
            <div className="flex items-center gap-4">
              <button
                type="button"
                onClick={onOpenAdmin}
                className="font-semibold text-slate-300 transition hover:text-white"
              >
                Administração
              </button>
            </div>
          </div>
        </div>
      </footer>

      {/* 5. FLOATING MESSENGER / SONG REQUEST BUTTON (exact bottom-right match, clean UTF-8!) */}
      <button
        type="button"
        onClick={() => setRequestOpen(true)}
        className="fixed bottom-5 right-5 z-40 flex items-center gap-3 rounded-2xl bg-[#585CE5] px-4 py-3 text-left text-white shadow-[0_12px_28px_rgba(79,70,229,0.4)] transition hover:-translate-y-0.5 hover:bg-[#4F46E5] active:scale-[0.98]"
      >
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white text-[#585CE5]">
          <MessageCircle className="h-5 w-5 fill-[#585CE5]" />
        </div>
        <div className="leading-tight">
          <div className="text-[14px] font-bold whitespace-nowrap">
            {state.radio.messengerTitle}
          </div>
          <div className="mt-0.5 flex items-center gap-1.5 text-[11px] font-medium text-indigo-100 whitespace-nowrap">
            <span className="h-2 w-2 rounded-full bg-emerald-400" />
            <span>{state.radio.messengerSubtitle}</span>
          </div>
        </div>
        <ArrowRight className="h-4 w-4 shrink-0 text-indigo-100" />
      </button>

      {/* PHOTO LIGHTBOX MODAL */}
      {lightboxPhotoIdx !== null && sortedPhotos[lightboxPhotoIdx] && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/90 p-4 backdrop-blur-sm"
          onClick={() => setLightboxPhotoIdx(null)}
        >
          <button
            type="button"
            onClick={() => setLightboxPhotoIdx(null)}
            className="absolute right-4 top-4 rounded-full bg-white/15 p-2 text-white hover:bg-white/25"
            aria-label="Fechar imagem"
          >
            <X className="h-5 w-5" />
          </button>
          {sortedPhotos.length > 1 && (
            <>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setLightboxPhotoIdx(
                    (lightboxPhotoIdx - 1 + sortedPhotos.length) % sortedPhotos.length
                  );
                }}
                className="absolute left-3 top-1/2 -translate-y-1/2 rounded-full bg-white/15 p-2.5 text-white hover:bg-white/25"
                aria-label="Foto anterior"
              >
                <ChevronLeft className="h-5 w-5" />
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setLightboxPhotoIdx((lightboxPhotoIdx + 1) % sortedPhotos.length);
                }}
                className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full bg-white/15 p-2.5 text-white hover:bg-white/25"
                aria-label="Foto seguinte"
              >
                <ChevronRight className="h-5 w-5" />
              </button>
            </>
          )}
          <div
            className="max-h-[90vh] max-w-4xl overflow-hidden rounded-2xl bg-slate-900 text-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <img
              src={sortedPhotos[lightboxPhotoIdx].imageUrl}
              alt={sortedPhotos[lightboxPhotoIdx].title}
              className="max-h-[75vh] w-full object-contain bg-black"
            />
            <div className="p-4">
              <p className="text-[11px] font-bold tracking-wide text-rose-400 uppercase">
                {sortedPhotos[lightboxPhotoIdx].category} · {lightboxPhotoIdx + 1} / {sortedPhotos.length}
              </p>
              <p className="text-base font-bold">{sortedPhotos[lightboxPhotoIdx].title}</p>
              {sortedPhotos[lightboxPhotoIdx].caption && (
                <p className="mt-1 text-xs text-slate-300">
                  {sortedPhotos[lightboxPhotoIdx].caption}
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* SONG REQUEST / MESSENGER MODAL */}
      {requestOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-[2px]"
          onClick={() => setRequestOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-lg font-extrabold text-slate-900">
                  Peça a sua música
                </h3>
                <p className="text-xs text-slate-500">
                  Envie diretamente para o estúdio ou fale connosco no Messenger.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setRequestOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
                aria-label="Fechar"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {requestSent ? (
              <div className="mt-5 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-center text-sm font-semibold text-emerald-800">
                <Check className="mx-auto mb-1 h-5 w-5" />
                Pedido enviado para o estúdio com sucesso!
              </div>
            ) : (
              <form onSubmit={handleRequestSubmit} className="mt-4 space-y-3">
                <div>
                  <label className="text-xs font-semibold text-slate-700">O seu nome</label>
                  <input
                    required
                    value={listenerName}
                    onChange={(e) => setListenerName(e.target.value)}
                    placeholder="Ex: Maria Silva"
                    className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-[#585CE5] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-700">Música e artista</label>
                  <input
                    required
                    value={songTitle}
                    onChange={(e) => setSongTitle(e.target.value)}
                    placeholder="Ex: Mariza — Ó Gente da Minha Terra"
                    className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-[#585CE5] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-700">Dedicatória (opcional)</label>
                  <textarea
                    rows={2}
                    value={requestMsg}
                    onChange={(e) => setRequestMsg(e.target.value)}
                    placeholder="Um abraço para..."
                    className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-[#585CE5] focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#0C1421] py-2.5 text-sm font-bold text-white transition hover:bg-[#162135]"
                >
                  <Send className="h-4 w-4" />
                  Enviar pedido ao estúdio
                </button>
              </form>
            )}

            <a
              href={state.radio.messengerUrl || 'https://m.me/'}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#585CE5] py-2.5 text-sm font-bold text-white transition hover:bg-[#4F46E5]"
            >
              <MessageCircle className="h-4 w-4" />
              Abrir no Messenger
            </a>
          </div>
        </div>
      )}
    </div>
  );
};
