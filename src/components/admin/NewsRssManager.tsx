import React, { useMemo, useState } from 'react';
import {
  Check,
  Plus,
  RefreshCw,
  Star,
  Trash2,
} from 'lucide-react';
import { NEWS_CATEGORIES } from '../../data/defaultState';
import type { RssSyncSummary } from '../../hooks/useCmsStore';
import type { NewsArticle, NewsStatus, RssFeed } from '../../types/cms';

interface NewsRssManagerProps {
  news: NewsArticle[];
  feeds: RssFeed[];
  globalApproval: boolean;
  syncing: boolean;
  onChangeNews: (next: NewsArticle[]) => void;
  onChangeFeeds: (next: RssFeed[]) => void;
  onChangeGlobalApproval: (value: boolean) => void;
  onSync: (feedId?: string) => Promise<RssSyncSummary>;
}

export const NewsRssManager: React.FC<NewsRssManagerProps> = ({
  news,
  feeds,
  globalApproval,
  syncing,
  onChangeNews,
  onChangeFeeds,
  onChangeGlobalApproval,
  onSync,
}) => {
  const [tab, setTab] = useState<'feeds' | 'articles' | 'pending'>('feeds');
  const [syncMessage, setSyncMessage] = useState<string | null>(null);
  const [catFilter, setCatFilter] = useState('Todas');

  // New RSS Feed form
  const [feedName, setFeedName] = useState('');
  const [feedUrl, setFeedUrl] = useState('');
  const [feedCat, setFeedCat] = useState('Atualidade');
  const [feedInterval, setFeedInterval] = useState(15);
  const [feedAuto, setFeedAuto] = useState(true);
  const [feedApproval, setFeedApproval] = useState(false);

  const availableCategories = useMemo(() => {
    const set = new Set<string>(NEWS_CATEGORIES);
    news.forEach((n) => {
      if (n.category?.trim()) set.add(n.category.trim());
    });
    return Array.from(set);
  }, [news]);

  const pendingCount = useMemo(
    () => news.filter((n) => n.status === 'pending').length,
    [news]
  );

  const visibleArticles = useMemo(() => {
    const base =
      tab === 'pending' ? news.filter((n) => n.status === 'pending') : news;
    return base.filter((n) => (catFilter === 'Todas' ? true : n.category === catFilter));
  }, [news, tab, catFilter]);

  const handleAddFeed = (e: React.FormEvent) => {
    e.preventDefault();
    if (!feedName.trim() || !feedUrl.trim()) return;
    const item: RssFeed = {
      id: `feed-${Date.now()}`,
      name: feedName.trim(),
      url: feedUrl.trim(),
      category: feedCat,
      autoImport: feedAuto,
      manualApproval: feedApproval,
      intervalMinutes: Math.max(5, Number(feedInterval) || 15),
      active: true,
      lastSyncAt: null,
      lastInserted: 0,
      lastSkipped: 0,
      lastError: null,
    };
    onChangeFeeds([item, ...feeds]);
    setFeedName('');
    setFeedUrl('');
  };

  const handleRunSync = async (feedId?: string) => {
    setSyncMessage(null);
    const res = await onSync(feedId);
    const parts = [
      `${res.inserted} novas importadas`,
      `${res.skipped} duplicadas ignoradas`,
    ];
    if (res.errors.length > 0) parts.push(`${res.errors.length} feed(s) com aviso`);
    setSyncMessage(parts.join(' · '));
  };

  const setArticleStatus = (id: string, status: NewsStatus) => {
    onChangeNews(news.map((n) => (n.id === id ? { ...n, status } : n)));
  };

  const setFeatured = (id: string) => {
    onChangeNews(
      news.map((n) => ({
        ...n,
        isFeatured: n.id === id,
        status: n.id === id ? 'published' : n.status,
      }))
    );
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-extrabold text-slate-900">Notícias e Feeds RSS</h2>
          <p className="text-sm text-slate-500">
            Todas as notícias do site são importadas automaticamente dos feeds RSS configurados (com as respetivas categorias e prevenção de duplicados).
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => handleRunSync()}
            disabled={syncing}
            className="inline-flex items-center gap-2 rounded-lg bg-[#C81E1E] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#9B1C1C] disabled:opacity-60"
          >
            <RefreshCw className={`h-4 w-4 ${syncing ? 'animate-spin' : ''}`} />
            {syncing ? 'A importar...' : 'Importar RSS agora'}
          </button>
        </div>
      </div>

      {syncMessage && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm font-semibold text-emerald-800">
          Sincronização concluída: {syncMessage}
        </div>
      )}

      {/* Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-lg bg-slate-200/70 p-1">
          {[
            { id: 'feeds' as const, label: `Feeds RSS (${feeds.length})` },
            { id: 'articles' as const, label: `Notícias (${news.length})` },
            { id: 'pending' as const, label: `Por aprovar (${pendingCount})` },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`rounded-md px-3.5 py-1.5 text-xs font-bold transition whitespace-nowrap ${
                tab === t.id ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-slate-700">
          <input
            type="checkbox"
            checked={globalApproval}
            onChange={(e) => onChangeGlobalApproval(e.target.checked)}
            className="h-4 w-4 rounded border-slate-300"
          />
          Exigir aprovação manual global em todos os feeds
        </label>
      </div>

      {tab === 'feeds' ? (
        <div className="space-y-5">
          <form onSubmit={handleAddFeed} className="rounded-xl border border-slate-200 bg-white p-5">
            <h3 className="text-sm font-bold text-slate-900">Adicionar novo feed RSS</h3>
            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <input
                required
                value={feedName}
                onChange={(e) => setFeedName(e.target.value)}
                placeholder="Nome (ex: Público)"
                className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
              <input
                required
                type="url"
                value={feedUrl}
                onChange={(e) => setFeedUrl(e.target.value)}
                placeholder="https://exemplo.pt/rss"
                className="rounded-lg border border-slate-200 px-3 py-2 text-sm lg:col-span-2"
              />
              <select
                value={feedCat}
                onChange={(e) => setFeedCat(e.target.value)}
                title="Categoria padrão (usada apenas se o feed não indicar categoria)"
                className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
              >
                {availableCategories.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <p className="mt-2 text-[11px] text-slate-500">
              As categorias vindas do próprio feed RSS são importadas automaticamente; o seletor acima serve apenas como categoria padrão caso algum item não traga categoria.
            </p>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-4 text-xs font-semibold text-slate-700">
                <label className="inline-flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={feedAuto}
                    onChange={(e) => setFeedAuto(e.target.checked)}
                    className="h-4 w-4 rounded"
                  />
                  Importação automática
                </label>
                <label className="inline-flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={feedApproval}
                    onChange={(e) => setFeedApproval(e.target.checked)}
                    className="h-4 w-4 rounded"
                  />
                  Aprovação manual
                </label>
                <label className="inline-flex items-center gap-1.5">
                  Intervalo (min):
                  <input
                    type="number"
                    min={5}
                    max={120}
                    value={feedInterval}
                    onChange={(e) => setFeedInterval(Number(e.target.value))}
                    className="w-16 rounded border border-slate-200 px-2 py-1 text-xs tabular-nums"
                  />
                </label>
              </div>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#0C1421] px-4 py-2 text-xs font-bold text-white hover:bg-[#162135]"
              >
                <Plus className="h-3.5 w-3.5" />
                Adicionar feed
              </button>
            </div>
          </form>

          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
            <ul className="divide-y divide-slate-100">
              {feeds.map((feed) => (
                <li
                  key={feed.id}
                  className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-slate-900">
                      {feed.name}{' '}
                      <span className="font-normal text-slate-500">· {feed.category}</span>
                    </p>
                    <p className="truncate text-xs text-slate-500">{feed.url}</p>
                    <p className="mt-1 text-[11px] text-slate-500 tabular-nums">
                      {feed.autoImport ? `Auto ${feed.intervalMinutes} min` : 'Manual'}
                      {' · '}
                      {feed.manualApproval || globalApproval
                        ? 'Requer aprovação'
                        : 'Publicação automática'}
                      {feed.lastSyncAt
                        ? ` · Última: ${feed.lastSyncAt} (+${feed.lastInserted} / ${feed.lastSkipped} dup.)`
                        : ''}
                    </p>
                    {feed.lastError && (
                      <p className="mt-1 text-xs font-medium text-amber-700">
                        Aviso: {feed.lastError}
                      </p>
                    )}
                  </div>
                  <div className="flex shrink-0 flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleRunSync(feed.id)}
                      disabled={syncing}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                      Sincronizar
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onChangeFeeds(
                          feeds.map((f) =>
                            f.id === feed.id ? { ...f, manualApproval: !f.manualApproval } : f
                          )
                        )
                      }
                      className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      {feed.manualApproval ? 'Aprov.: Manual' : 'Aprov.: Auto'}
                    </button>
                    <button
                      type="button"
                      onClick={() => onChangeFeeds(feeds.filter((f) => f.id !== feed.id))}
                      className="rounded p-1.5 text-rose-600 hover:bg-rose-50"
                      title="Eliminar feed"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {['Todas', ...availableCategories].map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setCatFilter(c)}
                className={`rounded-lg px-3 py-1 text-xs font-semibold ${
                  catFilter === c
                    ? 'bg-[#0C1421] text-white'
                    : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}
              >
                {c}
              </button>
            ))}
          </div>

          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
            {visibleArticles.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">
                {tab === 'pending'
                  ? 'Nenhuma notícia a aguardar aprovação manual.'
                  : 'Nenhuma notícia nesta categoria.'}
              </div>
            ) : (
              <ul className="divide-y divide-slate-100">
                {visibleArticles.map((n) => (
                  <li
                    key={n.id}
                    className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-slate-500">
                        {n.category} · {n.sourceName} · {n.publishedAt}
                        {' · '}
                        <span
                          className={
                            n.status === 'published'
                              ? 'text-emerald-700'
                              : n.status === 'pending'
                                ? 'text-amber-700'
                                : 'text-rose-700'
                          }
                        >
                          {n.status === 'published'
                            ? 'Publicada'
                            : n.status === 'pending'
                              ? 'Pendente'
                              : 'Rejeitada'}
                        </span>
                      </p>
                      <p className="mt-0.5 text-sm font-bold text-slate-900">{n.title}</p>
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5">
                      {n.status !== 'published' && (
                        <button
                          type="button"
                          onClick={() => setArticleStatus(n.id, 'published')}
                          className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-xs font-bold text-white hover:bg-emerald-700"
                        >
                          <Check className="h-3.5 w-3.5" />
                          Aprovar
                        </button>
                      )}
                      {n.status === 'pending' && (
                        <button
                          type="button"
                          onClick={() => setArticleStatus(n.id, 'rejected')}
                          className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                        >
                          Rejeitar
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setFeatured(n.id)}
                        title="Definir como DESTAQUE principal"
                        className={`rounded p-1.5 ${
                          n.isFeatured
                            ? 'bg-amber-100 text-amber-700'
                            : 'text-slate-400 hover:bg-slate-100 hover:text-amber-600'
                        }`}
                      >
                        <Star className={`h-4 w-4 ${n.isFeatured ? 'fill-amber-500' : ''}`} />
                      </button>
                      <button
                        type="button"
                        onClick={() => onChangeNews(news.filter((x) => x.id !== n.id))}
                        className="rounded p-1.5 text-rose-600 hover:bg-rose-50"
                        title="Eliminar notícia"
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

    </div>
  );
};
