import React, { useState } from 'react';
import { ArrowDown, ArrowUp, Image as ImageIcon, Plus, Trash2, Upload } from 'lucide-react';
import type { PhotoItem } from '../../types/cms';

interface PhotosManagerProps {
  photos: PhotoItem[];
  onChange: (next: PhotoItem[]) => void;
}

export const PhotosManager: React.FC<PhotosManagerProps> = ({ photos, onChange }) => {
  const [title, setTitle] = useState('');
  const [caption, setCaption] = useState('');
  const [category, setCategory] = useState('Eventos');
  const [imageUrl, setImageUrl] = useState('');
  const [uploadError, setUploadError] = useState<string | null>(null);

  const sorted = [...photos].sort((a, b) => a.order - b.order);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setUploadError(null);
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setUploadError('Selecione apenas ficheiros de imagem (JPG, PNG, WebP ou GIF).');
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setUploadError('A imagem excede o limite de 2 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setImageUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    setUploadError(null);
    const trimmedUrl = imageUrl.trim();
    if (!title.trim() || !trimmedUrl) {
      setUploadError('Indique o título e carregue ou cole o URL da foto.');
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

    const item: PhotoItem = {
      id: `photo-${Date.now()}`,
      title: title.trim(),
      caption: caption.trim(),
      category: category.trim() || 'Geral',
      imageUrl: trimmedUrl,
      order: photos.length,
      createdAt,
    };
    onChange([...photos, item]);
    setTitle('');
    setCaption('');
    setImageUrl('');
  };

  const movePhoto = (id: string, dir: -1 | 1) => {
    const next = [...sorted];
    const idx = next.findIndex((p) => p.id === id);
    const swap = idx + dir;
    if (idx < 0 || swap < 0 || swap >= next.length) return;
    [next[idx], next[swap]] = [next[swap], next[idx]];
    onChange(next.map((p, i) => ({ ...p, order: i })));
  };

  const removePhoto = (id: string) => {
    onChange(sorted.filter((p) => p.id !== id).map((p, i) => ({ ...p, order: i })));
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-extrabold text-slate-900">Galeria de Fotos</h2>
        <p className="text-sm text-slate-500">
          Adicione fotografias do estúdio, eventos e comunidade. Todas aparecem automaticamente na página <strong>Fotos</strong> do menu.
        </p>
      </div>

      <form onSubmit={handleAdd} className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
        <h3 className="text-sm font-bold text-slate-900">Adicionar nova foto</h3>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="text-xs font-semibold text-slate-600">Título da foto</label>
            <input
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Ex: Festa da Comunidade em Le Mans"
              className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-[#0C1421] focus:outline-none"
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-slate-600">Categoria / Álbum</label>
            <input
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              placeholder="Ex: Estúdio, Eventos, Comunidade"
              className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-[#0C1421] focus:outline-none"
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-slate-600">URL da imagem</label>
            <input
              value={imageUrl.startsWith('data:') ? '' : imageUrl}
              onChange={(e) => setImageUrl(e.target.value)}
              placeholder="https://... ou carregue do computador"
              className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-[#0C1421] focus:outline-none"
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-slate-600">Carregar foto (máx. 2 MB)</label>
            <label className="mt-1 flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-slate-300 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100">
              <Upload className="h-3.5 w-3.5" />
              <span>{imageUrl.startsWith('data:') ? 'Imagem carregada!' : 'Escolher ficheiro'}</span>
              <input type="file" accept="image/*" onChange={handleFileChange} className="hidden" />
            </label>
          </div>
          <div className="sm:col-span-2">
            <label className="text-xs font-semibold text-slate-600">Legenda (opcional)</label>
            <input
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              placeholder="Breve descrição exibida na galeria e no modo ampliado"
              className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-[#0C1421] focus:outline-none"
            />
          </div>
        </div>

        {imageUrl && (
          <div className="flex items-center gap-3 rounded-lg border border-slate-100 bg-slate-50 p-2.5">
            <img
              src={imageUrl}
              alt="Pré-visualização"
              className="h-16 w-24 rounded-md object-cover bg-white"
            />
            <span className="text-xs font-medium text-slate-600">Pré-visualização pronta a publicar</span>
            <button
              type="button"
              onClick={() => setImageUrl('')}
              className="ml-auto text-xs font-semibold text-rose-600 hover:underline"
            >
              Limpar
            </button>
          </div>
        )}

        {uploadError && <p className="text-xs font-semibold text-rose-600">{uploadError}</p>}

        <button
          type="submit"
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#0C1421] px-4 py-2 text-sm font-bold text-white hover:bg-[#162135]"
        >
          <Plus className="h-4 w-4" />
          Adicionar à Galeria
        </button>
      </form>

      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-900">
            Fotos publicadas ({sorted.length})
          </h3>
        </div>
        {sorted.length === 0 ? (
          <div className="rounded-lg border border-dashed border-slate-200 bg-slate-50 p-8 text-center text-sm text-slate-500">
            <ImageIcon className="mx-auto mb-2 h-8 w-8 text-slate-400" />
            Ainda não foram inseridas fotografias.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {sorted.map((photo) => (
              <div
                key={photo.id}
                className="overflow-hidden rounded-xl border border-slate-200 bg-white"
              >
                <img
                  src={photo.imageUrl}
                  alt={photo.title}
                  className="h-40 w-full object-cover bg-slate-100"
                />
                <div className="p-3">
                  <p className="text-[10px] font-extrabold tracking-wide text-[#C81E1E] uppercase">
                    {photo.category}
                  </p>
                  <p className="truncate text-sm font-bold text-slate-900">{photo.title}</p>
                  {photo.caption && (
                    <p className="mt-0.5 line-clamp-2 text-xs text-slate-500">{photo.caption}</p>
                  )}
                  <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2">
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => movePhoto(photo.id, -1)}
                        className="rounded p-1 text-slate-500 hover:bg-slate-100"
                        title="Mover para trás"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => movePhoto(photo.id, 1)}
                        className="rounded p-1 text-slate-500 hover:bg-slate-100"
                        title="Mover para a frente"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => removePhoto(photo.id)}
                      className="inline-flex items-center gap-1 rounded px-2 py-1 text-xs font-semibold text-rose-600 hover:bg-rose-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Eliminar
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
