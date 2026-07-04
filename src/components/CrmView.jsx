import { useState, useMemo, useEffect } from 'react';
import { ChevronLeft, ChevronRight, ExternalLink, Globe2, Instagram, MessageCircle, MessageSquare, Search, Smartphone, Tag, UserRoundCheck } from 'lucide-react';
import { KpiCard } from './KpiCard.jsx';
import { formatNumber } from '../utils/formatters.js';
import { safeExternalUrl } from '../utils/url.js';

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
    <div className="space-y-4">
      {!data?.configured && (
        <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-300">
          Configure as credenciais do Chatwoot nos secrets do Worker para consultar conversas.
        </div>
      )}

      <div className="grid gap-3 xl:grid-cols-[180px_1fr]">
        <CrmMenu inboxes={inboxes} selectedInboxId={selectedInboxId} onSelectInbox={onSelectInbox} />

        <div className="min-w-0 space-y-3">
          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            <KpiCard label="Conversas" value={formatNumber(periodFiltered.length)} detail={selectedInbox ? selectedInbox.name : 'Todos os canais'} tone="blue" />
            <KpiCard label="Nao Lidas" value={formatNumber(unread)} detail="Mensagens aguardando leitura" tone="yellow" />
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

      <p className="flex items-center gap-2 text-[12px] text-[var(--color-text-faint)]">
        <MessageCircle size={13} />
        Dados consultados diretamente do Chatwoot pela API segura do Worker.
      </p>
    </div>
  );
}

function CrmMenu({ inboxes, selectedInboxId, onSelectInbox }) {
  return (
    <aside className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-bg-card)] p-3 transition-colors" style={{ boxShadow: 'var(--shadow-card)' }}>
      <button
        type="button"
        onClick={() => onSelectInbox('')}
        className={`flex w-full items-center gap-2 rounded-[10px] px-3 py-2.5 text-[13px] font-medium transition ${
          !selectedInboxId
            ? 'bg-[rgba(249,115,22,0.10)] text-[#F97316]'
            : 'text-[var(--color-text-muted)] hover:bg-[var(--color-hover)] hover:text-[var(--color-text-primary)]'
        }`}
      >
        <MessageSquare size={16} />
        Conversas
      </button>

      <p className="mt-5 px-3 text-[11px] font-semibold uppercase tracking-wider text-[var(--color-text-faint)]">Canais</p>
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
                  ? 'bg-[rgba(249,115,22,0.10)] text-[#F97316]'
                  : inbox
                    ? 'text-[var(--color-text-muted)] hover:bg-[var(--color-hover)] hover:text-[var(--color-text-primary)]'
                    : 'cursor-not-allowed text-[var(--color-text-faint)] opacity-45'
              }`}
              title={inbox ? `Filtrar por ${inbox.name}` : `${channel.label} nao localizado no Chatwoot`}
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
    <section className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-bg-card)] transition-colors" style={{ boxShadow: 'var(--shadow-card)' }}>
      <div className="flex flex-col gap-3 border-b border-[var(--color-border)] px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
        <div className="flex items-center gap-3">
          <MessageSquare size={18} className="text-[#F97316]" />
          <div>
            <h3 className="text-[15px] font-medium text-[var(--color-text-primary)]">{title}</h3>
            <p className="text-[13px] text-[var(--color-text-muted)]">Atendimentos no Chatwoot</p>
          </div>
        </div>
        <div className="relative w-full sm:w-72">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--color-text-faint)]" />
          <input
            type="text"
            placeholder="Buscar contato, agente, etiqueta..."
            value={search}
            onChange={(e) => onSearch(e.target.value)}
            className="w-full rounded-lg border border-[var(--color-border-strong)] bg-[var(--color-bg-elevated)] py-2 pl-9 pr-3 text-[13px] text-[var(--color-text-primary)] placeholder-[var(--color-text-faint)] outline-none transition focus:border-[#F97316]/50 focus:ring-2 focus:ring-[#F97316]/10"
          />
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="min-w-full text-left">
          <thead>
            <tr className="border-b border-[var(--color-border)]">
              {['Contato', 'Telefone', 'Agente', 'Etiquetas', 'Status', 'Nao lidas', 'Ultima atividade', 'Abrir'].map((h) => (
                <th key={h} className="px-5 py-3 text-[11px] font-medium uppercase tracking-wide text-[var(--color-text-faint)]">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--color-divider)]">
            {conversations.length === 0 && (
              <tr>
                <td colSpan={8} className="px-5 py-8 text-[13px] text-[var(--color-text-faint)]">Nenhuma conversa encontrada.</td>
              </tr>
            )}
            {conversations.map((c) => (
              <tr key={c.id} className="transition hover:bg-[var(--color-hover)]">
                <td className="px-5 py-3">
                  <span className="flex items-center gap-2 text-[13px] font-medium text-[var(--color-text-primary)]">
                    <UserRoundCheck size={14} className="text-[var(--color-text-faint)]" />
                    {c.contactName || 'Sem nome'}
                  </span>
                </td>
                <td className="px-5 py-3 text-[13px] text-[var(--color-text-muted)]">{c.contactPhone || '-'}</td>
                <td className="px-5 py-3 text-[13px] text-[var(--color-text-muted)]">{c.assigneeName || <span className="text-[var(--color-text-faint)]">-</span>}</td>
                <td className="px-5 py-3">
                  {c.labels?.length > 0 ? (
                    <div className="flex flex-wrap gap-1">
                      {c.labels.map((label) => (
                        <span key={label} className="flex items-center gap-1 rounded-full bg-[rgba(249,115,22,0.10)] px-2 py-0.5 text-[11px] font-medium text-[#F97316]">
                          <Tag size={9} />
                          {label}
                        </span>
                      ))}
                    </div>
                  ) : <span className="text-[var(--color-text-faint)]">-</span>}
                </td>
                <td className="px-5 py-3">
                  <span className={`rounded-full px-2.5 py-1 text-[11px] font-medium ${statusBadge(c.status)}`}>{statusLabel(c.status)}</span>
                </td>
                <td className="px-5 py-3 text-[13px] text-[var(--color-text-muted)]">{c.unreadCount || 0}</td>
                <td className="px-5 py-3 text-[13px] text-[var(--color-text-muted)]">{formatDate(c.lastActivityAt)}</td>
                <td className="px-5 py-3">
                  {safeExternalUrl(c.url)
                    ? <a href={safeExternalUrl(c.url)} target="_blank" rel="noreferrer" title="Abrir no Chatwoot" className="inline-grid h-8 w-8 place-items-center rounded-lg border border-[var(--color-border-strong)] text-[var(--color-text-muted)] transition hover:border-[#FB923C] hover:text-[#F97316]">
                        <ExternalLink size={14} />
                      </a>
                    : <span className="text-[var(--color-text-faint)]">-</span>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {totalPages > 1 && (
        <div className="flex items-center justify-between border-t border-[var(--color-border)] px-5 py-3">
          <p className="text-[12px] text-[var(--color-text-faint)]">{((currentPage - 1) * 25) + 1}-{Math.min(currentPage * 25, total)} de {total} conversas</p>
          <div className="flex items-center gap-1">
            <button type="button" onClick={() => onPage((p) => Math.max(1, p - 1))} disabled={currentPage === 1} className="grid h-8 w-8 place-items-center rounded-lg border border-[var(--color-border-strong)] text-[var(--color-text-muted)] transition hover:border-[#FB923C] hover:text-[#F97316] disabled:opacity-40"><ChevronLeft size={14} /></button>
            {Array.from({ length: totalPages }, (_, i) => i + 1)
              .filter((p) => p === 1 || p === totalPages || Math.abs(p - currentPage) <= 1)
              .reduce((acc, p, idx, arr) => {
                if (idx > 0 && p - arr[idx - 1] > 1) acc.push('...');
                acc.push(p);
                return acc;
              }, [])
              .map((item, idx) =>
                item === '...' ? (
                  <span key={`ellipsis-${idx}`} className="px-1 text-[12px] text-[var(--color-text-faint)]">...</span>
                ) : (
                  <button key={item} type="button" onClick={() => onPage(item)} className={`grid h-8 w-8 place-items-center rounded-lg border text-[12px] font-medium transition ${currentPage === item ? 'border-[#F97316] bg-[#F97316] text-[#0D0D0F]' : 'border-[var(--color-border-strong)] text-[var(--color-text-muted)] hover:border-[#FB923C] hover:text-[#F97316]'}`}>{item}</button>
                )
              )}
            <button type="button" onClick={() => onPage((p) => Math.min(totalPages, p + 1))} disabled={currentPage === totalPages} className="grid h-8 w-8 place-items-center rounded-lg border border-[var(--color-border-strong)] text-[var(--color-text-muted)] transition hover:border-[#FB923C] hover:text-[#F97316] disabled:opacity-40"><ChevronRight size={14} /></button>
          </div>
        </div>
      )}
    </section>
  );
}

function statusBadge(status) {
  if (status === 'resolved') return 'bg-[var(--color-bg-elevated)] text-[var(--color-text-muted)]';
  if (status === 'pending') return 'bg-[rgba(245,158,11,0.14)] text-[#F59E0B]';
  if (status === 'snoozed') return 'bg-[rgba(249,115,22,0.10)] text-[#F97316]';
  return 'bg-[rgba(34,197,94,0.12)] text-[#22C55E]';
}

function statusLabel(status) {
  if (status === 'resolved') return 'Resolvido';
  if (status === 'pending') return 'Pendente';
  if (status === 'snoozed') return 'Adiado';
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