import React, { useState } from 'react';
import { Download, Smartphone, WifiOff, X, Share } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  appName: string;
  compact?: boolean;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ appName, compact = false }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      await install();
    } else {
      setShowGuide(true);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className={
          compact
            ? 'inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 transition hover:border-slate-300 hover:bg-slate-50 whitespace-nowrap shrink-0'
            : 'inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#0C1421] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#162135] whitespace-nowrap'
        }
      >
        <Download className="h-4 w-4 shrink-0" />
        <span>Instalar aplicação</span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-[2px]"
          onClick={() => setShowGuide(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#0C1421] text-white">
                  <Smartphone className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900">Instalar {appName}</h3>
                  <p className="text-xs text-slate-500">Android, iPhone e Computador</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                aria-label="Fechar"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-5 space-y-4 text-sm text-slate-700">
              {isIOS ? (
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                  <p className="font-semibold text-slate-900">No iPhone / iPad (Safari)</p>
                  <ol className="mt-2 list-decimal space-y-1.5 pl-5 text-xs leading-relaxed text-slate-600">
                    <li>
                      Toque no botão <Share className="inline h-3.5 w-3.5 text-slate-700" /> <strong>Partilhar</strong> na barra inferior do Safari.
                    </li>
                    <li>Deslize para baixo e escolha <strong>Adicionar ao Ecrã Principal</strong>.</li>
                    <li>Confirme em <strong>Adicionar</strong> para abrir como aplicação nativa.</li>
                  </ol>
                </div>
              ) : (
                <>
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                    <p className="font-semibold text-slate-900">Android e Computador (Chrome / Edge)</p>
                    <p className="mt-1 text-xs leading-relaxed text-slate-600">
                      Clique no ícone de instalação na barra de endereços do navegador ou no menu <strong>⋮ → Instalar aplicação</strong>.
                    </p>
                  </div>
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                    <p className="font-semibold text-slate-900">iPhone / iPad (Safari)</p>
                    <p className="mt-1 text-xs leading-relaxed text-slate-600">
                      Toque em <strong>Partilhar</strong> e selecione <strong>Adicionar ao Ecrã Principal</strong>.
                    </p>
                  </div>
                </>
              )}
            </div>

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="mt-5 w-full rounded-xl bg-[#0C1421] py-2.5 text-sm font-semibold text-white transition hover:bg-[#162135]"
            >
              Percebi
            </button>
          </div>
        </div>
      )}
    </>
  );
};

export const OfflineBanner: React.FC<{ message?: string }> = ({ message }) => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div className="fixed bottom-4 left-4 z-50 flex max-w-xs items-center gap-2.5 rounded-xl bg-amber-600 px-4 py-2.5 text-xs font-semibold text-white shadow-lg">
      <WifiOff className="h-4 w-4 shrink-0" />
      <span>{message || 'Modo offline — a mostrar dados guardados.'}</span>
    </div>
  );
};
