import React, { useState } from 'react';
import { ArrowDown, ArrowUp, GripVertical, Eye, EyeOff } from 'lucide-react';
import { NEWS_CATEGORIES } from '../../data/defaultState';
import type { HomeBlock, RadioConfig } from '../../types/cms';

interface HomeBlocksManagerProps {
  blocks: HomeBlock[];
  radio: RadioConfig;
  categories?: string[];
  onChangeBlocks: (next: HomeBlock[]) => void;
  onChangeRadio: (next: RadioConfig) => void;
}

export const HomeBlocksManager: React.FC<HomeBlocksManagerProps> = ({
  blocks,
  radio,
  categories,
  onChangeBlocks,
  onChangeRadio,
}) => {
  const [dragId, setDragId] = useState<string | null>(null);
  const sorted = [...blocks].sort((a, b) => a.order - b.order);
  const allCategories = Array.from(new Set([...(categories || []), ...NEWS_CATEGORIES]));

  const handleDrop = (targetId: string) => {
    if (!dragId || dragId === targetId) return;
    const next = [...sorted];
    const fromIdx = next.findIndex((b) => b.id === dragId);
    const toIdx = next.findIndex((b) => b.id === targetId);
    if (fromIdx < 0 || toIdx < 0) return;
    const [moved] = next.splice(fromIdx, 1);
    next.splice(toIdx, 0, moved);
    onChangeBlocks(next.map((b, i) => ({ ...b, order: i })));
    setDragId(null);
  };

  const moveBlock = (id: string, dir: -1 | 1) => {
    const next = [...sorted];
    const idx = next.findIndex((b) => b.id === id);
    const swap = idx + dir;
    if (idx < 0 || swap < 0 || swap >= next.length) return;
    [next[idx], next[swap]] = [next[swap], next[idx]];
    onChangeBlocks(next.map((b, i) => ({ ...b, order: i })));
  };

  const updateBlock = (id: string, patch: Partial<HomeBlock>) => {
    onChangeBlocks(blocks.map((b) => (b.id === id ? { ...b, ...patch } : b)));
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-extrabold text-slate-900">Blocos da Página Inicial e Emissão</h2>
        <p className="text-sm text-slate-500">
          Reordene os blocos da capa por Drag & Drop, ative ou oculte secções e ajuste a emissão em direto.
        </p>
      </div>

      {/* Drag & Drop Homepage Blocks */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="border-b border-slate-100 bg-slate-50 px-5 py-3 text-xs font-semibold text-slate-600">
          Ordem dos blocos na coluna principal
        </div>
        <div className="divide-y divide-slate-100">
          {sorted.map((block) => (
            <div
              key={block.id}
              draggable
              onDragStart={() => setDragId(block.id)}
              onDragEnd={() => setDragId(null)}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                handleDrop(block.id);
              }}
              className={`flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between ${
                dragId === block.id ? 'opacity-40' : ''
              } ${block.enabled ? 'bg-white' : 'bg-slate-50/70'}`}
            >
              <div className="flex flex-1 items-start gap-3">
                <GripVertical className="mt-2 h-4 w-4 shrink-0 cursor-grab text-slate-400" />
                <div className="grid flex-1 grid-cols-1 gap-2 sm:grid-cols-2">
                  <input
                    value={block.title}
                    onChange={(e) => updateBlock(block.id, { title: e.target.value })}
                    className="rounded-lg border border-slate-200 px-3 py-1.5 text-sm font-bold text-slate-900 focus:border-[#0C1421] focus:outline-none"
                  />
                  <input
                    value={block.subtitle}
                    onChange={(e) => updateBlock(block.id, { subtitle: e.target.value })}
                    className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs text-slate-600 focus:border-[#0C1421] focus:outline-none"
                  />
                  {block.type === 'category_news' && (
                    <select
                      value={block.targetCategory || 'Todas'}
                      onChange={(e) => updateBlock(block.id, { targetCategory: e.target.value })}
                      className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs text-slate-700"
                    >
                      <option value="Todas">Todas as categorias</option>
                      {allCategories.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-1.5 pl-7 sm:pl-0">
                <button
                  type="button"
                  onClick={() => moveBlock(block.id, -1)}
                  className="rounded p-1.5 text-slate-500 hover:bg-slate-100"
                  title="Subir"
                >
                  <ArrowUp className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => moveBlock(block.id, 1)}
                  className="rounded p-1.5 text-slate-500 hover:bg-slate-100"
                  title="Descer"
                >
                  <ArrowDown className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => updateBlock(block.id, { enabled: !block.enabled })}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                    block.enabled
                      ? 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                      : 'bg-slate-200 text-slate-600 hover:bg-slate-300'
                  }`}
                >
                  {block.enabled ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                  {block.enabled ? 'Ativo' : 'Oculto'}
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Radio Identity, Logo, Stream & Ticker Settings */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-5">
        <div>
          <h3 className="text-base font-extrabold text-slate-900">
            Identidade do Site, Logótipo, Streaming e Ticker
          </h3>
          <p className="text-xs text-slate-500">
            Altere o nome do site, carregue um novo logótipo, configure o URL de streaming e ajuste a velocidade das Últimas Notícias.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="text-xs font-semibold text-slate-600">Nome do site / rádio</label>
            <input
              value={radio.stationName}
              onChange={(e) => onChangeRadio({ ...radio, stationName: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-slate-600">URL do Streaming (MP3 / AAC)</label>
            <input
              value={radio.streamUrl}
              onChange={(e) => onChangeRadio({ ...radio, streamUrl: e.target.value })}
              placeholder="https://servidor-da-radio/stream"
              className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
          </div>

          <div className="sm:col-span-2 grid grid-cols-1 gap-3 rounded-lg border border-slate-100 bg-slate-50 p-3.5 sm:grid-cols-2">
            <div>
              <label className="text-xs font-semibold text-slate-600">URL do Logótipo (opcional)</label>
              <input
                value={radio.logoUrl || ''}
                onChange={(e) => onChangeRadio({ ...radio, logoUrl: e.target.value })}
                placeholder="https://... ou envie uma imagem ao lado"
                className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-600">Carregar Logótipo do computador</label>
              <div className="mt-1 flex items-center gap-2">
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    const reader = new FileReader();
                    reader.onload = () => {
                      if (typeof reader.result === 'string') {
                        onChangeRadio({ ...radio, logoUrl: reader.result });
                      }
                    };
                    reader.readAsDataURL(file);
                  }}
                  className="block w-full text-xs text-slate-600 file:mr-2 file:rounded-md file:border-0 file:bg-[#0C1421] file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-white hover:file:bg-[#162135]"
                />
                {radio.logoUrl && (
                  <button
                    type="button"
                    onClick={() => onChangeRadio({ ...radio, logoUrl: '' })}
                    className="shrink-0 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                  >
                    Repor
                  </button>
                )}
              </div>
            </div>
          </div>

          <div>
            <label className="text-xs font-semibold text-slate-600">Etiqueta da barra de notícias</label>
            <input
              value={radio.tickerLabel || 'ÚLTIMAS NOTÍCIAS'}
              onChange={(e) => onChangeRadio({ ...radio, tickerLabel: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-slate-600">
                Velocidade das notícias (constante)
              </label>
              <span className="text-xs font-bold text-[#C81E1E] tabular-nums">
                {radio.tickerPxPerSec || 22} px/s
              </span>
            </div>
            <input
              type="range"
              min={12}
              max={75}
              step={2}
              value={radio.tickerPxPerSec || 22}
              onChange={(e) =>
                onChangeRadio({ ...radio, tickerPxPerSec: Number(e.target.value) })
              }
              className="mt-2 w-full accent-[#C81E1E]"
            />
            <div className="mt-1 flex flex-wrap gap-1.5">
              {[
                { label: 'Muito lento', v: 15 },
                { label: 'Lento', v: 22 },
                { label: 'Normal', v: 36 },
                { label: 'Rápido', v: 55 },
              ].map((preset) => (
                <button
                  key={preset.v}
                  type="button"
                  onClick={() => onChangeRadio({ ...radio, tickerPxPerSec: preset.v })}
                  className={`rounded px-2 py-0.5 text-[11px] font-semibold transition ${
                    (radio.tickerPxPerSec || 22) === preset.v
                      ? 'bg-[#0C1421] text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="text-xs font-semibold text-slate-600">Programa no ar</label>
            <input
              value={radio.showTitle}
              onChange={(e) => onChangeRadio({ ...radio, showTitle: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-slate-600">Locutor</label>
            <input
              value={radio.showHost}
              onChange={(e) => onChangeRadio({ ...radio, showHost: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-slate-600">Horário</label>
            <input
              value={radio.showHours}
              onChange={(e) => onChangeRadio({ ...radio, showHours: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-slate-600">Link do Messenger</label>
            <input
              value={radio.messengerUrl}
              onChange={(e) => onChangeRadio({ ...radio, messengerUrl: e.target.value })}
              placeholder="https://m.me/suaradio"
              className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="text-xs font-semibold text-slate-600">
              Email de destino do formulário de contactos
            </label>
            <input
              type="email"
              value={radio.contactEmail || ''}
              onChange={(e) => onChangeRadio({ ...radio, contactEmail: e.target.value })}
              placeholder="estudio@radioportugalsarthe.fr"
              className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
          </div>
        </div>
      </div>

      {/* Social Networks Settings */}
      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <h3 className="text-base font-extrabold text-slate-900">Redes Sociais</h3>
        <p className="text-xs text-slate-500">
          Adicione os links das suas redes sociais. Os ícones aparecem automaticamente no portal para os campos preenchidos.
        </p>
        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {[
            { key: 'facebook' as const, label: 'Facebook', placeholder: 'https://facebook.com/suaradio' },
            { key: 'instagram' as const, label: 'Instagram', placeholder: 'https://instagram.com/suaradio' },
            { key: 'youtube' as const, label: 'YouTube', placeholder: 'https://youtube.com/@suaradio' },
            { key: 'tiktok' as const, label: 'TikTok', placeholder: 'https://tiktok.com/@suaradio' },
            { key: 'twitter' as const, label: 'X / Twitter', placeholder: 'https://x.com/suaradio' },
            { key: 'whatsapp' as const, label: 'WhatsApp', placeholder: 'https://wa.me/33600000000' },
          ].map((soc) => (
            <div key={soc.key}>
              <label className="text-xs font-semibold text-slate-600">{soc.label}</label>
              <input
                type="url"
                value={radio.socialLinks?.[soc.key] || ''}
                onChange={(e) =>
                  onChangeRadio({
                    ...radio,
                    socialLinks: {
                      ...radio.socialLinks,
                      [soc.key]: e.target.value,
                    },
                  })
                }
                placeholder={soc.placeholder}
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
