import React, { useState } from 'react';
import { Search, MapPin } from 'lucide-react';
import { searchLocations, type GeoPlace } from '../../hooks/useWeather';
import type { WeatherConfig } from '../../types/cms';
import { WeatherWidget } from '../WeatherWidget';

interface WeatherManagerProps {
  config: WeatherConfig;
  onChange: (next: WeatherConfig) => void;
}

export const WeatherManager: React.FC<WeatherManagerProps> = ({ config, onChange }) => {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<GeoPlace[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    setSearching(true);
    setSearchError(null);
    try {
      const list = await searchLocations(query);
      setResults(list);
      if (!list.length) setSearchError('Nenhuma localização encontrada.');
    } catch (err) {
      setSearchError(err instanceof Error ? err.message : 'Erro na pesquisa.');
    } finally {
      setSearching(false);
    }
  };

  const applyPlace = (place: GeoPlace) => {
    const label = [place.name, place.country].filter(Boolean).join(', ').toUpperCase();
    onChange({
      ...config,
      label,
      latitude: Number(place.latitude.toFixed(4)),
      longitude: Number(place.longitude.toFixed(4)),
    });
    setResults([]);
    setQuery('');
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-extrabold text-slate-900">Meteorologia</h2>
        <p className="text-sm text-slate-500">
          Configure a localização apresentada na coluna direita e a frequência de atualização automática.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="space-y-5 lg:col-span-7">
          <form onSubmit={handleSearch} className="rounded-xl border border-slate-200 bg-white p-5">
            <h3 className="text-sm font-bold text-slate-900">Pesquisar localização</h3>
            <div className="mt-3 flex gap-2">
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Ex: Le Mans, Sarthe ou Lisboa, Portugal"
                className="flex-1 rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-[#0C1421] focus:outline-none"
              />
              <button
                type="submit"
                disabled={searching}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#0C1421] px-4 py-2 text-sm font-semibold text-white hover:bg-[#162135]"
              >
                <Search className="h-4 w-4" />
                {searching ? 'A procurar...' : 'Procurar'}
              </button>
            </div>
            {searchError && <p className="mt-2 text-xs text-rose-600">{searchError}</p>}
            {results.length > 0 && (
              <ul className="mt-3 divide-y divide-slate-100 rounded-lg border border-slate-200">
                {results.map((r, i) => (
                  <li key={`${r.name}-${i}`}>
                    <button
                      type="button"
                      onClick={() => applyPlace(r)}
                      className="flex w-full items-center justify-between px-3 py-2.5 text-left text-sm hover:bg-slate-50"
                    >
                      <span className="inline-flex items-center gap-2 font-medium text-slate-800">
                        <MapPin className="h-4 w-4 text-[#C81E1E]" />
                        {r.name}
                        {r.admin2 ? `, ${r.admin2}` : r.admin1 ? `, ${r.admin1}` : ''} — {r.country}
                      </span>
                      <span className="text-xs font-semibold text-[#0C1421]">Selecionar</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </form>

          <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
            <h3 className="text-sm font-bold text-slate-900">Definições manuais</h3>
            <div>
              <label className="text-xs font-semibold text-slate-600">Etiqueta mostrada no cartão</label>
              <input
                value={config.label}
                onChange={(e) => onChange({ ...config, label: e.target.value.toUpperCase() })}
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold text-slate-600">Latitude</label>
                <input
                  type="number"
                  step="0.0001"
                  value={config.latitude}
                  onChange={(e) => onChange({ ...config, latitude: Number(e.target.value) })}
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm tabular-nums"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600">Longitude</label>
                <input
                  type="number"
                  step="0.0001"
                  value={config.longitude}
                  onChange={(e) => onChange({ ...config, longitude: Number(e.target.value) })}
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm tabular-nums"
                />
              </div>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <label className="inline-flex items-center gap-2 text-sm font-medium text-slate-700">
                <input
                  type="checkbox"
                  checked={config.autoUpdate}
                  onChange={(e) => onChange({ ...config, autoUpdate: e.target.checked })}
                  className="h-4 w-4 rounded"
                />
                Atualização automática
              </label>
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700">
                A cada (min):
                <input
                  type="number"
                  min={5}
                  max={120}
                  value={config.intervalMinutes}
                  onChange={(e) =>
                    onChange({ ...config, intervalMinutes: Math.max(5, Number(e.target.value)) })
                  }
                  className="w-16 rounded border border-slate-200 px-2 py-1 text-sm tabular-nums"
                />
              </label>
            </div>
          </div>
        </div>

        <div className="lg:col-span-5">
          <p className="mb-2 text-xs font-bold tracking-wide text-slate-500 uppercase">
            Pré-visualização na coluna direita
          </p>
          <WeatherWidget config={config} />
        </div>
      </div>
    </div>
  );
};
