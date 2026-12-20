import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  CornerDownRight,
  CornerUpLeft,
  Edit3,
  GripVertical,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import type { CmsPage } from '../../types/cms';

interface PagesManagerProps {
  pages: CmsPage[];
  onChange: (nextPages: CmsPage[]) => void;
}

function slugify(input: string): string {
  return input
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export const PagesManager: React.FC<PagesManagerProps> = ({ pages, onChange }) => {
  const [editing, setEditing] = useState<CmsPage | null>(null);
  const [dragId, setDragId] = useState<string | null>(null);
  const [dropTargetId, setDropTargetId] = useState<string | null>(null);
  const [dropMode, setDropMode] = useState<'reorder' | 'nest'>('reorder');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Form fields
  const [title, setTitle] = useState('');
  const [slug, setSlug] = useState('');
  const [parentId, setParentId] = useState<string>('');
  const [excerpt, setExcerpt] = useState('');
  const [content, setContent] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [status, setStatus] = useState<'published' | 'draft'>('published');
  const [showInMenu, setShowInMenu] = useState(true);

  const openNew = () => {
    setEditing({
      id: '',
      parentId: null,
      title: '',
      slug: '',
      excerpt: '',
      content: '',
      imageUrl: '',
      status: 'published',
      showInMenu: true,
      order: pages.length,
      updatedAt: '',
    });
    setTitle('');
    setSlug('');
    setParentId('');
    setExcerpt('');
    setContent('');
    setImageUrl('');
    setStatus('published');
    setShowInMenu(true);
  };

  const openEdit = (page: CmsPage) => {
    setEditing(page);
    setTitle(page.title);
    setSlug(page.slug);
    setParentId(page.parentId || '');
    setExcerpt(page.excerpt);
    setContent(page.content);
    setImageUrl(page.imageUrl);
    setStatus(page.status);
    setShowInMenu(page.showInMenu);
  };

  const saveForm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const cleanSlug = slugify(slug || title) || `pagina-${Date.now()}`;
    const now = new Date().toISOString().slice(0, 16).replace('T', ' ');

    if (editing && editing.id) {
      const updated = pages.map((p) =>
        p.id === editing.id
          ? {
              ...p,
              title: title.trim(),
              slug: cleanSlug,
              parentId: parentId && parentId !== p.id ? parentId : null,
              excerpt: excerpt.trim(),
              content,
              imageUrl: imageUrl.trim(),
              status,
              showInMenu,
              updatedAt: now,
            }
          : p
      );
      onChange(updated);
    } else {
      const newPage: CmsPage = {
        id: `page-${Date.now()}`,
        parentId: parentId || null,
        title: title.trim(),
        slug: cleanSlug,
        excerpt: excerpt.trim(),
        content,
        imageUrl: imageUrl.trim(),
        status,
        showInMenu,
        order: pages.length,
        updatedAt: now,
      };
      onChange([...pages, newPage]);
    }
    setEditing(null);
  };

  const deletePage = (id: string) => {
    const next = pages
      .filter((p) => p.id !== id)
      .map((p) => (p.parentId === id ? { ...p, parentId: null } : p));
    onChange(next);
    setConfirmDeleteId(null);
  };

  // Ordered flat tree for display + drag & drop
  const flattened = useMemo(() => {
    const result: Array<{ page: CmsPage; depth: number }> = [];
    const byParent = new Map<string | null, CmsPage[]>();
    pages.forEach((p) => {
      const key = p.parentId && pages.some((x) => x.id === p.parentId) ? p.parentId : null;
      const list = byParent.get(key) || [];
      list.push(p);
      byParent.set(key, list);
    });
    byParent.forEach((list) => list.sort((a, b) => a.order - b.order));

    const walk = (pid: string | null, depth: number, seen: Set<string>) => {
      const list = byParent.get(pid) || [];
      for (const p of list) {
        if (seen.has(p.id)) continue;
        seen.add(p.id);
        result.push({ page: p, depth });
        walk(p.id, depth + 1, seen);
      }
    };
    walk(null, 0, new Set());
    return result;
  }, [pages]);

  const isDescendant = (possibleChildId: string, ancestorId: string): boolean => {
    let cur = pages.find((p) => p.id === possibleChildId);
    const guard = new Set<string>();
    while (cur?.parentId && !guard.has(cur.id)) {
      guard.add(cur.id);
      if (cur.parentId === ancestorId) return true;
      cur = pages.find((p) => p.id === cur!.parentId);
    }
    return false;
  };

  const handleDrop = (targetId: string, mode: 'reorder' | 'nest') => {
    if (!dragId || dragId === targetId) return;
    if (isDescendant(targetId, dragId)) return;

    const dragged = pages.find((p) => p.id === dragId);
    const target = pages.find((p) => p.id === targetId);
    if (!dragged || !target) return;

    if (mode === 'nest') {
      const siblings = pages.filter((p) => p.parentId === target.id && p.id !== dragged.id);
      const next = pages.map((p) =>
        p.id === dragged.id ? { ...p, parentId: target.id, order: siblings.length } : p
      );
      onChange(next);
    } else {
      const newParentId = target.parentId;
      const siblings = pages
        .filter((p) => p.parentId === newParentId && p.id !== dragged.id)
        .sort((a, b) => a.order - b.order);
      const idx = siblings.findIndex((s) => s.id === target.id);
      siblings.splice(Math.max(0, idx), 0, { ...dragged, parentId: newParentId });
      const orderMap = new Map<string, number>();
      siblings.forEach((s, i) => orderMap.set(s.id, i));

      onChange(
        pages.map((p) => {
          if (p.id === dragged.id) {
            return { ...p, parentId: newParentId, order: orderMap.get(p.id) ?? 0 };
          }
          if (orderMap.has(p.id)) {
            return { ...p, order: orderMap.get(p.id)! };
          }
          return p;
        })
      );
    }
    setDragId(null);
    setDropTargetId(null);
  };

  const moveSibling = (page: CmsPage, dir: -1 | 1) => {
    const siblings = pages
      .filter((p) => p.parentId === page.parentId)
      .sort((a, b) => a.order - b.order);
    const idx = siblings.findIndex((s) => s.id === page.id);
    const swapIdx = idx + dir;
    if (idx < 0 || swapIdx < 0 || swapIdx >= siblings.length) return;
    [siblings[idx], siblings[swapIdx]] = [siblings[swapIdx], siblings[idx]];
    const orderMap = new Map<string, number>();
    siblings.forEach((s, i) => orderMap.set(s.id, i));
    onChange(pages.map((p) => (orderMap.has(p.id) ? { ...p, order: orderMap.get(p.id)! } : p)));
  };

  const indentPage = (page: CmsPage) => {
    const siblings = pages
      .filter((p) => p.parentId === page.parentId)
      .sort((a, b) => a.order - b.order);
    const idx = siblings.findIndex((s) => s.id === page.id);
    if (idx <= 0) return;
    const newParent = siblings[idx - 1];
    onChange(pages.map((p) => (p.id === page.id ? { ...p, parentId: newParent.id, order: 99 } : p)));
  };

  const outdentPage = (page: CmsPage) => {
    if (!page.parentId) return;
    const parent = pages.find((p) => p.id === page.parentId);
    onChange(
      pages.map((p) => (p.id === page.id ? { ...p, parentId: parent?.parentId ?? null } : p))
    );
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-extrabold text-slate-900">Páginas e Subpáginas</h2>
          <p className="text-sm text-slate-500">
            Arraste e largue sobre outra página para criar uma subpágina, ou entre linhas para reordenar.
          </p>
        </div>
        <button
          type="button"
          onClick={openNew}
          className="inline-flex items-center gap-2 rounded-lg bg-[#0C1421] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#162135]"
        >
          <Plus className="h-4 w-4" />
          Nova página
        </button>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        {flattened.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            Nenhuma página criada ainda. Clique em <strong>Nova página</strong> para começar.
          </div>
        ) : (
          <ul className="divide-y divide-slate-100">
            {flattened.map(({ page, depth }) => {
              const isDropTarget = dropTargetId === page.id;
              return (
                <li
                  key={page.id}
                  draggable
                  onDragStart={() => setDragId(page.id)}
                  onDragEnd={() => {
                    setDragId(null);
                    setDropTargetId(null);
                  }}
                  onDragOver={(e) => {
                    e.preventDefault();
                    const rect = e.currentTarget.getBoundingClientRect();
                    const offset = e.clientY - rect.top;
                    setDropTargetId(page.id);
                    setDropMode(offset > rect.height * 0.35 && offset < rect.height * 0.85 ? 'nest' : 'reorder');
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    handleDrop(page.id, dropMode);
                  }}
                  className={`flex flex-wrap items-center justify-between gap-3 px-4 py-3 transition ${
                    dragId === page.id ? 'opacity-40' : ''
                  } ${
                    isDropTarget && dropMode === 'nest'
                      ? 'bg-indigo-50 ring-2 ring-inset ring-indigo-500'
                      : isDropTarget && dropMode === 'reorder'
                        ? 'border-t-2 border-t-[#C81E1E]'
                        : 'hover:bg-slate-50'
                  }`}
                >
                  <div
                    className="flex min-w-0 flex-1 items-center gap-3"
                    style={{ paddingLeft: `${Math.min(depth, 4) * 26}px` }}
                  >
                    <GripVertical className="h-4 w-4 shrink-0 cursor-grab text-slate-400 active:cursor-grabbing" />
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2 text-sm font-bold text-slate-900">
                        <span>{page.title}</span>
                        <span className="text-xs font-normal text-slate-400">/{page.slug}</span>
                      </div>
                      <p className="text-xs text-slate-500">
                        {page.status === 'published' ? 'Publicada' : 'Rascunho'}
                        {' · '}
                        {page.showInMenu ? 'Visível no menu' : 'Oculta no menu'}
                        {depth > 0 ? ' · Subpágina' : ''}
                      </p>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      onClick={() => moveSibling(page, -1)}
                      title="Mover para cima"
                      className="rounded p-1.5 text-slate-500 hover:bg-slate-200/70 hover:text-slate-900"
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => moveSibling(page, 1)}
                      title="Mover para baixo"
                      className="rounded p-1.5 text-slate-500 hover:bg-slate-200/70 hover:text-slate-900"
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => indentPage(page)}
                      title="Tornar subpágina"
                      className="rounded p-1.5 text-slate-500 hover:bg-slate-200/70 hover:text-slate-900"
                    >
                      <CornerDownRight className="h-3.5 w-3.5" />
                    </button>
                    {page.parentId && (
                      <button
                        type="button"
                        onClick={() => outdentPage(page)}
                        title="Subir nível"
                        className="rounded p-1.5 text-slate-500 hover:bg-slate-200/70 hover:text-slate-900"
                      >
                        <CornerUpLeft className="h-3.5 w-3.5" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => openEdit(page)}
                      title="Editar página"
                      className="rounded p-1.5 text-slate-600 hover:bg-slate-200/70 hover:text-slate-900"
                    >
                      <Edit3 className="h-4 w-4" />
                    </button>
                    {confirmDeleteId === page.id ? (
                      <button
                        type="button"
                        onClick={() => deletePage(page.id)}
                        className="rounded bg-[#C81E1E] px-2 py-1 text-xs font-bold text-white"
                      >
                        Confirmar
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(page.id)}
                        title="Eliminar página"
                        className="rounded p-1.5 text-rose-600 hover:bg-rose-50"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* Create / Edit modal */}
      {editing && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
          onClick={() => setEditing(null)}
        >
          <form
            onSubmit={saveForm}
            onClick={(e) => e.stopPropagation()}
            className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-lg font-extrabold text-slate-900">
                {editing.id ? 'Editar página' : 'Nova página'}
              </h3>
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="rounded p-1.5 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="text-xs font-semibold text-slate-700">Título</label>
                <input
                  required
                  value={title}
                  onChange={(e) => {
                    setTitle(e.target.value);
                    if (!editing.id) setSlug(slugify(e.target.value));
                  }}
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-[#0C1421] focus:outline-none"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-700">Slug (URL)</label>
                <input
                  value={slug}
                  onChange={(e) => setSlug(e.target.value)}
                  placeholder="ex: equipa"
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-[#0C1421] focus:outline-none"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-700">Página pai (opcional)</label>
                <select
                  value={parentId}
                  onChange={(e) => setParentId(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-[#0C1421] focus:outline-none"
                >
                  <option value="">Nenhuma (nível principal)</option>
                  {pages
                    .filter((p) => p.id !== editing.id)
                    .map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.title}
                      </option>
                    ))}
                </select>
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-700">Estado</label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as 'published' | 'draft')}
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-[#0C1421] focus:outline-none"
                >
                  <option value="published">Publicada</option>
                  <option value="draft">Rascunho</option>
                </select>
              </div>
            </div>

            <div className="mt-4">
              <label className="text-xs font-semibold text-slate-700">Resumo curto</label>
              <input
                value={excerpt}
                onChange={(e) => setExcerpt(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-[#0C1421] focus:outline-none"
              />
            </div>

            <div className="mt-4">
              <label className="text-xs font-semibold text-slate-700">Imagem de capa (URL)</label>
              <input
                value={imageUrl}
                onChange={(e) => setImageUrl(e.target.value)}
                placeholder="https://... (opcional)"
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-[#0C1421] focus:outline-none"
              />
            </div>

            <div className="mt-4">
              <label className="text-xs font-semibold text-slate-700">Conteúdo</label>
              <textarea
                rows={6}
                value={content}
                onChange={(e) => setContent(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-[#0C1421] focus:outline-none"
              />
            </div>

            <label className="mt-4 inline-flex items-center gap-2 text-sm font-medium text-slate-700">
              <input
                type="checkbox"
                checked={showInMenu}
                onChange={(e) => setShowInMenu(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300"
              />
              Permitir apresentar esta página no menu
            </label>

            <div className="mt-6 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="rounded-lg bg-[#0C1421] px-5 py-2 text-sm font-semibold text-white hover:bg-[#162135]"
              >
                Guardar página
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
