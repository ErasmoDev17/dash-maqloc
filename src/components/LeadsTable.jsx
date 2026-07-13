import { memo, useEffect, useMemo, useState } from 'react';
import { ExternalLink } from 'lucide-react';
import { safeExternalUrl } from '../utils/url.js';
import { phoneKeyBR } from '../../shared/phone.js';
import { LEAD_STATUS_CLASSES } from '../../shared/constants.js';
import { TableCard } from './TableCard.jsx';
import { Pagination } from './Pagination.jsx';
import { updateLeadStatus } from '../services/api.js';

const PAGE_SIZE = 25;
const LEAD_STATUS_OPTIONS = Object.keys(LEAD_STATUS_CLASSES);

function LeadsTableComponent({ title, description, rows, chatwootUrlByPhone = null }) {
  const [currentPage, setCurrentPage] = useState(1);
  const [overrides, setOverrides] = useState({});
  const [savingIds, setSavingIds] = useState(() => new Set());
  const [errorIds, setErrorIds] = useState(() => new Set());
  const safeRows = useMemo(() => rows || [], [rows]);
  const totalPages = Math.max(1, Math.ceil(safeRows.length / PAGE_SIZE));
  const paginated = safeRows.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  useEffect(() => { setCurrentPage(1); }, [safeRows.length, title]);

  async function handleStatusChange(lead, newStatus) {
    const previous = overrides[lead.id] ?? lead.status ?? 'novo';
    setOverrides((o) => ({ ...o, [lead.id]: newStatus }));
    setSavingIds((s) => new Set(s).add(lead.id));
    setErrorIds((s) => { const next = new Set(s); next.delete(lead.id); return next; });

    try {
      await updateLeadStatus(lead.id, newStatus);
    } catch (_) {
      setOverrides((o) => ({ ...o, [lead.id]: previous }));
      setErrorIds((s) => new Set(s).add(lead.id));
    } finally {
      setSavingIds((s) => { const next = new Set(s); next.delete(lead.id); return next; });
    }
  }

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
              const chatwootUrl = chatwootUrlByPhone ? chatwootUrlByPhone[phoneKeyBR(lead.telefone)] : null;
              const url = safeExternalUrl(chatwootUrl || lead.chatwoot_url);
              const status = overrides[lead.id] ?? lead.status ?? 'novo';
              const saving = savingIds.has(lead.id);
              const hasError = errorIds.has(lead.id);

              return (
                <tr key={lead.id} className="transition hover:bg-[var(--color-hover)]">
                  <td className="whitespace-nowrap px-5 py-3 text-[13px] font-medium text-[var(--color-text-primary)]">{lead.display_id || ''}</td>
                  <td className="max-w-56 px-5 py-3 text-[13px] font-medium text-[var(--color-text-primary)]">{leadName(lead)}</td>
                  <td className="whitespace-nowrap px-5 py-3 text-[13px] text-[var(--color-text-muted)]">{leadPhone(lead)}</td>
                  <td className="whitespace-nowrap px-5 py-3 text-[13px] text-[var(--color-text-muted)]">{leadCity(lead)}</td>
                  <td className="whitespace-nowrap px-5 py-3 text-[13px] text-[var(--color-text-muted)]">{originLabel(lead.origem)}</td>
                  <td className="whitespace-nowrap px-5 py-3 text-[13px] text-[var(--color-text-muted)]">{formatDate(lead.created_at)}</td>
                  <td className="px-5 py-3">
                    <select
                      aria-label={`Status do lead ${lead.display_id || lead.id}`}
                      value={status}
                      disabled={saving}
                      onChange={(e) => handleStatusChange(lead, e.target.value)}
                      className={`rounded-full border-none px-2.5 py-1 text-[11px] font-medium outline-none transition disabled:opacity-60 ${LEAD_STATUS_CLASSES[status] || LEAD_STATUS_CLASSES.novo}`}
                    >
                      {LEAD_STATUS_OPTIONS.map((option) => (
                        <option key={option} value={option}>{option}</option>
                      ))}
                    </select>
                    {hasError && <p className="mt-1 text-[10px] text-red-400">Falha ao salvar</p>}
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