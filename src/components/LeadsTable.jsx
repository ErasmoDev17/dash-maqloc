import { memo, useEffect, useMemo, useState } from 'react';
import { ExternalLink } from 'lucide-react';
import { safeExternalUrl } from '../utils/url.js';
import { LEAD_STATUS_CLASSES } from '../../shared/constants.js';
import { TableCard } from './TableCard.jsx';
import { StatusBadge } from './StatusBadge.jsx';
import { Pagination } from './Pagination.jsx';

const PAGE_SIZE = 25;

function LeadsTableComponent({ title, description, rows }) {
  const [currentPage, setCurrentPage] = useState(1);
  const safeRows = useMemo(() => rows || [], [rows]);
  const totalPages = Math.max(1, Math.ceil(safeRows.length / PAGE_SIZE));
  const paginated = safeRows.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  useEffect(() => { setCurrentPage(1); }, [safeRows.length, title]);

  return (
    <TableCard title={title} description={description}>
      <div className="overflow-x-auto">
        <table className="min-w-full text-left">
          <thead>
            <tr className="border-b border-[var(--color-border)] border-[var(--color-border-strong)]">
              {['ID', 'Nome', 'Telefone', 'Cidade', 'Origem', 'Data', 'Status', 'Conversa'].map((h) => (
                <th key={h} scope="col" className="px-5 py-3 text-[11px] font-medium uppercase tracking-wide text-[var(--color-text-faint)]">{h}</th>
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
              const url = safeExternalUrl(lead.chatwoot_url);
              const status = lead.status || 'novo';

              return (
                <tr key={lead.id} className="transition hover:bg-[var(--color-hover)]">
                  <td className="whitespace-nowrap px-5 py-3 text-[13px] font-medium text-[var(--color-text-primary)]">{lead.display_id || ''}</td>
                  <td className="max-w-56 px-5 py-3 text-[13px] font-medium text-[var(--color-text-primary)]">{leadName(lead)}</td>
                  <td className="whitespace-nowrap px-5 py-3 text-[13px] text-[var(--color-text-muted)]">{leadPhone(lead)}</td>
                  <td className="whitespace-nowrap px-5 py-3 text-[13px] text-[var(--color-text-muted)]">{leadCity(lead)}</td>
                  <td className="whitespace-nowrap px-5 py-3 text-[13px] text-[var(--color-text-muted)]">{originLabel(lead.origem)}</td>
                  <td className="whitespace-nowrap px-5 py-3 text-[13px] text-[var(--color-text-muted)]">{formatDate(lead.created_at)}</td>
                  <td className="px-5 py-3">
                    <StatusBadge className={LEAD_STATUS_CLASSES[status] || LEAD_STATUS_CLASSES.novo}>{status}</StatusBadge>
                  </td>
                  <td className="px-5 py-3">
                    {url
                      ? <a href={url} target="_blank" rel="noreferrer" title="Abrir conversa" aria-label="Abrir conversa" className="inline-grid h-8 w-8 place-items-center rounded-lg border border-[var(--color-border-strong)] text-[#6B7280] transition hover:border-[#FB923C] hover:text-[#F97316] border-[var(--color-border-strong)] text-[var(--color-text-muted)]"><ExternalLink size={14} /></a>
                      : <span className="text-[#D1D5DB] text-[var(--color-text-faint)]">-</span>}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {totalPages > 1 && (
        <Pagination total={safeRows.length} currentPage={currentPage} totalPages={totalPages} pageSize={PAGE_SIZE} label="leads" onPage={setCurrentPage} />
      )}
    </TableCard>
  );
}

export const LeadsTable = memo(LeadsTableComponent);

function leadName(lead) {
  const name = String(lead.nome || '').trim();
  if (/^Lead Google( - .*| #\d+)$/i.test(name)) return '';
  return name;
}

function leadPhone(lead) {
  const phone = String(lead.telefone || '').trim();
  if (/^google-\d+$/i.test(phone)) return '';
  return phone;
}

function leadCity(lead) {
  return [lead.cidade, lead.estado].filter(Boolean).join(' / ');
}

function originLabel(v) {
  if (v === 'meta') return 'Meta Ads';
  if (v === 'google') return 'Google Ads';
  return 'Organico';
}

function formatDate(v) {
  return v ? new Date(v).toLocaleString('pt-BR') : '';
}