import { useState, useMemo, useEffect } from 'react';
import { ChevronLeft, ChevronRight, ExternalLink, Globe2, Instagram, MessageCircle, MessageSquare, Search, Smartphone, Tag, UserRoundCheck } from 'lucide-react';
import { KpiCard } from './KpiCard.jsx';
import { formatNumber } from '../utils/formatters.js';

const channels = [
  { key: 'instagram', label: 'Chat Instagram', icon: Instagram },
  { key: 'site', label: 'Chat Site', icon: Globe2 },
  { key: 'whatsapp', label: 'Chat WhatsApp', icon: Smartphone }
];

function getPeriodRange(period, customRange) {
  const now = new Date();
  const startOfDay = (d) => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; };
  const endOfDay = (d) => { const x = new Date(d); x.setHours(23, 59, 59, 999); return x; };
  if (period === 'custom' && customRange?.startDate && customRange?.endDate) {
    return { start: startOfDay(new Date(customRange.startDate)), end: endOfDay(new Date(customRange.endDate)) };
  }
  if (period === 'today') return { start: startOfDay(now), end: endOfDay(now) };
  if (period === 'yesterday') {
    const y = new Date(now); y.setDate(y.getDate() - 1);
    return { start: startOfDay(y), end: endOfDay(y) };
  }
  if (period === '30d') return { start: new Date(now.getTime() - 29 * 86400000), end: endOfDay(now) };
  return { start: new Date(now.getTime() - 6 * 86400000), end: endOfDay(now) };
}

export function CrmView({ data, selectedInboxId, onSelectInbox, period = 'today', customRange }) {
  const [search, setSearch] = useState('');
  const conversations = useMemo(() => data?.conversations || [], [data?.conversations]);
  const inboxes = useMemo(() => data?.inboxes || [], [data?.inboxes]);
  const selectedInbox = inboxes.find((inbox) => String(inbox.id) === String(selectedInboxId));

  const periodFiltered = useMemo(() => {
    const { start, end } = getPeriodRange(period, customRange);
    return conversations.filter((c) => {
      if (selectedInboxId && String(c.inboxId) !== String(selectedInboxId)) return false;
      if (!c.lastActivityAt) return true;
      const n = Number(c.lastActivityAt);
      const date = Number.isFinite(n) && String(c.lastActivityAt).length <= 10
        ? new Date(n * 1000)
        : new Date(c.lastActivityAt);
      return date >= start && date <= end;
    });
  }, [conversations, period, customRange, selectedInboxId]);

  const unread = periodFiltered.reduce((total, c) => total + Number(c.unreadCount || 0), 0);
  const activeContacts = periodFiltered.filter((c) => c.contactName || c.contactPhone).length;

  const [currentPage, setCurrentPage] = useState(1);
  const PAGE_SIZE = 25;

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return periodFiltered;
    return periodFiltered.filter(
      (c) =>
        (c.contactName || '').toLowerCase().includes(term) ||
        (c.contactPhone || '').toLowerCase().includes(term) ||
        (c.assigneeName || '').toLowerCase().includes(term) ||
        (c.labels || []).some((label) => label.toLowerCase().includes(term))
    );
  }, [periodFiltered, search]);

  useEffect(() => { setCurrentPage(1); }, [filtered.length, period, selectedInboxId]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const paginated = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  return (
    <div className="space-y-5">
      {!data?.configured && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-700">
          Configure as credenciais do Chatwoot nos secrets do Worker para consultar conversas.
        </div>
      )}

      <div className="grid gap-3 lg:grid-cols-[180px_1fr]">
        <CrmMenu inboxes={inboxes} selectedInboxId={selectedInboxId} onSelectInbox={onSelectInbox} theme={undefined} />

        <div className="space-y-3 min-w-0">
          <div className="grid gap-3 grid-cols-3">
            <KpiCard label="Conversas" value={formatNumber(periodFiltered.length)} detail={selectedInbox ? selectedInbox.name : 'Todos os canais'} tone="blue" />
            <KpiCard label="Não Lidas" value={formatNumber(unread)} detail="Mensagens aguardando leitura" tone="yellow" />
            <KpiCard label="Contatos Ativos" value={formatNumber(activeContacts)} detail="Leads identificados" tone="green" />
          </div>

          <ConversationsTable
            conversations={paginated}
            total={filtered.length}
            currentPage={currentPage}
            totalPages={totalPages}
            onPage={setCurrentPage}
            title={selectedInbox ? selectedInbox.name : 'Conversas'}
            search={search}
            onSearch={setSearch}
          />
        </div>
      </div>

      <p className="flex items-center gap-2 text-[12px] text-[#9CA3AF] dark:text-slate-600">
        <MessageCircle size={13} />
        Dados consultados diretamente do Chatwoot pela API segura do Worker.
      </p>
    </div>
  );
}

function CrmMenu({ inboxes, selectedInboxId, onSelectInbox }) {
  return (
    <aside
      className="rounded-2xl border border-[#E5E7EB] bg-white p-3 transition-colors dark:border-white/10 dark:bg-[#111827]"
      style={{ boxShadow: 'var(--shadow-card)' }}
    >
      <button
        type="button"
        onClick={() => onSelectInbox('')}
        className={`flex w-full items-center gap-2 rounded-[10px] px-3 py-2.5 text-[13px] font-medium transition ${
          !selectedInboxId
            ? 'bg-[rgba(91,53,181,0.10)] text-[#5B35B5]'
            : 'text-[#6B7280] hover:bg-[#F5F6FA] hover:text-[#1A1A2E] dark:text-slate-400 dark:hover:bg-white/[0.05] dark:hover:text-slate-200'
        }`}
      >
        <MessageSquare size={16} />
        Conversas
      </button>

      <p className="mt-5 px-3 text-[11px] font-semibold uppercase tracking-wider text-[#9CA3AF]">Canais</p>
      <div className="mt-1.5 space-y-0.5">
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
              className={`flex w-full items-center gap-2 rounded-[10px] px-3 py-2.5 text-left text-[13px] transition ${
                active
                  ? 'bg-[rgba(91,53,181,0.10)] text-[#5B35B5]'
                  : inbox
                    ? 'text-[#6B7280] hover:bg-[#F5F6FA] hover:text-[#1A1A2E] dark:text-slate-400 dark:hover:bg-white/[0.05] dark:hover:text-slate-200'
                    : 'cursor-not-allowed text-[#D1D5DB] dark:text-slate-700'
              }`}
              title={inbox ? `Filtrar por ${inbox.name}` : `${channel.label} não localizado no Chatwoot`}
            >
              <Icon size={16} />
              {channel.label}
            </button>
          );
        })}
      </div>
    </aside>
  );
}

function ConversationsTable({ conversations, total, currentPage, totalPages, onPage, title, search, onSearch }) {
  return (
    <section
      className="rounded-2xl border border-[#E5E7EB] bg-white transition-colors dark:border-white/10 dark:bg-[#111827]"
      style={{ boxShadow: 'var(--shadow-card)' }}
    >
      <div className="flex flex-col gap-3 border-b border-[#E5E7EB] px-5 py-4 dark:border-white/10 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <MessageSquare size={18} className="text-[#5B35B5]" />
          <div>
            <h3 className="text-[15px] font-medium text-[#1A1A2E] dark:text-slate-100">{title}</h3>
            <p className="text-[13px] text-[#6B7280] dark:text-slate-400">Atendimentos no Chatwoot</p>
          </div>
        </div>
        <div className="relative w-full sm:w-64">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#9CA3AF]" />
          <input
            type="text"
            placeholder="Buscar contato, agente, etiqueta..."
            value={search}
            onChange={(e) => onSearch(e.target.value)}
            className="w-full rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] py-2 pl-9 pr-3 text-[13px] placeholder-[#9CA3AF] focus:border-purple-soft focus:outline-none dark:border-white/10 dark:bg-[#182033] dark:text-slate-100 dark:placeholder-slate-500"
          />
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="min-w-full text-left">
          <thead>
            <tr className="border-b border-[#E5E7EB] dark:border-white/10">
              {['Contato', 'Telefone', 'Agente', 'Etiquetas', 'Status', 'Não lidas', 'Última atividade', 'Abrir'].map((h) => (
                <th key={h} className="px-5 py-3 text-[11px] font-medium uppercase tracking-wide text-[#9CA3AF] dark:text-slate-500">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F3F4F6] dark:divide-white/[0.06]">
            {conversations.length === 0 && (
              <tr>
                <td colSpan={8} className="px-5 py-8 text-[13px] text-[#9CA3AF]">
                  Nenhuma conversa encontrada.
                </td>
              </tr>
            )}
            {conversations.map((c) => (
              <tr key={c.id} className="transition hover:bg-[#F9FAFB] dark:hover:bg-white/[0.03]">
                <td className="px-5 py-3">
                  <span className="flex items-center gap-2 text-[13px] font-medium text-[#1A1A2E] dark:text-slate-100">
                    <UserRoundCheck size={14} className="text-[#9CA3AF] dark:text-slate-500" />
                    {c.contactName || 'Sem nome'}
                  </span>
                </td>
                <td className="px-5 py-3 text-[13px] text-[#6B7280] dark:text-slate-400">{c.contactPhone || '-'}</td>
                <td className="px-5 py-3 text-[13px] text-[#6B7280] dark:text-slate-400">
                  {c.assigneeName || <span className="text-[#D1D5DB] dark:text-slate-600">—</span>}
                </td>
                <td className="px-5 py-3">
                  {c.labels?.length > 0 ? (
                    <div className="flex flex-wrap gap-1">
                      {c.labels.map((label) => (
                        <span key={label} className="flex items-center gap-1 rounded-full bg-[rgba(91,53,181,0.08)] px-2 py-0.5 text-[11px] font-medium text-[#5B35B5] dark:bg-purple-mid/20 dark:text-purple-soft">
                          <Tag size={9} />
                          {label}
                        </span>
                      ))}
                    </div>
                  ) : <span className="text-[#D1D5DB] dark:text-slate-600">—</span>}
                </td>
                <td className="px-5 py-3">
                  <span className={`rounded-full px-2.5 py-1 text-[11px] font-medium ${statusBadge(c.status)}`}>
                    {statusLabel(c.status)}
                  </span>
                </td>
                <td className="px-5 py-3 text-[13px] text-[#6B7280] dark:text-slate-400">{c.unreadCount || 0}</td>
                <td className="px-5 py-3 text-[13px] text-[#6B7280] dark:text-slate-400">{formatDate(c.lastActivityAt)}</td>
                <td className="px-5 py-3">
                  <a
                    href={c.url}
                    target="_blank"
                    rel="noreferrer"
                    title="Abrir no Chatwoot"
                    className="inline-grid h-8 w-8 place-items-center rounded-lg border border-[#E5E7EB] text-[#6B7280] transition hover:border-purple-soft hover:text-purple-mid dark:border-white/10 dark:text-slate-400"
                  >
                    <ExternalLink size={14} />
                  </a>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {totalPages > 1 && (
        <div className="flex items-center justify-between border-t border-[#E5E7EB] px-5 py-3 dark:border-white/10">
          <p className="text-[12px] text-[#9CA3AF]">
            {((currentPage - 1) * 25) + 1}–{Math.min(currentPage * 25, total)} de {total} conversas
          </p>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => onPage((p) => Math.max(1, p - 1))}
              disabled={currentPage === 1}
              className="grid h-8 w-8 place-items-center rounded-lg border border-[#E5E7EB] text-[#6B7280] transition hover:border-purple-soft hover:text-purple-mid disabled:opacity-40"
            >
              <ChevronLeft size={14} />
            </button>
            {Array.from({ length: totalPages }, (_, i) => i + 1)
              .filter((p) => p === 1 || p === totalPages || Math.abs(p - currentPage) <= 1)
              .reduce((acc, p, idx, arr) => {
                if (idx > 0 && p - arr[idx - 1] > 1) acc.push('...');
                acc.push(p);
                return acc;
              }, [])
              .map((item, idx) =>
                item === '...' ? (
                  <span key={`ellipsis-${idx}`} className="px-1 text-[12px] text-[#9CA3AF]">…</span>
                ) : (
                  <button
                    key={item}
                    type="button"
                    onClick={() => onPage(item)}
                    className={`grid h-8 w-8 place-items-center rounded-lg border text-[12px] font-medium transition ${
                      currentPage === item
                        ? 'border-purple-mid bg-purple-mid text-white'
                        : 'border-[#E5E7EB] text-[#6B7280] hover:border-purple-soft hover:text-purple-mid'
                    }`}
                  >
                    {item}
                  </button>
                )
              )}
            <button
              type="button"
              onClick={() => onPage((p) => Math.min(totalPages, p + 1))}
              disabled={currentPage === totalPages}
              className="grid h-8 w-8 place-items-center rounded-lg border border-[#E5E7EB] text-[#6B7280] transition hover:border-purple-soft hover:text-purple-mid disabled:opacity-40"
            >
              <ChevronRight size={14} />
            </button>
          </div>
        </div>
      )}
    </section>
  );
}

function statusBadge(status) {
  if (status === 'resolved') return 'bg-[#F3F4F6] text-[#6B7280]';
  if (status === 'pending')  return 'bg-[rgba(245,166,35,0.14)] text-[#B7780A]';
  if (status === 'snoozed')  return 'bg-[rgba(91,53,181,0.10)] text-[#5B35B5]';
  return 'bg-[rgba(0,191,165,0.10)] text-[#00876E]';
}

function statusLabel(status) {
  if (status === 'resolved') return 'Resolvido';
  if (status === 'pending')  return 'Pendente';
  if (status === 'snoozed')  return 'Adiado';
  return 'Aberto';
}

function matchInbox(inboxes, key) {
  return inboxes.find((inbox) => normalize(inbox.name).includes(key));
}

function normalize(value) {
  return String(value || '').toLowerCase().replace(/[^a-z0-9]/g, '');
}

function formatDate(value) {
  if (!value) return '-';
  const n = Number(value);
  const date = Number.isFinite(n) && String(value).length <= 10 ? new Date(n * 1000) : new Date(value);
  return date.toLocaleString('pt-BR');
}
