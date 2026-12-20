import { useCallback, useEffect, useState } from 'react';
import type { WeatherConfig } from '../types/cms';

export interface WeatherData {
  temperature: number;
  humidity: number;
  windSpeed: number;
  weatherCode: number;
  conditionLabel: string;
  updatedAt: string;
}

export interface GeoPlace {
  name: string;
  admin1?: string;
  admin2?: string;
  country: string;
  countryCode?: string;
  latitude: number;
  longitude: number;
}

export function describeWmoCode(code: number): string {
  if (code === 0) return 'Céu limpo';
  if (code === 1) return 'Pouco nublado';
  if (code === 2) return 'Parcialmente nublado';
  if (code === 3) return 'Nublado';
  if (code === 45 || code === 48) return 'Nevoeiro';
  if (code >= 51 && code <= 57) return 'Chuvisco';
  if (code >= 61 && code <= 65) return 'Chuva';
  if (code === 66 || code === 67) return 'Chuva gelada';
  if (code >= 71 && code <= 77) return 'Neve';
  if (code >= 80 && code <= 82) return 'Aguaceiros';
  if (code >= 85 && code <= 86) return 'Aguaceiros de neve';
  if (code >= 95) return 'Trovoada';
  return 'Nublado';
}

function normalizeGeoText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

async function fetchOpenMeteoPlaces(name: string, count = 20): Promise<Array<GeoPlace & { searchText: string }>> {
  const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(
    name
  )}&count=${count}&language=pt&format=json`;
  const res = await fetch(url);
  if (!res.ok) throw new Error('Não foi possível pesquisar a localização.');
  const json = await res.json();
  if (!Array.isArray(json.results)) return [];
  return json.results.map((r: Record<string, unknown>) => {
    const nameStr = String(r.name || '');
    const admin1 = r.admin1 ? String(r.admin1) : undefined;
    const admin2 = r.admin2 ? String(r.admin2) : undefined;
    const admin3 = r.admin3 ? String(r.admin3) : '';
    const admin4 = r.admin4 ? String(r.admin4) : '';
    const country = String(r.country || '');
    const countryCode = r.country_code ? String(r.country_code) : undefined;
    return {
      name: nameStr,
      admin1,
      admin2,
      country,
      countryCode,
      latitude: Number(r.latitude),
      longitude: Number(r.longitude),
      searchText: normalizeGeoText(
        [nameStr, admin1, admin2, admin3, admin4, country, countryCode].filter(Boolean).join(' ')
      ),
    };
  });
}

function rankPlacesByQualifiers(
  candidates: Array<GeoPlace & { searchText: string }>,
  qualifiers: string[]
): GeoPlace[] {
  const normQuals = qualifiers.map(normalizeGeoText).filter(Boolean);
  if (!normQuals.length) {
    return candidates.slice(0, 6).map(({ searchText: _s, ...place }) => place);
  }
  const scored = candidates.map((item) => {
    const score = normQuals.reduce((acc, q) => acc + (item.searchText.includes(q) ? 1 : 0), 0);
    return { item, score };
  });
  const matching = scored.filter((s) => s.score > 0).sort((a, b) => b.score - a.score);
  const selected = matching.length > 0 ? matching.map((m) => m.item) : candidates;
  return selected.slice(0, 6).map(({ searchText: _s, ...place }) => place);
}

export async function searchLocations(query: string): Promise<GeoPlace[]> {
  const q = query.trim();
  if (q.length < 2) return [];

  // Split comma/semicolon/slash/dash-separated inputs like "Le Mans, Sarthe" or "Lisboa, Portugal"
  const parts = q
    .split(/[,;/]+|\s+-\s+/)
    .map((p) => p.trim())
    .filter(Boolean);

  if (parts.length > 1) {
    const primary = parts[0];
    const qualifiers = parts.slice(1);
    const byPrimary = await fetchOpenMeteoPlaces(primary, 20);
    if (byPrimary.length > 0) {
      return rankPlacesByQualifiers(byPrimary, qualifiers);
    }
  }

  const direct = await fetchOpenMeteoPlaces(q, 10);
  if (direct.length > 0) {
    return direct.slice(0, 6).map(({ searchText: _s, ...place }) => place);
  }

  // Fallback for space-separated inputs like "Le Mans Sarthe" without comma
  const words = q.split(/\s+/).filter(Boolean);
  for (let len = words.length - 1; len >= 1; len--) {
    const prefix = words.slice(0, len).join(' ');
    if (prefix.length < 2) break;
    const qualifiers = words.slice(len);
    const fallback = await fetchOpenMeteoPlaces(prefix, 20);
    if (fallback.length > 0) {
      return rankPlacesByQualifiers(fallback, qualifiers);
    }
  }

  return [];
}

export function useWeather(config: WeatherConfig) {
  const [data, setData] = useState<WeatherData | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const fetchWeather = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const url = `https://api.open-meteo.com/v1/forecast?latitude=${config.latitude}&longitude=${config.longitude}&current=temperature_2m,relative_humidity_2m,weather_code,wind_speed_10m&timezone=auto`;
      const res = await fetch(url);
      if (!res.ok) throw new Error('Erro ao consultar meteorologia.');
      const json = await res.json();
      const cur = json.current;
      if (!cur) throw new Error('Dados meteorológicos indisponíveis.');
      setData({
        temperature: Math.round(Number(cur.temperature_2m)),
        humidity: Math.round(Number(cur.relative_humidity_2m)),
        windSpeed: Math.round(Number(cur.wind_speed_10m)),
        weatherCode: Number(cur.weather_code),
        conditionLabel: describeWmoCode(Number(cur.weather_code)),
        updatedAt: new Date().toLocaleTimeString('pt-PT', {
          hour: '2-digit',
          minute: '2-digit',
        }),
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sem ligação ao serviço meteorológico.');
    } finally {
      setLoading(false);
    }
  }, [config.latitude, config.longitude]);

  useEffect(() => {
    fetchWeather();
    if (!config.autoUpdate) return;
    const ms = Math.max(1, config.intervalMinutes || 15) * 60_000;
    const timer = window.setInterval(fetchWeather, ms);
    return () => window.clearInterval(timer);
  }, [fetchWeather, config.autoUpdate, config.intervalMinutes]);

  return { data, loading, error, refresh: fetchWeather };
}
