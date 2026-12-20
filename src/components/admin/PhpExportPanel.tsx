import React, { useEffect, useState } from 'react';
import { Download, ShieldCheck, FileCode } from 'lucide-react';

interface PhpFileInfo {
  path: string;
  size: number;
}

export const PhpExportPanel: React.FC = () => {
  const [files, setFiles] = useState<PhpFileInfo[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch('/api/php-files')
      .then((r) => r.json())
      .then((j) => setFiles(Array.isArray(j.files) ? j.files : []))
      .catch(() => setFiles([]))
      .finally(() => setLoading(false));
  }, []);

  const downloadAll = () => {
    files.forEach((f, idx) => {
      window.setTimeout(() => {
        const a = document.createElement('a');
        a.href = `/api/php-file?path=${encodeURIComponent(f.path)}`;
        a.download = f.path.split('/').pop() || f.path;
        document.body.appendChild(a);
        a.click();
        a.remove();
      }, idx * 220);
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-extrabold text-slate-900">Código Bootstrap 5 + PHP 8 + SQLite Protegido</h2>
          <p className="text-sm text-slate-500">
            Site público e painel de administração 100% administrável feitos exclusivamente em <strong>Bootstrap 5 + PHP 8 + SQLite protegido</strong>, com publicação automática de RSS como <strong>Admin</strong>.
          </p>
        </div>
        {files.length > 0 && (
          <button
            type="button"
            onClick={downloadAll}
            className="inline-flex items-center gap-2 rounded-lg bg-[#0C1421] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#162135] whitespace-nowrap"
          >
            <Download className="h-4 w-4" />
            Descarregar todos ({files.length})
          </button>
        )}
      </div>

      <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-5">
        <div className="flex items-start gap-3">
          <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700" />
          <div className="text-sm text-emerald-900 space-y-1">
            <p className="font-bold">Proteção SQLite e publicação RSS incluídas:</p>
            <ul className="list-disc pl-5 text-xs leading-relaxed space-y-0.5">
              <li>Base de dados guardada em <code className="font-mono">storage/radio_portugal_sarthe.sqlite</code> (ou fora de <code className="font-mono">public_html</code> via <code className="font-mono">RPS_DB_PATH</code>).</li>
              <li>Pasta <code className="font-mono">storage/</code> bloqueada por <code className="font-mono">.htaccess</code> (<code className="font-mono">Require all denied</code>) e <code className="font-mono">storage/index.php</code> (403 Forbidden).</li>
              <li>Notícias RSS importadas automaticamente com extração de imagem, prevenção de duplicados e publicadas diretamente como <strong>Admin</strong> (com aprovação manual opcional).</li>
              <li>PDO com queries preparadas, palavras-passe com <code className="font-mono">password_hash()</code>, tokens CSRF, escape XSS e bloqueio de SSRF no leitor RSS.</li>
            </ul>
          </div>
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="border-b border-slate-100 bg-slate-50 px-5 py-3 text-xs font-bold text-slate-600">
          Ficheiros prontos na pasta /php-site/
        </div>
        {loading ? (
          <div className="p-6 text-sm text-slate-500">A listar ficheiros...</div>
        ) : (
          <ul className="divide-y divide-slate-100">
            {files.map((f) => (
              <li key={f.path} className="flex items-center justify-between gap-3 px-5 py-3">
                <div className="flex items-center gap-3 min-w-0">
                  <FileCode className="h-4 w-4 shrink-0 text-slate-500" />
                  <span className="truncate font-mono text-xs font-semibold text-slate-800">
                    {f.path}
                  </span>
                  <span className="text-[11px] text-slate-400 tabular-nums">
                    {(f.size / 1024).toFixed(1)} KB
                  </span>
                </div>
                <a
                  href={`/api/php-file?path=${encodeURIComponent(f.path)}`}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <Download className="h-3.5 w-3.5" />
                  Descarregar
                </a>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
};
