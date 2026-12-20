export type NewsStatus = 'published' | 'pending' | 'rejected';

export interface CmsPage {
  id: string;
  parentId: string | null;
  title: string;
  slug: string;
  excerpt: string;
  content: string;
  imageUrl: string;
  status: 'published' | 'draft';
  showInMenu: boolean;
  order: number;
  updatedAt: string;
}

export interface MenuItem {
  id: string;
  parentId: string | null;
  label: string;
  pageId: string | null;
  customUrl: string;
  order: number;
  openNewTab?: boolean;
}

export type HomeBlockType =
  | 'hero_and_grid'
  | 'ticker'
  | 'category_news'
  | 'videos'
  | 'shows'
  | 'inline_ad'
  | 'editorial_page';

export interface HomeBlock {
  id: string;
  type: HomeBlockType;
  title: string;
  subtitle: string;
  enabled: boolean;
  order: number;
  itemLimit: number;
  targetCategory?: string;
  targetPageId?: string;
}

export interface AdBanner {
  id: string;
  name: string;
  slot: 'sidebar' | 'inline';
  label: string;
  bgColor: string;
  imageUrl: string;
  targetUrl: string;
  advertiser: string;
  active: boolean;
  clicks: number;
}

export interface RssFeed {
  id: string;
  name: string;
  url: string;
  category: string;
  autoImport: boolean;
  manualApproval: boolean;
  intervalMinutes: number;
  active: boolean;
  lastSyncAt: string | null;
  lastInserted: number;
  lastSkipped: number;
  lastError: string | null;
}

export interface NewsArticle {
  id: string;
  feedId: string | null;
  guid: string;
  title: string;
  summary: string;
  content: string;
  category: string;
  imageUrl: string;
  sourceUrl: string;
  sourceName: string;
  status: NewsStatus;
  isFeatured: boolean;
  publishedAt: string;
}

export interface SongRequest {
  id: string;
  listenerName: string;
  songTitle: string;
  message: string;
  createdAt: string;
  handled: boolean;
}

export interface WeatherConfig {
  label: string;
  latitude: number;
  longitude: number;
  autoUpdate: boolean;
  intervalMinutes: number;
}

export interface SocialLinks {
  facebook: string;
  instagram: string;
  youtube: string;
  tiktok: string;
  twitter: string;
  whatsapp: string;
}

export interface RadioConfig {
  stationName: string;
  logoUrl: string;
  streamUrl: string;
  tickerLabel: string;
  tickerSpeedSeconds: number;
  tickerPxPerSec?: number;
  showTitle: string;
  showHost: string;
  showHours: string;
  hostInitials: string;
  messengerUrl: string;
  messengerTitle: string;
  messengerSubtitle: string;
  contactEmail?: string;
  socialLinks: SocialLinks;
}

export interface PwaConfig {
  appName: string;
  shortName: string;
  description: string;
  themeColor: string;
  backgroundColor: string;
  display: 'standalone' | 'fullscreen' | 'minimal-ui';
  orientation: 'any' | 'portrait' | 'landscape';
  startUrl: string;
  scope: string;
  logoDataUrl: string;
  splashDataUrl: string;
  swStrategy: 'network-first' | 'cache-first' | 'stale-while-revalidate';
  swVersion: string;
  offlineMessage: string;
}

export type DayKey = 'seg' | 'ter' | 'qua' | 'qui' | 'sex' | 'sab' | 'dom';

export interface TeamMember {
  id: string;
  name: string;
  role: string;
  bio: string;
  photoUrl: string;
  showLabel: string;
  order: number;
}

export interface ScheduleShow {
  id: string;
  day: DayKey;
  startTime: string; // HH:MM
  endTime: string;   // HH:MM
  title: string;
  host: string;
  description: string;
}

export interface PhotoItem {
  id: string;
  title: string;
  caption: string;
  imageUrl: string;
  category: string;
  order: number;
  createdAt: string;
}

export interface VideoItem {
  id: string;
  title: string;
  description: string;
  url: string;
  enabled: boolean;
  order: number;
  createdAt: string;
}

export interface ContactMessage {
  id: string;
  name: string;
  email: string;
  subject: string;
  message: string;
  recipientEmail: string;
  createdAt: string;
  read: boolean;
}

export interface SiteState {
  radio: RadioConfig;
  pages: CmsPage[];
  menus: MenuItem[];
  homeBlocks: HomeBlock[];
  ads: AdBanner[];
  rssFeeds: RssFeed[];
  news: NewsArticle[];
  songRequests: SongRequest[];
  team: TeamMember[];
  schedule: ScheduleShow[];
  photos: PhotoItem[];
  videos: VideoItem[];
  contactMessages: ContactMessage[];
  weather: WeatherConfig;
  pwa: PwaConfig;
  rssGlobalApproval: boolean;
}

export type AdminSection =
  | 'overview'
  | 'pages'
  | 'menus'
  | 'blocks'
  | 'team_schedule'
  | 'photos'
  | 'videos'
  | 'ads'
  | 'news'
  | 'weather'
  | 'pwa'
  | 'requests'
  | 'contacts'
  | 'php_export';
