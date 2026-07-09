import { memo } from 'react';
import { ExternalLink } from 'lucide-react';
import { safeExternalUrl } from '../utils/url.js';
import { LEAD_STATUS_CLASSES } from '../../shared/constants.js';
import { TableCard } from './TableCard.jsx';
import { StatusBadge } from './StatusBadge.jsx';

function RecentContactsComponent({ rows }) {
  return (
    <TableCard title="Contatos Recentes" description="Leads capturados via WhatsApp e Chatwoot">
      <div className="divide-y divide-[var(--color-divider)]">
        {rows.map((lead) => {
          const url = safeExternalUrl(lead.chatwoot_url);
          return (
          <article key={lead.id} className="grid gap-3 px-5 py-4 transition hover:bg-[var(--color-hover)] sm:grid-cols-[1fr_auto]">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <strong className="text-[13px] font-medium text-[var(--color-text-primary)]">{lead.nome || 'Sem nome'}</strong>
                <StatusBadge className={LEAD_STATUS_CLASSES[lead.status] || LEAD_STATUS_CLASSES.novo}>{lead.status || 'novo'}</StatusBadge>
              </div>
              <p className="mt-1 text-[13px] text-[var(--color-text-muted)]">{lead.telefone}</p>
              <div className="mt-1.5 flex flex-wrap gap-2 text-[12px] text-[var(--color-text-faint)]">
                <span>{originLabel(lead.origem)}</span>
                {leadCity(lead) && <span>{leadCity(lead)}</span>}
                {lead.created_at && <span>{formatDate(lead.created_at)}</span>}
              </div>
            </div>
            {url && (
              <a href={url} target="_blank" rel="noreferrer" title="Abrir conversa" aria-label="Abrir conversa"
                className="grid h-9 w-9 place-items-center rounded-lg border border-[var(--color-border-strong)] text-[var(--color-text-muted)] transition hover:border-[#FB923C] hover:text-[#F97316]">
                <ExternalLink size={15} />
              </a>
            )}
          </article>
          );
        })}
      </div>
    </TableCard>
  );
}

export const RecentContacts = memo(RecentContactsComponent);

function originLabel(v) {
  if (v === 'meta') return 'Meta Ads';
  if (v === 'google') return 'Google Ads';
  return 'Organico';
}

function leadCity(lead) {
  return [lead.cidade, lead.estado].filter(Boolean).join(' / ');
}

function formatDate(v) {
  return v ? new Date(v).toLocaleString('pt-BR') : '';
}
