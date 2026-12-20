import React, { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  RefreshCw,
  Upload,
} from 'lucide-react';
import type { PwaConfig } from '../../types/cms';
import {
  buildManifestJson,
  buildServiceWorkerCode,
  renderIconPngDataUrl,
  triggerDataUrlDownload,
  triggerTextDownload,
} from '../../utils/pwaGenerator';
import { PWAInstallButton } from '../PWAInstallButton';

interface PwaCreatorProps {
  pwa: PwaConfig;
  onChange: (next: PwaConfig) => void;
}

export const PwaCreator: React.FC<PwaCreatorProps> = ({ pwa, onChange }) => {
  const [copied, setCopied] = useState(false);
  const [swStatus, setSwStatus] = useState<string>('A verificar...');
  const [generatingIcons, setGeneratingIcons] = useState(false);
  const [icons, setIcons] = useState<{
    i192?: string;
    i512?: string;
    mask512?: string;
    apple180?: string;
  }>({});

  useEffect(() => {
    if (!('serviceWorker' in navigator)) {
      setSwStatus('Service Worker não suportado neste navegador.');
      return;
    }
    navigator.serviceWorker.getRegistrations().then((regs) => {
      setSwStatus(
        regs.length > 0
          ? `Ativo (${regs.length} registo${regs.length > 1 ? 's' : ''})`
          : 'Pronto para registar'
      );
    });
  }, []);

  const manifestJson = buildManifestJson(pwa);
  const swCode = buildServiceWorkerCode(pwa);

  const handleFileUpload = (
    e: React.ChangeEvent<HTMLInputElement>,
    field: 'logoDataUrl' | 'splashDataUrl'
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2_500_000) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onChange({ ...pwa, [field]: reader.result });
      }
    };
    reader.readAsDataURL(file);
  };

  const handleGenerateIcons = async () => {
    setGeneratingIcons(true);
    try {
      const src = pwa.logoDataUrl || '/icon.svg';
      const [i192, i512, mask512, apple180] = await Promise.all([
        renderIconPngDataUrl(src, 192, pwa.themeColor, false),
        renderIconPngDataUrl(src, 512, pwa.themeColor, false),
        renderIconPngDataUrl(src, 512, pwa.themeColor, true),
        renderIconPngDataUrl(src, 180, pwa.themeColor, false),
      ]);
      setIcons({ i192, i512, mask512, apple180 });
    } finally {
      setGeneratingIcons(false);
    }
  };

  const copyManifest = async () => {
    try {
      await navigator.clipboard.writeText(manifestJson);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore clipboard restriction
    }
  };

  const updateSwVersion = () => {
    const match = (pwa.swVersion || 'v1').match(/^v?(\d+)$/i);
    const nextVer = match ? `v${Number(match[1]) + 1}` : `v${Date.now().toString().slice(-3)}`;
    onChange({ ...pwa, swVersion: nextVer });
    setSwStatus(`Versão atualizada para ${nextVer}`);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-extrabold text-slate-900">Aplicação PWA</h2>
          <p className="text-sm text-slate-500">
            Personalize o nome, ícones, cores, imagem de abertura, manifesto e Service Worker para instalação no Android, iPhone e computador.
          </p>
        </div>
        <PWAInstallButton appName={pwa.appName} compact />
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Left: Configuration Forms */}
        <div className="space-y-5 xl:col-span-7">
          <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
            <h3 className="text-sm font-bold text-slate-900">Identidade e cores</h3>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="text-xs font-semibold text-slate-600">Nome da aplicação</label>
                <input
                  value={pwa.appName}
                  onChange={(e) => onChange({ ...pwa, appName: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="flex justify-between text-xs font-semibold text-slate-600">
                  <span>Nome curto (ecrã inicial)</span>
                  <span className={pwa.shortName.length > 12 ? 'text-rose-600' : 'text-slate-400'}>
                    {pwa.shortName.length}/12
                  </span>
                </label>
                <input
                  maxLength={12}
                  value={pwa.shortName}
                  onChange={(e) => onChange({ ...pwa, shortName: e.target.value.slice(0, 12) })}
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-600">Descrição</label>
              <input
                value={pwa.description}
                onChange={(e) => onChange({ ...pwa, description: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="text-xs font-semibold text-slate-600">Cor principal (theme_color)</label>
                <div className="mt-1 flex items-center gap-2">
                  <input
                    type="color"
                    value={pwa.themeColor}
                    onChange={(e) => onChange({ ...pwa, themeColor: e.target.value })}
                    className="h-9 w-12 cursor-pointer rounded border border-slate-200"
                  />
                  <input
                    value={pwa.themeColor}
                    onChange={(e) => onChange({ ...pwa, themeColor: e.target.value })}
                    className="flex-1 rounded-lg border border-slate-200 px-3 py-2 text-xs font-mono"
                  />
                </div>
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600">Cor de fundo (background_color)</label>
                <div className="mt-1 flex items-center gap-2">
                  <input
                    type="color"
                    value={pwa.backgroundColor}
                    onChange={(e) => onChange({ ...pwa, backgroundColor: e.target.value })}
                    className="h-9 w-12 cursor-pointer rounded border border-slate-200"
                  />
                  <input
                    value={pwa.backgroundColor}
                    onChange={(e) => onChange({ ...pwa, backgroundColor: e.target.value })}
                    className="flex-1 rounded-lg border border-slate-200 px-3 py-2 text-xs font-mono"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Logo, Icons & Splash Screen */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
            <h3 className="text-sm font-bold text-slate-900">Logótipo, ícones e imagem de abertura</h3>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <p className="text-xs font-semibold text-slate-600">Logótipo / Ícone da app</p>
                <label className="flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-slate-300 bg-slate-50 px-3 py-3 text-xs font-semibold text-slate-700 hover:bg-slate-100">
                  <Upload className="h-4 w-4" />
                  Carregar imagem PNG/JPG
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => handleFileUpload(e, 'logoDataUrl')}
                  />
                </label>
              </div>
              <div className="space-y-2">
                <p className="text-xs font-semibold text-slate-600">Imagem de abertura (Splash)</p>
                <label className="flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-slate-300 bg-slate-50 px-3 py-3 text-xs font-semibold text-slate-700 hover:bg-slate-100">
                  <Upload className="h-4 w-4" />
                  Carregar imagem de abertura
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => handleFileUpload(e, 'splashDataUrl')}
                  />
                </label>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                type="button"
                onClick={handleGenerateIcons}
                disabled={generatingIcons}
                className="inline-flex items-center gap-2 rounded-lg bg-[#0C1421] px-4 py-2 text-xs font-bold text-white hover:bg-[#162135]"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${generatingIcons ? 'animate-spin' : ''}`} />
                Gerar ícones PNG (192, 512, Maskable, iOS)
              </button>
            </div>

            {icons.i192 && (
              <div className="grid grid-cols-2 gap-3 pt-2 sm:grid-cols-4">
                {[
                  { label: '192×192', file: 'pwa-192x192.png', url: icons.i192 },
                  { label: '512×512', file: 'pwa-512x512.png', url: icons.i512! },
                  { label: 'Maskable 512', file: 'pwa-maskable-512x512.png', url: icons.mask512! },
                  { label: 'iOS 180×180', file: 'apple-touch-icon.png', url: icons.apple180! },
                ].map((ic) => (
                  <button
                    key={ic.file}
                    type="button"
                    onClick={() => triggerDataUrlDownload(ic.file, ic.url)}
                    className="rounded-lg border border-slate-200 p-2 text-center hover:border-[#0C1421]"
                  >
                    <img
                      src={ic.url}
                      alt={ic.label}
                      className="mx-auto h-14 w-14 rounded-lg object-contain"
                    />
                    <span className="mt-1.5 block text-[11px] font-bold text-slate-700">
                      {ic.label}
                    </span>
                    <span className="text-[10px] text-[#C81E1E]">Descarregar</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Manifest & Service Worker */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-slate-900">Manifesto e Service Worker</h3>
              <span className="text-xs font-semibold text-emerald-700">Estado SW: {swStatus}</span>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label className="text-xs font-semibold text-slate-600">Modo de ecrã</label>
                <select
                  value={pwa.display}
                  onChange={(e) =>
                    onChange({ ...pwa, display: e.target.value as PwaConfig['display'] })
                  }
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-xs"
                >
                  <option value="standalone">Standalone (App)</option>
                  <option value="fullscreen">Ecrã inteiro</option>
                  <option value="minimal-ui">Minimal UI</option>
                </select>
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600">Estratégia de cache</label>
                <select
                  value={pwa.swStrategy}
                  onChange={(e) =>
                    onChange({ ...pwa, swStrategy: e.target.value as PwaConfig['swStrategy'] })
                  }
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-xs"
                >
                  <option value="network-first">Network First</option>
                  <option value="cache-first">Cache First</option>
                  <option value="stale-while-revalidate">Stale While Revalidate</option>
                </select>
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600">Versão da cache</label>
                <div className="mt-1 flex gap-1.5">
                  <input
                    value={pwa.swVersion}
                    onChange={(e) => onChange({ ...pwa, swVersion: e.target.value })}
                    className="w-full rounded-lg border border-slate-200 px-2.5 py-2 text-xs font-mono"
                  />
                  <button
                    type="button"
                    onClick={updateSwVersion}
                    className="shrink-0 rounded-lg border border-slate-200 px-2.5 text-xs font-bold hover:bg-slate-50"
                    title="Incrementar versão"
                  >
                    +1
                  </button>
                </div>
              </div>
            </div>

            <div>
              <div className="mb-1 flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-600">manifest.webmanifest</span>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={copyManifest}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-slate-700 hover:text-slate-900"
                  >
                    {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                    {copied ? 'Copiado' : 'Copiar'}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      triggerTextDownload('manifest.webmanifest', manifestJson, 'application/manifest+json')
                    }
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#C81E1E]"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Descarregar
                  </button>
                </div>
              </div>
              <pre className="max-h-48 overflow-auto rounded-lg bg-[#0C1421] p-3 text-[11px] leading-relaxed text-slate-200 font-mono">
                {manifestJson}
              </pre>
            </div>

            <button
              type="button"
              onClick={() => triggerTextDownload('sw.js', swCode, 'application/javascript')}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-4 py-2 text-xs font-bold text-slate-800 hover:bg-slate-50"
            >
              <Download className="h-3.5 w-3.5" />
              Descarregar sw.js
            </button>
          </div>
        </div>

        {/* Right: Live Mobile Splash & Icon Preview */}
        <div className="space-y-5 xl:col-span-5">
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <h3 className="text-sm font-bold text-slate-900">Pré-visualização no telemóvel</h3>
            <div className="mt-4 flex flex-col items-center gap-5">
              {/* Splash screen phone mockup */}
              <div
                className="relative flex h-[380px] w-[205px] flex-col items-center justify-center overflow-hidden rounded-[28px] border-[6px] border-slate-900 p-5 text-center shadow-xl"
                style={{ backgroundColor: pwa.backgroundColor }}
              >
                {pwa.splashDataUrl && (
                  <img
                    src={pwa.splashDataUrl}
                    alt="Imagem de abertura"
                    referrerPolicy="no-referrer"
                    className="absolute inset-0 h-full w-full object-cover opacity-20"
                  />
                )}
                <div
                  className="absolute top-0 inset-x-0 h-6"
                  style={{ backgroundColor: pwa.themeColor }}
                />
                <div className="relative z-10 flex flex-col items-center">
                  <img
                    src={pwa.logoDataUrl || '/icon.svg'}
                    alt={pwa.appName}
                    referrerPolicy="no-referrer"
                    className="h-20 w-20 rounded-2xl object-cover shadow-lg"
                  />
                  <p className="mt-4 text-sm font-extrabold text-slate-900">{pwa.appName}</p>
                  <p className="mt-1 text-[11px] text-slate-600">{pwa.shortName}</p>
                </div>
              </div>

              {/* Android vs iPhone home icons */}
              <div className="flex items-center gap-8">
                <div className="text-center">
                  <img
                    src={pwa.logoDataUrl || '/icon.svg'}
                    alt="Ícone Android"
                    referrerPolicy="no-referrer"
                    className="mx-auto h-12 w-12 rounded-full object-cover shadow"
                  />
                  <p className="mt-1 text-[11px] font-semibold text-slate-600">Android</p>
                </div>
                <div className="text-center">
                  <img
                    src={pwa.logoDataUrl || '/icon.svg'}
                    alt="Ícone iPhone"
                    referrerPolicy="no-referrer"
                    className="mx-auto h-12 w-12 rounded-xl object-cover shadow"
                  />
                  <p className="mt-1 text-[11px] font-semibold text-slate-600">iPhone</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
