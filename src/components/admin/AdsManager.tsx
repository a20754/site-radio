import React, { useState } from 'react';
import { Eye, EyeOff, Plus, Trash2 } from 'lucide-react';
import type { AdBanner } from '../../types/cms';

interface AdsManagerProps {
  ads: AdBanner[];
  onChange: (next: AdBanner[]) => void;
}

export const AdsManager: React.FC<AdsManagerProps> = ({ ads, onChange }) => {
  const [name, setName] = useState('');
  const [label, setLabel] = useState('PUBLICIDADE');
  const [advertiser, setAdvertiser] = useState('');
  const [slot, setSlot] = useState<'sidebar' | 'inline'>('sidebar');
  const [bgColor, setBgColor] = useState('#C81E1E');
  const [imageUrl, setImageUrl] = useState('');
  const [targetUrl, setTargetUrl] = useState('');

  const [uploadError, setUploadError] = useState<string | null>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setUploadError(null);
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setUploadError('Selecione apenas ficheiros de imagem.');
      return;
    }
    if (file.size > 2_000_000) {
      setUploadError('A imagem deve ter no máximo 2 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setImageUrl(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const addAd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const ad: AdBanner = {
      id: `ad-${Date.now()}`,
      name: name.trim(),
      label: label.trim() || name.trim().toUpperCase(),
      advertiser: advertiser.trim() || name.trim(),
      slot,
      bgColor,
      imageUrl: imageUrl.trim(),
      targetUrl: targetUrl.trim(),
      active: true,
      clicks: 0,
    };
    onChange([ad, ...ads]);
    setName('');
    setLabel('PUBLICIDADE');
    setAdvertiser('');
    setImageUrl('');
    setTargetUrl('');
    setUploadError(null);
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-extrabold text-slate-900">Parceiros e Publicidade</h2>
        <p className="text-sm text-slate-500">
          Todos os itens ativos em <strong>Coluna direita</strong> aparecem automaticamente no carrossel de imagens dos parceiros no site.
        </p>
      </div>

      <form onSubmit={addAd} className="rounded-xl border border-slate-200 bg-white p-5">
        <h3 className="text-sm font-bold text-slate-900">Novo parceiro / anúncio</h3>
        <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <input
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Nome do parceiro ou anúncio"
            className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
          />
          <input
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            placeholder="Texto alternativo (se sem imagem)"
            className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
          />
          <input
            value={advertiser}
            onChange={(e) => setAdvertiser(e.target.value)}
            placeholder="Entidade / Anunciante"
            className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
          />
          <select
            value={slot}
            onChange={(e) => setSlot(e.target.value as 'sidebar' | 'inline')}
            className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
          >
            <option value="sidebar">Carrossel de parceiros (Coluna direita)</option>
            <option value="inline">Banner horizontal</option>
          </select>
          <input
            value={targetUrl}
            onChange={(e) => setTargetUrl(e.target.value)}
            placeholder="Link de destino (https://...)"
            className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
          />
          <div className="flex items-center gap-2">
            <input
              type="color"
              value={bgColor}
              onChange={(e) => setBgColor(e.target.value)}
              className="h-9 w-12 cursor-pointer rounded border border-slate-200"
              title="Cor de fundo caso não envie imagem"
            />
            <input
              value={imageUrl.startsWith('data:') ? '' : imageUrl}
              onChange={(e) => setImageUrl(e.target.value)}
              placeholder={imageUrl.startsWith('data:') ? 'Imagem carregada' : 'URL da imagem do parceiro'}
              className="flex-1 rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
          </div>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100">
            <span>Carregar imagem do computador</span>
            <input type="file" accept="image/*" onChange={handleFileChange} className="sr-only" />
          </label>
          {imageUrl && (
            <button
              type="button"
              onClick={() => setImageUrl('')}
              className="text-xs font-semibold text-rose-600 hover:underline"
            >
              Remover imagem
            </button>
          )}
          {uploadError && <span className="text-xs font-semibold text-rose-600">{uploadError}</span>}
        </div>
        <button
          type="submit"
          className="mt-4 inline-flex items-center gap-2 rounded-lg bg-[#0C1421] px-4 py-2 text-sm font-semibold text-white hover:bg-[#162135]"
        >
          <Plus className="h-4 w-4" />
          Adicionar ao carrossel
        </button>
      </form>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {ads.map((ad) => (
          <div
            key={ad.id}
            className="overflow-hidden rounded-xl border border-slate-200 bg-white"
          >
            <div
              className="relative flex h-28 items-center justify-center px-4 text-center text-white"
              style={{ backgroundColor: ad.imageUrl ? '#FFFFFF' : ad.bgColor }}
            >
              {ad.imageUrl ? (
                <img
                  src={ad.imageUrl}
                  alt={ad.name || ad.label}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-contain p-2"
                />
              ) : (
                <span className="text-xl font-medium uppercase">{ad.label}</span>
              )}
            </div>
            <div className="flex items-center justify-between gap-3 p-4">
              <div className="min-w-0">
                <p className="truncate text-sm font-bold text-slate-900">{ad.name}</p>
                <p className="text-xs text-slate-500 tabular-nums">
                  {ad.slot === 'sidebar' ? 'Coluna direita' : 'Banner horizontal'} · {ad.clicks} cliques
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    onChange(ads.map((a) => (a.id === ad.id ? { ...a, active: !a.active } : a)))
                  }
                  className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-bold ${
                    ad.active ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-200 text-slate-600'
                  }`}
                >
                  {ad.active ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                  {ad.active ? 'Ativo' : 'Pausado'}
                </button>
                <button
                  type="button"
                  onClick={() => onChange(ads.filter((a) => a.id !== ad.id))}
                  className="rounded p-1.5 text-rose-600 hover:bg-rose-50"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
