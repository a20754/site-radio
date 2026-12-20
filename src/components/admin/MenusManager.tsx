import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  CornerDownRight,
  CornerUpLeft,
  GripVertical,
  Plus,
  Trash2,
} from 'lucide-react';
import type { CmsPage, MenuItem } from '../../types/cms';

interface MenusManagerProps {
  pages: CmsPage[];
  menus: MenuItem[];
  onChangeMenus: (nextMenus: MenuItem[]) => void;
  onTogglePageInMenu: (pageId: string, show: boolean) => void;
}

export const MenusManager: React.FC<MenusManagerProps> = ({
  pages,
  menus,
  onChangeMenus,
  onTogglePageInMenu,
}) => {
  const [label, setLabel] = useState('');
  const [pageId, setPageId] = useState('');
  const [customUrl, setCustomUrl] = useState('');
  const [parentId, setParentId] = useState('');
  const [dragId, setDragId] = useState<string | null>(null);
  const [dropTargetId, setDropTargetId] = useState<string | null>(null);
  const [dropMode, setDropMode] = useState<'reorder' | 'nest'>('reorder');

  const flattened = useMemo(() => {
    const out: Array<{ item: MenuItem; depth: number }> = [];
    const byParent = new Map<string | null, MenuItem[]>();
    menus.forEach((m) => {
      const key = m.parentId && menus.some((x) => x.id === m.parentId) ? m.parentId : null;
      const list = byParent.get(key) || [];
      list.push(m);
      byParent.set(key, list);
    });
    byParent.forEach((list) => list.sort((a, b) => a.order - b.order));
    const walk = (pid: string | null, depth: number, seen: Set<string>) => {
      for (const m of byParent.get(pid) || []) {
        if (seen.has(m.id)) continue;
        seen.add(m.id);
        out.push({ item: m, depth });
        walk(m.id, depth + 1, seen);
      }
    };
    walk(null, 0, new Set());
    return out;
  }, [menus]);

  const addMenuItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!label.trim()) return;
    const item: MenuItem = {
      id: `menu-${Date.now()}`,
      parentId: parentId || null,
      label: label.trim().toUpperCase(),
      pageId: pageId || null,
      customUrl: pageId ? '' : customUrl.trim(),
      order: menus.length,
    };
    onChangeMenus([...menus, item]);
    setLabel('');
    setPageId('');
    setCustomUrl('');
    setParentId('');
  };

  const removeItem = (id: string) => {
    onChangeMenus(
      menus
        .filter((m) => m.id !== id)
        .map((m) => (m.parentId === id ? { ...m, parentId: null } : m))
    );
  };

  const handleTogglePage = (page: CmsPage, checked: boolean) => {
    onTogglePageInMenu(page.id, checked);
    if (checked) {
      const exists = menus.some((m) => m.pageId === page.id);
      if (!exists) {
        onChangeMenus([
          ...menus,
          {
            id: `menu-${Date.now()}`,
            parentId: null,
            label: page.title.toUpperCase(),
            pageId: page.id,
            customUrl: '',
            order: menus.length,
          },
        ]);
      }
    } else {
      onChangeMenus(menus.filter((m) => m.pageId !== page.id));
    }
  };

  const handleDrop = (targetId: string, mode: 'reorder' | 'nest') => {
    if (!dragId || dragId === targetId) return;
    const dragged = menus.find((m) => m.id === dragId);
    const target = menus.find((m) => m.id === targetId);
    if (!dragged || !target) return;

    if (mode === 'nest') {
      const rootTargetId = target.parentId || target.id;
      if (rootTargetId === dragged.id) return;
      onChangeMenus(
        menus.map((m) => (m.id === dragged.id ? { ...m, parentId: rootTargetId, order: 99 } : m))
      );
    } else {
      const newParentId = target.parentId;
      const siblings = menus
        .filter((m) => m.parentId === newParentId && m.id !== dragged.id)
        .sort((a, b) => a.order - b.order);
      const idx = siblings.findIndex((s) => s.id === target.id);
      siblings.splice(Math.max(0, idx), 0, { ...dragged, parentId: newParentId });
      const orderMap = new Map<string, number>();
      siblings.forEach((s, i) => orderMap.set(s.id, i));
      onChangeMenus(
        menus.map((m) => {
          if (m.id === dragged.id) {
            return { ...m, parentId: newParentId, order: orderMap.get(m.id) ?? 0 };
          }
          if (orderMap.has(m.id)) {
            return { ...m, order: orderMap.get(m.id)! };
          }
          return m;
        })
      );
    }
    setDragId(null);
    setDropTargetId(null);
  };

  const moveSibling = (item: MenuItem, dir: -1 | 1) => {
    const siblings = menus
      .filter((m) => m.parentId === item.parentId)
      .sort((a, b) => a.order - b.order);
    const idx = siblings.findIndex((s) => s.id === item.id);
    const swap = idx + dir;
    if (idx < 0 || swap < 0 || swap >= siblings.length) return;
    [siblings[idx], siblings[swap]] = [siblings[swap], siblings[idx]];
    const orderMap = new Map<string, number>();
    siblings.forEach((s, i) => orderMap.set(s.id, i));
    onChangeMenus(menus.map((m) => (orderMap.has(m.id) ? { ...m, order: orderMap.get(m.id)! } : m)));
  };

  const indentItem = (item: MenuItem) => {
    const siblings = menus
      .filter((m) => m.parentId === null)
      .sort((a, b) => a.order - b.order);
    const idx = siblings.findIndex((s) => s.id === item.id);
    if (idx <= 0) return;
    onChangeMenus(
      menus.map((m) => (m.id === item.id ? { ...m, parentId: siblings[idx - 1].id, order: 99 } : m))
    );
  };

  const outdentItem = (item: MenuItem) => {
    if (!item.parentId) return;
    onChangeMenus(menus.map((m) => (m.id === item.id ? { ...m, parentId: null } : m)));
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-extrabold text-slate-900">Menus e Submenus</h2>
        <p className="text-sm text-slate-500">
          Escolha quais páginas aparecem no menu e arraste os elementos para reordenar ou criar submenus.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Left: Choose pages + Add custom link */}
        <div className="space-y-5 lg:col-span-5">
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <h3 className="text-sm font-bold text-slate-900">Páginas no menu</h3>
            <p className="mt-0.5 text-xs text-slate-500">Ative ou desative rapidamente cada página.</p>
            <div className="mt-3 space-y-2">
              {pages.map((page) => {
                const inMenu = menus.some((m) => m.pageId === page.id);
                return (
                  <label
                    key={page.id}
                    className="flex cursor-pointer items-center justify-between rounded-lg border border-slate-100 px-3 py-2 text-sm hover:bg-slate-50"
                  >
                    <span className="font-medium text-slate-800">{page.title}</span>
                    <input
                      type="checkbox"
                      checked={inMenu}
                      onChange={(e) => handleTogglePage(page, e.target.checked)}
                      className="h-4 w-4 rounded border-slate-300"
                    />
                  </label>
                );
              })}
            </div>
          </div>

          <form onSubmit={addMenuItem} className="space-y-3 rounded-xl border border-slate-200 bg-white p-5">
            <h3 className="text-sm font-bold text-slate-900">Adicionar item ou submenu</h3>
            <div>
              <label className="text-xs font-semibold text-slate-600">Texto do menu</label>
              <input
                required
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                placeholder="Ex: PODCASTS"
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-[#0C1421] focus:outline-none"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-600">Ligação para página</label>
              <select
                value={pageId}
                onChange={(e) => {
                  setPageId(e.target.value);
                  const found = pages.find((p) => p.id === e.target.value);
                  if (found && !label) setLabel(found.title);
                }}
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-[#0C1421] focus:outline-none"
              >
                <option value="">URL externo personalizado</option>
                {pages.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.title}
                  </option>
                ))}
              </select>
            </div>
            {!pageId && (
              <div>
                <label className="text-xs font-semibold text-slate-600">URL personalizado</label>
                <input
                  value={customUrl}
                  onChange={(e) => setCustomUrl(e.target.value)}
                  placeholder="https://..."
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-[#0C1421] focus:outline-none"
                />
              </div>
            )}
            <div>
              <label className="text-xs font-semibold text-slate-600">Menu pai (submenu)</label>
              <select
                value={parentId}
                onChange={(e) => setParentId(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-[#0C1421] focus:outline-none"
              >
                <option value="">Nível principal</option>
                {menus
                  .filter((m) => !m.parentId)
                  .map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.label}
                    </option>
                  ))}
              </select>
            </div>
            <button
              type="submit"
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#0C1421] px-4 py-2 text-sm font-semibold text-white hover:bg-[#162135]"
            >
              <Plus className="h-4 w-4" />
              Adicionar ao menu
            </button>
          </form>
        </div>

        {/* Right: Drag & Drop Menu Tree */}
        <div className="lg:col-span-7">
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
            <div className="border-b border-slate-100 bg-slate-50 px-4 py-3 text-xs font-semibold text-slate-600">
              Estrutura atual do menu (arraste para reordenar ou largue no centro para criar submenu)
            </div>
            <ul className="divide-y divide-slate-100">
              {flattened.map(({ item, depth }) => {
                const linkedPage = pages.find((p) => p.id === item.pageId);
                const isTarget = dropTargetId === item.id;
                return (
                  <li
                    key={item.id}
                    draggable
                    onDragStart={() => setDragId(item.id)}
                    onDragEnd={() => {
                      setDragId(null);
                      setDropTargetId(null);
                    }}
                    onDragOver={(e) => {
                      e.preventDefault();
                      const rect = e.currentTarget.getBoundingClientRect();
                      const offset = e.clientY - rect.top;
                      setDropTargetId(item.id);
                      setDropMode(
                        offset > rect.height * 0.35 && offset < rect.height * 0.85 ? 'nest' : 'reorder'
                      );
                    }}
                    onDrop={(e) => {
                      e.preventDefault();
                      handleDrop(item.id, dropMode);
                    }}
                    className={`flex items-center justify-between gap-2 px-4 py-3 transition ${
                      dragId === item.id ? 'opacity-40' : ''
                    } ${
                      isTarget && dropMode === 'nest'
                        ? 'bg-indigo-50 ring-2 ring-inset ring-indigo-500'
                        : isTarget && dropMode === 'reorder'
                          ? 'border-t-2 border-t-[#C81E1E]'
                          : 'hover:bg-slate-50'
                    }`}
                  >
                    <div
                      className="flex min-w-0 items-center gap-3"
                      style={{ paddingLeft: `${depth * 26}px` }}
                    >
                      <GripVertical className="h-4 w-4 shrink-0 cursor-grab text-slate-400" />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold text-slate-900">{item.label}</p>
                        <p className="truncate text-xs text-slate-500">
                          {linkedPage
                            ? `Página: ${linkedPage.title}`
                            : item.customUrl || 'Sem destino'}
                          {depth > 0 ? ' · Submenu' : ''}
                        </p>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        onClick={() => moveSibling(item, -1)}
                        className="rounded p-1.5 text-slate-500 hover:bg-slate-200/70"
                        title="Mover para cima"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => moveSibling(item, 1)}
                        className="rounded p-1.5 text-slate-500 hover:bg-slate-200/70"
                        title="Mover para baixo"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                      {!item.parentId ? (
                        <button
                          type="button"
                          onClick={() => indentItem(item)}
                          className="rounded p-1.5 text-slate-500 hover:bg-slate-200/70"
                          title="Tornar submenu"
                        >
                          <CornerDownRight className="h-3.5 w-3.5" />
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => outdentItem(item)}
                          className="rounded p-1.5 text-slate-500 hover:bg-slate-200/70"
                          title="Promover a item principal"
                        >
                          <CornerUpLeft className="h-3.5 w-3.5" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => removeItem(item.id)}
                        className="rounded p-1.5 text-rose-600 hover:bg-rose-50"
                        title="Remover"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
};
