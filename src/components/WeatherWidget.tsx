import React from 'react';
import { Cloud, CloudFog, CloudLightning, CloudRain, CloudSnow, CloudSun, RefreshCw, Sun, Wind, Droplets } from 'lucide-react';
import { useWeather } from '../hooks/useWeather';
import type { WeatherConfig } from '../types/cms';

interface WeatherWidgetProps {
  config: WeatherConfig;
}

function renderWeatherIcon(code: number) {
  if (code === 0) return <Sun className="h-11 w-11 text-amber-400" strokeWidth={1.8} />;
  if (code === 1 || code === 2) return <CloudSun className="h-11 w-11 text-amber-400" strokeWidth={1.8} />;
  if (code === 3) return <Cloud className="h-11 w-11 text-slate-400" strokeWidth={1.8} />;
  if (code === 45 || code === 48) return <CloudFog className="h-11 w-11 text-slate-400" strokeWidth={1.8} />;
  if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82))
    return <CloudRain className="h-11 w-11 text-sky-500" strokeWidth={1.8} />;
  if ((code >= 71 && code <= 77) || code === 85 || code === 86)
    return <CloudSnow className="h-11 w-11 text-sky-300" strokeWidth={1.8} />;
  if (code >= 95) return <CloudLightning className="h-11 w-11 text-amber-500" strokeWidth={1.8} />;
  return <CloudSun className="h-11 w-11 text-amber-400" strokeWidth={1.8} />;
}

export const WeatherWidget: React.FC<WeatherWidgetProps> = ({ config }) => {
  const { data, loading, error, refresh } = useWeather(config);

  return (
    <section
      className="rounded-2xl border border-slate-200/90 bg-white p-6 text-center shadow-[0_2px_10px_rgba(15,23,42,0.04)]"
      aria-label={`Meteorologia em ${config.label}`}
    >
      <div className="flex items-center justify-center gap-2">
        <h3 className="text-[13px] font-bold tracking-[0.06em] text-slate-500 uppercase">
          {config.label}
        </h3>
        <button
          type="button"
          onClick={refresh}
          title="Atualizar meteorologia"
          aria-label="Atualizar meteorologia"
          className="rounded-md p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
        </button>
      </div>

      {error && !data ? (
        <div className="mt-4 text-xs text-slate-500">
          <p>{error}</p>
          <button
            type="button"
            onClick={refresh}
            className="mt-2 font-semibold text-[#C81E1E] underline-offset-2 hover:underline"
          >
            Tentar novamente
          </button>
        </div>
      ) : (
        <>
          <div className="mt-3 flex justify-center">
            {renderWeatherIcon(data?.weatherCode ?? 2)}
          </div>
          <div className="mt-2 text-[34px] font-extrabold tracking-tight text-slate-900 tabular-nums leading-none">
            {data ? `${data.temperature}°C` : '8°C'}
          </div>
          <div className="mt-1.5 text-[15px] font-medium text-slate-600">
            {data ? data.conditionLabel : loading ? 'A atualizar...' : 'Nublado'}
          </div>

          <div className="mt-4 flex items-center justify-center gap-5 border-t border-slate-100 pt-3.5 text-xs text-slate-500 tabular-nums">
            <span className="inline-flex items-center gap-1.5">
              <Droplets className="h-3.5 w-3.5 text-sky-500" />
              {data ? `${data.humidity}%` : '--%'}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Wind className="h-3.5 w-3.5 text-slate-400" />
              {data ? `${data.windSpeed} km/h` : '-- km/h'}
            </span>
          </div>

          {data?.updatedAt && (
            <p className="mt-2 text-[11px] text-slate-400 tabular-nums">
              Atualizado às {data.updatedAt}
              {config.autoUpdate ? ` · Auto ${config.intervalMinutes} min` : ''}
            </p>
          )}
        </>
      )}
    </section>
  );
};
