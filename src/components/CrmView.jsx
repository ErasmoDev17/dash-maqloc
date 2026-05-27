import { ExternalLink, MessageCircle, MessageSquare, UserRoundCheck } from 'lucide-react';
import { KpiCard } from './KpiCard.jsx';
import { formatNumber } from '../utils/formatters.js';

export function CrmView({ data }) {
  const conversations = data?.conversations || [];
  const unread = conversations.reduce((total, conversation) => total + Number(conversation.unreadCount || 0), 0);
  const activeContacts = conversations.filter((conversation) => conversation.contactName || conversation.contactPhone).length;

  return (
    <div className="space-y-5">
      {!data?.configured && (
        <div className="rounded-lg border border-googleYellow/40 bg-googleYellow/10 px-4 py-3 text-sm text-yellow-700 dark:text-googleYellow">
          Configure as credenciais do Chatwoot nos secrets do Worker para consultar conversas.
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-3">
        <KpiCard label="Conversas Abertas" value={formatNumber(conversations.length)} detail="Atendimentos no Chatwoot" tone="blue" />
        <KpiCard label="Não Lidas" value={formatNumber(unread)} detail="Mensagens aguardando leitura" tone="yellow" />
        <KpiCard label="Contatos Ativos" value={formatNumber(activeContacts)} detail="Leads identificados" tone="green" />
      </div>

      <section className="rounded-lg border border-slate-200 bg-white shadow-sm dark:border-white/10 dark:bg-surface-900">
        <div className="flex items-center gap-3 border-b border-slate-200 px-4 py-3 dark:border-white/10">
          <MessageSquare className="text-meta" size={19} />
          <div>
            <h3 className="text-base font-semibold">Conversas Recentes</h3>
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

      <p className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
        <MessageCircle size={14} />
        Dados consultados diretamente do Chatwoot pela API segura do Worker.
      </p>
    </div>
  );
}

function formatDate(value) {
  if (!value) return '-';
  const number = Number(value);
  const date = Number.isFinite(number) && String(value).length <= 10 ? new Date(number * 1000) : new Date(value);
  return date.toLocaleString('pt-BR');
}
