import React, { useState } from 'react';
import { CalendarDays, Pencil, Plus, Trash2, Users } from 'lucide-react';
import { WEEKDAYS } from '../../data/defaultState';
import type { DayKey, ScheduleShow, TeamMember } from '../../types/cms';

interface TeamScheduleManagerProps {
  team: TeamMember[];
  schedule: ScheduleShow[];
  onChangeTeam: (next: TeamMember[]) => void;
  onChangeSchedule: (next: ScheduleShow[]) => void;
}

function getInitials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');
}

export const TeamScheduleManager: React.FC<TeamScheduleManagerProps> = ({
  team,
  schedule,
  onChangeTeam,
  onChangeSchedule,
}) => {
  const [subTab, setSubTab] = useState<'team' | 'schedule'>('team');

  // Team member form
  const [editingMemberId, setEditingMemberId] = useState<string | null>(null);
  const [mName, setMName] = useState('');
  const [mRole, setMRole] = useState('');
  const [mShow, setMShow] = useState('');
  const [mBio, setMBio] = useState('');
  const [mPhoto, setMPhoto] = useState('');

  // Schedule form
  const [selectedDay, setSelectedDay] = useState<DayKey>('seg');
  const [sStart, setSStart] = useState('09:00');
  const [sEnd, setSEnd] = useState('12:00');
  const [sTitle, setSTitle] = useState('');
  const [sHost, setSHost] = useState('');
  const [sDesc, setSDesc] = useState('');

  const resetMemberForm = () => {
    setEditingMemberId(null);
    setMName('');
    setMRole('');
    setMShow('');
    setMBio('');
    setMPhoto('');
  };

  const handleSaveMember = (e: React.FormEvent) => {
    e.preventDefault();
    if (!mName.trim() || !mRole.trim()) return;
    if (editingMemberId) {
      onChangeTeam(
        team.map((m) =>
          m.id === editingMemberId
            ? {
                ...m,
                name: mName.trim(),
                role: mRole.trim(),
                showLabel: mShow.trim(),
                bio: mBio.trim(),
                photoUrl: mPhoto.trim(),
              }
            : m
        )
      );
    } else {
      const next: TeamMember = {
        id: `team-${Date.now()}`,
        name: mName.trim(),
        role: mRole.trim(),
        showLabel: mShow.trim(),
        bio: mBio.trim(),
        photoUrl: mPhoto.trim(),
        order: team.length,
      };
      onChangeTeam([...team, next]);
    }
    resetMemberForm();
  };

  const startEditMember = (m: TeamMember) => {
    setEditingMemberId(m.id);
    setMName(m.name);
    setMRole(m.role);
    setMShow(m.showLabel);
    setMBio(m.bio);
    setMPhoto(m.photoUrl);
  };

  const handleAddShow = (e: React.FormEvent) => {
    e.preventDefault();
    if (!sTitle.trim() || !sHost.trim()) return;
    const item: ScheduleShow = {
      id: `sh-${Date.now()}`,
      day: selectedDay,
      startTime: sStart,
      endTime: sEnd,
      title: sTitle.trim(),
      host: sHost.trim(),
      description: sDesc.trim(),
    };
    onChangeSchedule([...schedule, item]);
    setSTitle('');
    setSHost('');
    setSDesc('');
  };

  const dayShows = [...schedule]
    .filter((s) => s.day === selectedDay)
    .sort((a, b) => a.startTime.localeCompare(b.startTime));

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-extrabold text-slate-900">Equipa e Programação</h2>
          <p className="text-sm text-slate-500">
            Gira os perfis da equipa (foto, cargo e programa) e a grelha semanal por dia e horário.
          </p>
        </div>
        <div className="inline-flex rounded-lg bg-slate-200/70 p-1">
          <button
            type="button"
            onClick={() => setSubTab('team')}
            className={`inline-flex items-center gap-1.5 rounded-md px-3.5 py-1.5 text-xs font-bold transition ${
              subTab === 'team' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
            }`}
          >
            <Users className="h-3.5 w-3.5" />
            Equipa ({team.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('schedule')}
            className={`inline-flex items-center gap-1.5 rounded-md px-3.5 py-1.5 text-xs font-bold transition ${
              subTab === 'schedule' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
            }`}
          >
            <CalendarDays className="h-3.5 w-3.5" />
            Grelha ({schedule.length})
          </button>
        </div>
      </div>

      {subTab === 'team' ? (
        <div className="space-y-5">
          <form onSubmit={handleSaveMember} className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">
                {editingMemberId ? 'Editar membro da equipa' : 'Adicionar membro da equipa'}
              </h3>
              {editingMemberId && (
                <button
                  type="button"
                  onClick={resetMemberForm}
                  className="text-xs font-semibold text-slate-500 hover:text-slate-800"
                >
                  Cancelar edição
                </button>
              )}
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <input
                required
                value={mName}
                onChange={(e) => setMName(e.target.value)}
                placeholder="Nome completo"
                className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
              <input
                required
                value={mRole}
                onChange={(e) => setMRole(e.target.value)}
                placeholder="Cargo (ex: Locutor, Direção)"
                className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
              <input
                value={mShow}
                onChange={(e) => setMShow(e.target.value)}
                placeholder="Programa / Horário (opcional)"
                className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <input
                value={mPhoto}
                onChange={(e) => setMPhoto(e.target.value)}
                placeholder="URL da foto (https://... ou envie abaixo)"
                className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
              <input
                type="file"
                accept="image/*"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (!f) return;
                  const reader = new FileReader();
                  reader.onload = () => {
                    if (typeof reader.result === 'string') setMPhoto(reader.result);
                  };
                  reader.readAsDataURL(f);
                }}
                className="block w-full text-xs text-slate-600 file:mr-2 file:rounded-md file:border-0 file:bg-[#0C1421] file:px-3 file:py-2 file:text-xs file:font-semibold file:text-white"
              />
            </div>
            <textarea
              rows={2}
              value={mBio}
              onChange={(e) => setMBio(e.target.value)}
              placeholder="Breve apresentação / biografia"
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0C1421] px-4 py-2 text-xs font-bold text-white hover:bg-[#162135]"
            >
              <Plus className="h-3.5 w-3.5" />
              {editingMemberId ? 'Guardar alterações' : 'Adicionar membro'}
            </button>
          </form>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {team.map((m) => (
              <div
                key={m.id}
                className="flex items-start gap-4 rounded-xl border border-slate-200 bg-white p-4"
              >
                {m.photoUrl ? (
                  <img
                    src={m.photoUrl}
                    alt={m.name}
                    className="h-16 w-16 shrink-0 rounded-full object-cover ring-2 ring-slate-100"
                  />
                ) : (
                  <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-[#0C1421] text-base font-extrabold text-white">
                    {getInitials(m.name)}
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <p className="text-[11px] font-bold tracking-wide text-[#C81E1E] uppercase">
                    {m.role}
                  </p>
                  <p className="truncate text-base font-bold text-slate-900">{m.name}</p>
                  {m.showLabel && <p className="text-xs font-medium text-slate-500">{m.showLabel}</p>}
                  {m.bio && <p className="mt-1 line-clamp-2 text-xs text-slate-600">{m.bio}</p>}
                  <div className="mt-2.5 flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => startEditMember(m)}
                      className="inline-flex items-center gap-1 rounded border border-slate-200 px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      <Pencil className="h-3 w-3" />
                      Editar
                    </button>
                    <button
                      type="button"
                      onClick={() => onChangeTeam(team.filter((x) => x.id !== m.id))}
                      className="inline-flex items-center gap-1 rounded border border-rose-200 px-2 py-1 text-[11px] font-semibold text-rose-600 hover:bg-rose-50"
                    >
                      <Trash2 className="h-3 w-3" />
                      Eliminar
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="space-y-5">
          {/* Day selector */}
          <div className="flex flex-wrap gap-2">
            {WEEKDAYS.map((d) => (
              <button
                key={d.key}
                type="button"
                onClick={() => setSelectedDay(d.key)}
                className={`rounded-lg px-3.5 py-2 text-xs font-bold transition ${
                  selectedDay === d.key
                    ? 'bg-[#0C1421] text-white'
                    : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                {d.label}
              </button>
            ))}
          </div>

          <form onSubmit={handleAddShow} className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
            <h3 className="text-sm font-bold text-slate-900">
              Adicionar programa — {WEEKDAYS.find((d) => d.key === selectedDay)?.label}
            </h3>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div>
                <label className="text-[11px] font-semibold text-slate-500">Início</label>
                <input
                  type="time"
                  required
                  value={sStart}
                  onChange={(e) => setSStart(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm tabular-nums"
                />
              </div>
              <div>
                <label className="text-[11px] font-semibold text-slate-500">Fim</label>
                <input
                  type="time"
                  required
                  value={sEnd}
                  onChange={(e) => setSEnd(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm tabular-nums"
                />
              </div>
              <div>
                <label className="text-[11px] font-semibold text-slate-500">Programa</label>
                <input
                  required
                  value={sTitle}
                  onChange={(e) => setSTitle(e.target.value)}
                  placeholder="Ex: Manhãs Lusas"
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="text-[11px] font-semibold text-slate-500">Locutor</label>
                <input
                  required
                  value={sHost}
                  onChange={(e) => setSHost(e.target.value)}
                  placeholder="Ex: João Pereira"
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
            </div>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <input
                value={sDesc}
                onChange={(e) => setSDesc(e.target.value)}
                placeholder="Breve descrição do programa (opcional)"
                className="flex-1 rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
              <button
                type="submit"
                className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg bg-[#0C1421] px-4 py-2 text-xs font-bold text-white hover:bg-[#162135]"
              >
                <Plus className="h-3.5 w-3.5" />
                Adicionar à grelha
              </button>
            </div>
          </form>

          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
            {dayShows.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">
                Sem programas definidos para este dia.
              </div>
            ) : (
              <ul className="divide-y divide-slate-100">
                {dayShows.map((sh) => (
                  <li
                    key={sh.id}
                    className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-[#C81E1E] tabular-nums">
                        {sh.startTime} — {sh.endTime} · <span className="text-slate-500">{sh.host}</span>
                      </p>
                      <p className="text-sm font-bold text-slate-900">{sh.title}</p>
                      {sh.description && <p className="text-xs text-slate-500">{sh.description}</p>}
                    </div>
                    <button
                      type="button"
                      onClick={() => onChangeSchedule(schedule.filter((x) => x.id !== sh.id))}
                      className="rounded p-1.5 text-rose-600 hover:bg-rose-50"
                      title="Remover programa"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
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
