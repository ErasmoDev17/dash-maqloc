import { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, ExternalLink } from 'lucide-react';
import { safeExternalUrl } from '../utils/url.js';

const PAGE_SIZE = 25;

const statusClass = {
  novo:        'bg-[rgba(91,53,181,0.10)] text-[#F97316]',
  atendido:    'bg-[rgba(74,144,217,0.10)] text-[#4A90D9]',
  qualificado: 'bg-[rgba(245,166,35,0.14)] text-[#B7780A]',
  agendado:    'bg-[rgba(0,191,165,0.10)] text-[#00BFA5]',
  convertido:  'bg-[rgba(0,191,165,0.14)] text-[#00876E]'
};

export function LeadsTable({ title, description, rows }) {
  const [currentPage, setCurrentPage] = useState(1);
  const safeRows = useMemo(() => rows || [], [rows]);
  const totalPages = Math.max(1, Math.ceil(safeRows.length / PAGE_SIZE));
  const paginated = safeRows.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  useEffect(() => { setCurrentPage(1); }, [safeRows.length, title]);

  return (
    <section
      className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-bg-card)] transition-colors"
      style={{ boxShadow: 'var(--shadow-card)' }}
    >
      <div className="border-b border-[var(--color-border)] px-5 py-4 border-[var(--color-border-strong)]">
        <h3 className="text-[15px] font-medium text-[var(--color-text-primary)]">{title}</h3>
        <p className="text-[13px] text-[var(--color-text-muted)]">{description}</p>
      </div>
      <div className="overflow-x-auto">
        <table className="min-w-full text-left">
          <thead>
            <tr className="border-b border-[var(--color-border)] border-[var(--color-border-strong)]">
              {['ID', 'Nome', 'Telefone', 'Cidade', 'Origem', 'Data', 'Status', 'Conversa'].map((h) => (
                <th key={h} className="px-5 py-3 text-[11px] font-medium uppercase tracking-wide text-[var(--color-text-faint)]">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--color-divider)]">
            {paginated.length === 0 && (
              <tr>
                <td colSpan={8} className="px-5 py-8 text-[13px] text-[var(--color-text-faint)]">
                  Nenhum lead encontrado no periodo selecionado.
                </td>
              </tr>
            )}
            {paginated.map((lead) => {
              const raw = parsePayload(lead.raw_payload);
              const url = safeExternalUrl(lead.chatwoot_url || raw.link_whatsapp || raw.chatwoot_url);
              const status = lead.status || 'novo';

              return (
                <tr key={lead.id} className="transition hover:bg-[var(--color-hover)]">
                  <td className="whitespace-nowrap px-5 py-3 text-[13px] font-medium text-[var(--color-text-primary)]">{raw.id || lead.external_id || lead.id || ''}</td>
                  <td className="max-w-56 px-5 py-3 text-[13px] font-medium text-[var(--color-text-primary)]">{leadName(lead, raw)}</td>
                  <td className="whitespace-nowrap px-5 py-3 text-[13px] text-[var(--color-text-muted)]">{leadPhone(lead, raw)}</td>
                  <td className="whitespace-nowrap px-5 py-3 text-[13px] text-[var(--color-text-muted)]">{leadCity(raw)}</td>
                  <td className="whitespace-nowrap px-5 py-3 text-[13px] text-[var(--color-text-muted)]">{originLabel(lead.origem)}</td>
                  <td className="whitespace-nowrap px-5 py-3 text-[13px] text-[var(--color-text-muted)]">{formatDate(lead.created_at || raw.created_at || raw.data)}</td>
                  <td className="px-5 py-3">
                    <span className={`rounded-full px-2.5 py-1 text-[11px] font-medium ${statusClass[status] || statusClass.novo}`}>
                      {status}
                    </span>
                  </td>
                  <td className="px-5 py-3">
                    {url
                      ? <a href={url} target="_blank" rel="noreferrer" title="Abrir conversa" className="inline-grid h-8 w-8 place-items-center rounded-lg border border-[var(--color-border-strong)] text-[#6B7280] transition hover:border-[#FB923C] hover:text-[#F97316] border-[var(--color-border-strong)] text-[var(--color-text-muted)]"><ExternalLink size={14} /></a>
                      : <span className="text-[#D1D5DB] text-[var(--color-text-faint)]">-</span>}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {totalPages > 1 && (
        <Pagination total={safeRows.length} currentPage={currentPage} totalPages={totalPages} onPage={setCurrentPage} />
      )}
    </section>
  );
}

function Pagination({ total, currentPage, totalPages, onPage }) {
  const pages = Array.from({ length: totalPages }, (_, i) => i + 1)
    .filter((p) => p === 1 || p === totalPages || Math.abs(p - currentPage) <= 1)
    .reduce((acc, p, idx, arr) => {
      if (idx > 0 && p - arr[idx - 1] > 1) acc.push('...');
      acc.push(p);
      return acc;
    }, []);

  return (
    <div className="flex items-center justify-between border-t border-[var(--color-border)] px-5 py-3 border-[var(--color-border-strong)]">
      <p className="text-[12px] text-[#9CA3AF]">
        {((currentPage - 1) * PAGE_SIZE) + 1}-{Math.min(currentPage * PAGE_SIZE, total)} de {total} leads
      </p>
      <div className="flex items-center gap-1">
        <button
          type="button"
          onClick={() => onPage((p) => Math.max(1, p - 1))}
          disabled={currentPage === 1}
          className="grid h-8 w-8 place-items-center rounded-lg border border-[var(--color-border-strong)] text-[#6B7280] transition hover:border-[#FB923C] hover:text-[#F97316] disabled:opacity-40 border-[var(--color-border-strong)] text-[var(--color-text-muted)]"
        >
          <ChevronLeft size={14} />
        </button>
        {pages.map((item, idx) =>
          item === '...' ? (
            <span key={`ellipsis-${idx}`} className="px-1 text-[12px] text-[#9CA3AF]">...</span>
          ) : (
            <button
              key={item}
              type="button"
              onClick={() => onPage(item)}
              className={`grid h-8 w-8 place-items-center rounded-lg border text-[12px] font-medium transition ${
                currentPage === item
                  ? 'border-[#F97316] bg-[#F97316] text-white'
                  : 'border-[#E5E7EB] text-[#6B7280] hover:border-[#FB923C] hover:text-[#F97316] border-[var(--color-border-strong)] text-[var(--color-text-muted)]'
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
          className="grid h-8 w-8 place-items-center rounded-lg border border-[var(--color-border-strong)] text-[#6B7280] transition hover:border-[#FB923C] hover:text-[#F97316] disabled:opacity-40 border-[var(--color-border-strong)] text-[var(--color-text-muted)]"
        >
          <ChevronRight size={14} />
        </button>
      </div>
    </div>
  );
}

function parsePayload(value) {
  try {
    return typeof value === 'string' ? JSON.parse(value || '{}') : (value || {});
  } catch (_) {
    return {};
  }
}

function leadName(lead, raw) {
  const name = String(raw.nome || lead.nome || '').trim();
  if (/^Lead Google( - .*| #\d+)$/i.test(name)) return '';
  return name;
}

function leadPhone(lead, raw) {
  const phone = String(raw.telefone || lead.telefone || '').trim();
  if (/^google-\d+$/i.test(phone)) return '';
  return phone;
}

function leadCity(raw) {
  return [raw.cidade, raw.estado].filter(Boolean).join(' / ');
}

function originLabel(v) {
  if (v === 'meta') return 'Meta Ads';
  if (v === 'google') return 'Google Ads';
  return 'Organico';
}

function formatDate(v) {
  return v ? new Date(v).toLocaleString('pt-BR') : '';
}