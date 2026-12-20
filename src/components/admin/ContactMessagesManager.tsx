import React from 'react';
import { Check, Mail, Trash2 } from 'lucide-react';
import type { ContactMessage, RadioConfig } from '../../types/cms';

interface ContactMessagesManagerProps {
  radio: RadioConfig;
  messages: ContactMessage[];
  onChangeRadio: (next: RadioConfig) => void;
  onChangeMessages: (next: ContactMessage[]) => void;
}

export const ContactMessagesManager: React.FC<ContactMessagesManagerProps> = ({
  radio,
  messages,
  onChangeRadio,
  onChangeMessages,
}) => {
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-extrabold text-slate-900">Contactos e Formulário</h2>
        <p className="text-sm text-slate-500">
          Defina o email de destino do formulário da página <strong>Contacte-nos</strong> e consulte todas as mensagens recebidas.
        </p>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <label className="text-xs font-bold tracking-wide text-slate-600 uppercase">
          Email de destino dos contactos
        </label>
        <div className="mt-2 flex flex-col gap-2 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="email"
              value={radio.contactEmail || ''}
              onChange={(e) => onChangeRadio({ ...radio, contactEmail: e.target.value })}
              placeholder="estudio@radioportugalsarthe.fr"
              className="w-full rounded-lg border border-slate-200 py-2 pl-9 pr-3 text-sm focus:border-[#0C1421] focus:outline-none"
            />
          </div>
          <span className="text-xs text-slate-500">
            Guardado automaticamente. Usado como destinatário no formulário público.
          </span>
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="border-b border-slate-100 bg-slate-50 px-5 py-3 text-xs font-bold text-slate-600">
          Mensagens recebidas ({messages.length})
        </div>
        {messages.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            Ainda não foram enviadas mensagens através do formulário de contactos.
          </div>
        ) : (
          <ul className="divide-y divide-slate-100">
            {messages.map((msg) => (
              <li
                key={msg.id}
                className={`p-4 ${msg.read ? 'bg-white' : 'bg-amber-50/40'}`}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      {!msg.read && (
                        <span className="rounded bg-[#C81E1E] px-1.5 py-0.5 text-[10px] font-bold text-white uppercase">
                          Nova
                        </span>
                      )}
                      <p className="text-sm font-bold text-slate-900">
                        {msg.subject || 'Sem assunto'}
                      </p>
                    </div>
                    <p className="mt-1 text-xs text-slate-600">
                      De: <strong>{msg.name}</strong> ({msg.email}) → Para:{' '}
                      <strong>{msg.recipientEmail}</strong>
                    </p>
                    <p className="mt-2 whitespace-pre-line rounded-lg bg-slate-50 p-3 text-sm text-slate-700">
                      {msg.message}
                    </p>
                    <p className="mt-1.5 text-[11px] text-slate-400 tabular-nums">
                      {msg.createdAt}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <a
                      href={`mailto:${encodeURIComponent(msg.email)}?subject=${encodeURIComponent(
                        `Re: ${msg.subject || 'Contacto'}`
                      )}`}
                      className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
                    >
                      Responder
                    </a>
                    <button
                      type="button"
                      onClick={() =>
                        onChangeMessages(
                          messages.map((m) => (m.id === msg.id ? { ...m, read: !m.read } : m))
                        )
                      }
                      className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-bold ${
                        msg.read
                          ? 'bg-slate-100 text-slate-600'
                          : 'bg-emerald-600 text-white'
                      }`}
                    >
                      <Check className="h-3.5 w-3.5" />
                      {msg.read ? 'Não lida' : 'Marcar lida'}
                    </button>
                    <button
                      type="button"
                      onClick={() => onChangeMessages(messages.filter((m) => m.id !== msg.id))}
                      className="rounded p-1.5 text-rose-600 hover:bg-rose-50"
                      aria-label="Eliminar mensagem"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
};
