import React, { useState } from 'react';
import { ArrowDown, ArrowUp, Eye, EyeOff, Plus, Trash2, Video } from 'lucide-react';
import type { VideoItem } from '../../types/cms';
import { parseVideoEmbed } from '../../utils/videoEmbed';

interface VideosManagerProps {
  videos: VideoItem[];
  onChange: (next: VideoItem[]) => void;
}

export const VideosManager: React.FC<VideosManagerProps> = ({ videos, onChange }) => {
  const [title, setTitle] = useState('');
  const [url, setUrl] = useState('');
  const [description, setDescription] = useState('');
  const [error, setError] = useState<string | null>(null);

  const sorted = [...videos].sort((a, b) => a.order - b.order);
  const previewEmbed = url.trim() ? parseVideoEmbed(url) : null;

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!title.trim() || !url.trim()) {
      setError('Indique o título e o URL do vídeo.');
      return;
    }
    const embed = parseVideoEmbed(url);
    if (!embed) {
      setError('URL inválido. Use links do YouTube, Vimeo, Dailymotion ou ficheiro direto (.mp4 / .webm).');
      return;
    }

    const now = new Date();
    const createdAt = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(
      2,
      '0'
    )}-${String(now.getDate()).padStart(2, '0')} ${String(now.getHours()).padStart(
      2,
      '0'
    )}:${String(now.getMinutes()).padStart(2, '0')}`;

    onChange([
      ...videos,
      {
        id: `vid-${Date.now()}`,
        title: title.trim(),
        description: description.trim(),
        url: url.trim(),
        enabled: true,
        order: videos.length,
        createdAt,
      },
    ]);
    setTitle('');
    setUrl('');
    setDescription('');
  };

  const toggleEnabled = (id: string) => {
    onChange(videos.map((v) => (v.id === id ? { ...v, enabled: !v.enabled } : v)));
  };

  const moveVideo = (id: string, dir: -1 | 1) => {
    const next = [...sorted];
    const idx = next.findIndex((v) => v.id === id);
    const swap = idx + dir;
    if (idx < 0 || swap < 0 || swap >= next.length) return;
    [next[idx], next[swap]] = [next[swap], next[idx]];
    onChange(next.map((v, i) => ({ ...v, order: i })));
  };

  const removeVideo = (id: string) => {
    onChange(sorted.filter((v) => v.id !== id).map((v, i) => ({ ...v, order: i })));
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-extrabold text-slate-900">Vídeos</h2>
        <p className="text-sm text-slate-500">
          Os vídeos ativos são incorporados automaticamente na <strong>página inicial</strong> e na página <strong>Vídeos</strong> do menu.
        </p>
      </div>

      <form onSubmit={handleAdd} className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
        <h3 className="text-sm font-bold text-slate-900">Incorporar novo vídeo</h3>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="text-xs font-semibold text-slate-600">Título</label>
            <input
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Ex: Entrevista em direto no estúdio"
              className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-[#0C1421] focus:outline-none"
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-slate-600">
              URL do vídeo (YouTube, Vimeo, Dailymotion ou .mp4)
            </label>
            <input
              required
              type="url"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://www.youtube.com/watch?v=..."
              className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-[#0C1421] focus:outline-none"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="text-xs font-semibold text-slate-600">Descrição (opcional)</label>
            <input
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Resumo apresentado por baixo do vídeo"
              className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-[#0C1421] focus:outline-none"
            />
          </div>
        </div>

        {previewEmbed && (
          <div className="max-w-md overflow-hidden rounded-xl border border-slate-200 bg-black">
            <div className="aspect-video w-full">
              {previewEmbed.kind === 'iframe' ? (
                <iframe
                  src={previewEmbed.src}
                  title="Pré-visualização do vídeo"
                  className="h-full w-full"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                />
              ) : (
                <video src={previewEmbed.src} controls className="h-full w-full object-cover" />
              )}
            </div>
          </div>
        )}

        {error && <p className="text-xs font-semibold text-rose-600">{error}</p>}

        <button
          type="submit"
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#0C1421] px-4 py-2 text-sm font-bold text-white hover:bg-[#162135]"
        >
          <Plus className="h-4 w-4" />
          Adicionar Vídeo
        </button>
      </form>

      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <h3 className="mb-4 text-sm font-bold text-slate-900">
          Vídeos inseridos ({sorted.length})
        </h3>
        {sorted.length === 0 ? (
          <div className="rounded-lg border border-dashed border-slate-200 bg-slate-50 p-8 text-center text-sm text-slate-500">
            <Video className="mx-auto mb-2 h-8 w-8 text-slate-400" />
            Ainda não foram adicionados vídeos.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {sorted.map((vid) => {
              const embed = parseVideoEmbed(vid.url);
              return (
                <div
                  key={vid.id}
                  className={`overflow-hidden rounded-xl border ${
                    vid.enabled ? 'border-slate-200 bg-white' : 'border-slate-200 bg-slate-50 opacity-75'
                  }`}
                >
                  <div className="aspect-video w-full bg-slate-900">
                    {embed ? (
                      embed.kind === 'iframe' ? (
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
                      )
                    ) : (
                      <div className="flex h-full items-center justify-center text-xs text-slate-300">
                        URL inválido
                      </div>
                    )}
                  </div>
                  <div className="p-3.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold text-slate-900">{vid.title}</p>
                        {vid.description && (
                          <p className="mt-0.5 line-clamp-2 text-xs text-slate-500">
                            {vid.description}
                          </p>
                        )}
                        <p className="mt-1 text-[11px] text-slate-400">
                          {embed?.provider || 'Vídeo'} · {vid.createdAt}
                        </p>
                      </div>
                    </div>
                    <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2">
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => moveVideo(vid.id, -1)}
                          className="rounded p-1 text-slate-500 hover:bg-slate-100"
                          title="Subir"
                        >
                          <ArrowUp className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => moveVideo(vid.id, 1)}
                          className="rounded p-1 text-slate-500 hover:bg-slate-100"
                          title="Descer"
                        >
                          <ArrowDown className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleEnabled(vid.id)}
                          className={`inline-flex items-center gap-1 rounded px-2 py-1 text-xs font-semibold ${
                            vid.enabled
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-slate-200 text-slate-600'
                          }`}
                        >
                          {vid.enabled ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                          {vid.enabled ? 'Visível' : 'Oculto'}
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeVideo(vid.id)}
                        className="inline-flex items-center gap-1 rounded px-2 py-1 text-xs font-semibold text-rose-600 hover:bg-rose-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Eliminar
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
