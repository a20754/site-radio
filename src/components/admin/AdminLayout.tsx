import React, { useState } from 'react';
import {
  ArrowLeft,
  CloudSun,
  Database,
  FileText,
  Image as ImageIcon,
  LayoutDashboard,
  LayoutGrid,
  Mail,
  Megaphone,
  Menu as MenuIcon,
  MessageSquare,
  Newspaper,
  RotateCcw,
  Smartphone,
  Users,
  Video,
  X,
  Check,
  Trash2,
} from 'lucide-react';
import type { RssSyncSummary } from '../../hooks/useCmsStore';
import type { AdminSection, SiteState } from '../../types/cms';
import { AdsManager } from './AdsManager';
import { ContactMessagesManager } from './ContactMessagesManager';
import { HomeBlocksManager } from './HomeBlocksManager';
import { MenusManager } from './MenusManager';
import { NewsRssManager } from './NewsRssManager';
import { PagesManager } from './PagesManager';
import { PhotosManager } from './PhotosManager';
import { PhpExportPanel } from './PhpExportPanel';
import { PwaCreator } from './PwaCreator';
import { TeamScheduleManager } from './TeamScheduleManager';
import { VideosManager } from './VideosManager';
import { WeatherManager } from './WeatherManager';

interface AdminLayoutProps {
  state: SiteState;
  setState: React.Dispatch<React.SetStateAction<SiteState>>;
  syncRssFeeds: (feedId?: string) => Promise<RssSyncSummary>;
  syncingRss: boolean;
  onExitAdmin: () => void;
  onResetDefaults: () => void;
}

const NAV_ITEMS: Array<{ id: AdminSection; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'overview', label: 'Resumo', icon: LayoutDashboard },
  { id: 'pages', label: 'Páginas e Subpáginas', icon: FileText },
  { id: 'menus', label: 'Menus e Submenus', icon: MenuIcon },
  { id: 'blocks', label: 'Blocos da Capa', icon: LayoutGrid },
  { id: 'team_schedule', label: 'Equipa e Programação', icon: Users },
  { id: 'photos', label: 'Fotos', icon: ImageIcon },
  { id: 'videos', label: 'Vídeos', icon: Video },
  { id: 'news', label: 'Notícias e RSS', icon: Newspaper },
  { id: 'ads', label: 'Publicidade', icon: Megaphone },
  { id: 'weather', label: 'Meteorologia', icon: CloudSun },
  { id: 'pwa', label: 'Aplicação PWA', icon: Smartphone },
  { id: 'requests', label: 'Pedidos Musicais', icon: MessageSquare },
  { id: 'contacts', label: 'Contactos', icon: Mail },
  { id: 'php_export', label: 'Exportar PHP + SQLite', icon: Database },
];

export const AdminLayout: React.FC<AdminLayoutProps> = ({
  state,
  setState,
  syncRssFeeds,
  syncingRss,
  onExitAdmin,
  onResetDefaults,
}) => {
  const [section, setSection] = useState<AdminSection>('overview');
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const pendingNews = state.news.filter((n) => n.status === 'pending').length;
  const openRequests = state.songRequests.filter((r) => !r.handled).length;
  const unreadContacts = state.contactMessages.filter((m) => !m.read).length;

  return (
    <div className="flex min-h-screen bg-[#F3F6FA] text-slate-900">
      {/* Mobile overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-950/50 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Fixed Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-64 flex-col bg-[#0C1421] text-white transition-transform lg:static lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex h-16 items-center justify-between border-b border-slate-800 px-5">
          <div>
            <p className="text-sm font-extrabold tracking-tight">{state.radio.stationName}</p>
            <p className="text-[11px] text-slate-400">Painel de Administração</p>
          </div>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="rounded p-1 text-slate-400 hover:text-white lg:hidden"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto p-3">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = section === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setSection(item.id);
                  setSidebarOpen(false);
                }}
                className={`flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2.5 text-left text-xs font-semibold transition ${
                  active
                    ? 'bg-[#C81E1E] text-white'
                    : 'text-slate-300 hover:bg-white/10 hover:text-white'
                }`}
              >
                <span className="inline-flex items-center gap-2.5 truncate">
                  <Icon className="h-4 w-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </span>
                {item.id === 'news' && pendingNews > 0 && (
                  <span className="rounded bg-amber-400 px-1.5 py-0.5 text-[10px] font-bold text-slate-900 tabular-nums">
                    {pendingNews}
                  </span>
                )}
                {item.id === 'requests' && openRequests > 0 && (
                  <span className="rounded bg-white/20 px-1.5 py-0.5 text-[10px] font-bold text-white tabular-nums">
                    {openRequests}
                  </span>
                )}
                {item.id === 'contacts' && unreadContacts > 0 && (
                  <span className="rounded bg-amber-400 px-1.5 py-0.5 text-[10px] font-bold text-slate-900 tabular-nums">
                    {unreadContacts}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="border-t border-slate-800 p-3 space-y-2">
          <button
            type="button"
            onClick={onExitAdmin}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-white px-3 py-2 text-xs font-bold text-[#0C1421] hover:bg-slate-100"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Voltar à rádio
          </button>
          <button
            type="button"
            onClick={onResetDefaults}
            className="flex w-full items-center justify-center gap-1.5 rounded-lg py-1.5 text-[11px] font-medium text-slate-400 hover:text-white"
          >
            <RotateCcw className="h-3 w-3" />
            Repor dados iniciais
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-slate-200 bg-white px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="rounded-lg border border-slate-200 p-2 text-slate-700 lg:hidden"
              aria-label="Abrir navegação"
            >
              <MenuIcon className="h-4 w-4" />
            </button>
            <p className="text-sm font-bold text-slate-900">
              Administração /{' '}
              <span className="text-slate-500 font-semibold">
                {NAV_ITEMS.find((i) => i.id === section)?.label}
              </span>
            </p>
          </div>
          <button
            type="button"
            onClick={onExitAdmin}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
          >
            Ver portal ao vivo
          </button>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 p-4 sm:p-6">
          {section === 'overview' && (
            <div className="space-y-6">
              <div>
                <h2 className="text-xl font-extrabold text-slate-900">Visão geral</h2>
                <p className="text-sm text-slate-500">
                  Alterações guardadas automaticamente e refletidas em tempo real na rádio.
                </p>
              </div>
              <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                {[
                  { label: 'Páginas criadas', value: state.pages.length, target: 'pages' as AdminSection },
                  { label: 'Itens no menu', value: state.menus.length, target: 'menus' as AdminSection },
                  { label: 'Notícias publicadas', value: state.news.filter((n) => n.status === 'published').length, target: 'news' as AdminSection },
                  { label: 'Feeds RSS ativos', value: state.rssFeeds.filter((f) => f.active).length, target: 'news' as AdminSection },
                ].map((stat) => (
                  <button
                    key={stat.label}
                    type="button"
                    onClick={() => setSection(stat.target)}
                    className="rounded-xl border border-slate-200 bg-white p-5 text-left transition hover:border-slate-300"
                  >
                    <p className="text-xs font-semibold text-slate-500">{stat.label}</p>
                    <p className="mt-1 text-3xl font-extrabold text-slate-900 tabular-nums">
                      {stat.value}
                    </p>
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                <button
                  type="button"
                  onClick={() => setSection('pwa')}
                  className="rounded-xl border border-slate-200 bg-white p-5 text-left hover:border-[#0C1421]"
                >
                  <Smartphone className="h-5 w-5 text-[#C81E1E]" />
                  <p className="mt-2 font-bold text-slate-900">Aplicação PWA</p>
                  <p className="mt-1 text-xs text-slate-500">
                    Configure nome, logótipo, cores, splash screen, manifesto e Service Worker.
                  </p>
                </button>
                <button
                  type="button"
                  onClick={() => setSection('weather')}
                  className="rounded-xl border border-slate-200 bg-white p-5 text-left hover:border-[#0C1421]"
                >
                  <CloudSun className="h-5 w-5 text-amber-500" />
                  <p className="mt-2 font-bold text-slate-900">Meteorologia</p>
                  <p className="mt-1 text-xs text-slate-500">
                    Localização atual: <strong>{state.weather.label}</strong> (auto {state.weather.intervalMinutes} min).
                  </p>
                </button>
                <button
                  type="button"
                  onClick={() => setSection('php_export')}
                  className="rounded-xl border border-slate-200 bg-white p-5 text-left hover:border-[#0C1421]"
                >
                  <Database className="h-5 w-5 text-emerald-700" />
                  <p className="mt-2 font-bold text-slate-900">Exportar PHP + SQLite</p>
                  <p className="mt-1 text-xs text-slate-500">
                    Descarregue os ficheiros PHP 8 com base de dados SQLite protegida.
                  </p>
                </button>
              </div>
            </div>
          )}

          {section === 'pages' && (
            <PagesManager
              pages={state.pages}
              onChange={(pages) => setState((prev) => ({ ...prev, pages }))}
            />
          )}

          {section === 'menus' && (
            <MenusManager
              pages={state.pages}
              menus={state.menus}
              onChangeMenus={(menus) => setState((prev) => ({ ...prev, menus }))}
              onTogglePageInMenu={(pageId, showInMenu) =>
                setState((prev) => ({
                  ...prev,
                  pages: prev.pages.map((p) => (p.id === pageId ? { ...p, showInMenu } : p)),
                }))
              }
            />
          )}

          {section === 'blocks' && (
            <HomeBlocksManager
              blocks={state.homeBlocks}
              radio={state.radio}
              categories={Array.from(
                new Set(state.news.map((n) => n.category).filter(Boolean))
              )}
              onChangeBlocks={(homeBlocks) => setState((prev) => ({ ...prev, homeBlocks }))}
              onChangeRadio={(radio) => setState((prev) => ({ ...prev, radio }))}
            />
          )}

          {section === 'team_schedule' && (
            <TeamScheduleManager
              team={state.team}
              schedule={state.schedule}
              onChangeTeam={(team) => setState((prev) => ({ ...prev, team }))}
              onChangeSchedule={(schedule) => setState((prev) => ({ ...prev, schedule }))}
            />
          )}

          {section === 'photos' && (
            <PhotosManager
              photos={state.photos}
              onChange={(photos) => setState((prev) => ({ ...prev, photos }))}
            />
          )}

          {section === 'videos' && (
            <VideosManager
              videos={state.videos}
              onChange={(videos) => setState((prev) => ({ ...prev, videos }))}
            />
          )}

          {section === 'ads' && (
            <AdsManager
              ads={state.ads}
              onChange={(ads) => setState((prev) => ({ ...prev, ads }))}
            />
          )}

          {section === 'news' && (
            <NewsRssManager
              news={state.news}
              feeds={state.rssFeeds}
              globalApproval={state.rssGlobalApproval}
              syncing={syncingRss}
              onChangeNews={(news) => setState((prev) => ({ ...prev, news }))}
              onChangeFeeds={(rssFeeds) => setState((prev) => ({ ...prev, rssFeeds }))}
              onChangeGlobalApproval={(rssGlobalApproval) =>
                setState((prev) => ({ ...prev, rssGlobalApproval }))
              }
              onSync={syncRssFeeds}
            />
          )}

          {section === 'weather' && (
            <WeatherManager
              config={state.weather}
              onChange={(weather) => setState((prev) => ({ ...prev, weather }))}
            />
          )}

          {section === 'pwa' && (
            <PwaCreator
              pwa={state.pwa}
              onChange={(pwa) => setState((prev) => ({ ...prev, pwa }))}
            />
          )}

          {section === 'requests' && (
            <div className="space-y-5">
              <div>
                <h2 className="text-xl font-extrabold text-slate-900">Pedidos Musicais</h2>
                <p className="text-sm text-slate-500">
                  Mensagens enviadas pelo botão flutuante "Peça a sua música".
                </p>
              </div>
              <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
                {state.songRequests.length === 0 ? (
                  <div className="p-8 text-center text-sm text-slate-500">
                    Ainda não há pedidos musicais.
                  </div>
                ) : (
                  <ul className="divide-y divide-slate-100">
                    {state.songRequests.map((req) => (
                      <li
                        key={req.id}
                        className="flex flex-wrap items-center justify-between gap-3 p-4"
                      >
                        <div>
                          <p className="text-sm font-bold text-slate-900">
                            {req.songTitle}{' '}
                            <span className="font-normal text-slate-500">
                              — {req.listenerName}
                            </span>
                          </p>
                          {req.message && (
                            <p className="mt-0.5 text-xs text-slate-600">{req.message}</p>
                          )}
                          <p className="mt-0.5 text-[11px] text-slate-400 tabular-nums">
                            {req.createdAt} · {req.handled ? 'Atendido' : 'Novo'}
                          </p>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              setState((prev) => ({
                                ...prev,
                                songRequests: prev.songRequests.map((r) =>
                                  r.id === req.id ? { ...r, handled: !r.handled } : r
                                ),
                              }))
                            }
                            className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-bold ${
                              req.handled
                                ? 'bg-slate-100 text-slate-600'
                                : 'bg-emerald-600 text-white'
                            }`}
                          >
                            <Check className="h-3.5 w-3.5" />
                            {req.handled ? 'Reabrir' : 'Marcar atendido'}
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setState((prev) => ({
                                ...prev,
                                songRequests: prev.songRequests.filter((r) => r.id !== req.id),
                              }))
                            }
                            className="rounded p-1.5 text-rose-600 hover:bg-rose-50"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          )}

          {section === 'contacts' && (
            <ContactMessagesManager
              radio={state.radio}
              messages={state.contactMessages}
              onChangeRadio={(radio) => setState((prev) => ({ ...prev, radio }))}
              onChangeMessages={(contactMessages) =>
                setState((prev) => ({ ...prev, contactMessages }))
              }
            />
          )}

          {section === 'php_export' && <PhpExportPanel />}
        </main>
      </div>
    </div>
  );
};
