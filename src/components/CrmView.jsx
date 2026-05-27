import { ExternalLink, Globe2, Instagram, MessageCircle, MessageSquare, Smartphone, UserRoundCheck } from 'lucide-react';
import { KpiCard } from './KpiCard.jsx';
import { formatNumber } from '../utils/formatters.js';

const channels = [
  { key: 'instagram', label: 'Chat Instagram', icon: Instagram },
  { key: 'site', label: 'Chat Site', icon: Globe2 },
  { key: 'whatsapp', label: 'Chat WhatsApp', icon: Smartphone }
];

export function CrmView({ data, selectedInboxId, onSelectInbox }) {
  const conversations = data?.conversations || [];
  const inboxes = data?.inboxes || [];
  const unread = conversations.reduce((total, conversation) => total + Number(conversation.unreadCount || 0), 0);
  const activeContacts = conversations.filter((conversation) => conversation.contactName || conversation.contactPhone).length;
  const selectedInbox = inboxes.find((inbox) => String(inbox.id) === String(selectedInboxId));

  return (
    <div className="space-y-5">
      {!data?.configured && (
        <div className="rounded-lg border border-googleYellow/40 bg-googleYellow/10 px-4 py-3 text-sm text-yellow-700 dark:text-googleYellow">
          Configure as credenciais do Chatwoot nos secrets do Worker para consultar conversas.
        </div>
      )}

      <div className="grid gap-5 xl:grid-cols-[220px_1fr]">
        <CrmMenu inboxes={inboxes} selectedInboxId={selectedInboxId} onSelectInbox={onSelectInbox} />

        <div className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-3">
            <KpiCard label="Conversas Abertas" value={formatNumber(conversations.length)} detail={selectedInbox ? selectedInbox.name : 'Todos os canais'} tone="blue" />
            <KpiCard label="Não Lidas" value={formatNumber(unread)} detail="Mensagens aguardando leitura" tone="yellow" />
            <KpiCard label="Contatos Ativos" value={formatNumber(activeContacts)} detail="Leads identificados" tone="green" />
          </div>

          <ConversationsTable conversations={conversations} title={selectedInbox ? selectedInbox.name : 'Conversas'} />
        </div>
      </div>

      <p className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
        <MessageCircle size={14} />
        Dados consultados diretamente do Chatwoot pela API segura do Worker.
      </p>
    </div>
  );
}

function CrmMenu({ inboxes, selectedInboxId, onSelectInbox }) {
  return (
    <aside className="rounded-lg border border-slate-200 bg-white p-3 shadow-sm dark:border-white/10 dark:bg-surface-900">
      <button
        type="button"
        onClick={() => onSelectInbox('')}
        className={`flex w-full items-center gap-2 rounded-lg px-3 py-2.5 text-sm ${!selectedInboxId ? 'bg-meta text-white' : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-white/5'}`}
      >
        <MessageSquare size={17} />
        Conversas
      </button>

      <p className="mt-6 px-3 text-xs font-semibold uppercase text-slate-500 dark:text-slate-400">Canais</p>
      <div className="mt-2 space-y-1">
        {channels.map((channel) => {
          const inbox = matchInbox(inboxes, channel.key);
          const Icon = channel.icon;
          const active = inbox && String(inbox.id) === String(selectedInboxId);

          return (
            <button
              key={channel.key}
              type="button"
              disabled={!inbox}
              onClick={() => inbox && onSelectInbox(String(inbox.id))}
              className={`flex w-full items-center gap-2 rounded-lg px-3 py-2.5 text-left text-sm transition ${
                active
                  ? 'bg-meta/15 text-meta dark:bg-meta/20'
                  : inbox
                    ? 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-white/5'
                    : 'cursor-not-allowed text-slate-400 dark:text-slate-600'
              }`}
              title={inbox ? `Filtrar por ${inbox.name}` : `${channel.label} não localizado no Chatwoot`}
            >
              <Icon size={17} />
              {channel.label}
            </button>
          );
        })}
      </div>
    </aside>
  );
}

function ConversationsTable({ conversations, title }) {
  return (
    <section className="rounded-lg border border-slate-200 bg-white shadow-sm dark:border-white/10 dark:bg-surface-900">
      <div className="flex items-center gap-3 border-b border-slate-200 px-4 py-3 dark:border-white/10">
        <MessageSquare className="text-meta" size={19} />
        <div>
          <h3 className="text-base font-semibold">{title}</h3>
          <p className="text-sm text-slate-500 dark:text-slate-400">Atendimentos abertos no Chatwoot</p>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="min-w-full text-left text-sm">
          <thead className="text-xs uppercase text-slate-500 dark:text-slate-400">
            <tr>
              <th className="px-4 py-3 font-medium">Contato</th>
              <th className="px-4 py-3 font-medium">Telefone</th>
              <th className="px-4 py-3 font-medium">Status</th>
              <th className="px-4 py-3 font-medium">Não lidas</th>
              <th className="px-4 py-3 font-medium">Última atividade</th>
              <th className="px-4 py-3 font-medium">Abrir</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 dark:divide-white/10">
            {conversations.length === 0 && (
              <tr>
                <td colSpan={6} className="px-4 py-7 text-slate-500 dark:text-slate-400">
                  Nenhuma conversa aberta encontrada.
                </td>
              </tr>
            )}
            {conversations.map((conversation) => (
              <tr key={conversation.id} className="hover:bg-slate-50 dark:hover:bg-white/5">
                <td className="px-4 py-3 font-medium">
                  <span className="flex items-center gap-2"><UserRoundCheck size={15} />{conversation.contactName || 'Sem nome'}</span>
                </td>
                <td className="px-4 py-3 text-slate-600 dark:text-slate-300">{conversation.contactPhone || '-'}</td>
                <td className="px-4 py-3">
                  <span className="rounded-full bg-googleGreen/15 px-2 py-1 text-xs text-googleGreen">{conversation.status || 'open'}</span>
                </td>
                <td className="px-4 py-3 text-slate-600 dark:text-slate-300">{conversation.unreadCount || 0}</td>
                <td className="px-4 py-3 text-slate-600 dark:text-slate-300">{formatDate(conversation.lastActivityAt)}</td>
                <td className="px-4 py-3">
                  <a href={conversation.url} target="_blank" rel="noreferrer" title="Abrir no Chatwoot" className="inline-grid h-8 w-8 place-items-center rounded-lg border border-slate-300 text-slate-600 hover:text-meta dark:border-white/10 dark:text-slate-300">
                    <ExternalLink size={15} />
                  </a>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function matchInbox(inboxes, key) {
  return inboxes.find((inbox) => normalize(inbox.name).includes(key));
}

function normalize(value) {
  return String(value || '').toLowerCase().replace(/[^a-z0-9]/g, '');
}

function formatDate(value) {
  if (!value) return '-';
  const number = Number(value);
  const date = Number.isFinite(number) && String(value).length <= 10 ? new Date(number * 1000) : new Date(value);
  return date.toLocaleString('pt-BR');
}
