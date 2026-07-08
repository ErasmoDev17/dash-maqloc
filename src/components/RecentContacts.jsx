import { memo } from 'react';
import { ExternalLink } from 'lucide-react';
import { safeExternalUrl } from '../utils/url.js';

const statusClass = {
  novo:       'bg-[rgba(91,53,181,0.10)] text-[#F97316]',
  atendido:   'bg-[rgba(74,144,217,0.10)] text-[#4A90D9]',
  qualificado:'bg-[rgba(245,166,35,0.14)] text-[#B7780A]',
  agendado:   'bg-[rgba(0,191,165,0.10)] text-[#00BFA5]',
  convertido: 'bg-[rgba(0,191,165,0.14)] text-[#00876E]'
};

function RecentContactsComponent({ rows }) {
  return (
    <section
      className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-bg-card)] transition-colors"
      style={{ boxShadow: 'var(--shadow-card)' }}
    >
      <div className="border-b border-[var(--color-border)] px-5 py-4 border-[var(--color-border-strong)]">
        <h3 className="text-[15px] font-medium text-[var(--color-text-primary)]">Contatos Recentes</h3>
        <p className="text-[13px] text-[var(--color-text-muted)]">Leads capturados via WhatsApp e Chatwoot</p>
      </div>
      <div className="divide-y divide-[var(--color-divider)]">
        {rows.map((lead) => {
          const url = safeExternalUrl(lead.chatwoot_url);
          return (
          <article key={lead.id} className="grid gap-3 px-5 py-4 transition hover:bg-[var(--color-hover)] sm:grid-cols-[1fr_auto]">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <strong className="text-[13px] font-medium text-[var(--color-text-primary)]">{lead.nome || 'Sem nome'}</strong>
                <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${statusClass[lead.status] || statusClass.novo}`}>
                  {lead.status || 'novo'}
                </span>
              </div>
              <p className="mt-1 text-[13px] text-[var(--color-text-muted)]">{lead.telefone}</p>
              <div className="mt-1.5 flex flex-wrap gap-2 text-[12px] text-[var(--color-text-faint)]">
                <span>?</span>
                <span>?</span>
                <span>?</span>
                <span>?</span>
                <span>?</span>
              </div>
            </div>
            {url && (
              <a href={url} target="_blank" rel="noreferrer"
                className="grid h-9 w-9 place-items-center rounded-lg border border-[var(--color-border-strong)] text-[#6B7280] transition hover:border-[#FB923C] hover:text-[#F97316] border-[var(--color-border-strong)] text-[var(--color-text-muted)]">
                <ExternalLink size={15} />
              </a>
            )}
          </article>
          );
        })}
      </div>
    </section>
  );
}

export const RecentContacts = memo(RecentContactsComponent);

function originLabel(v) {
  if (v === 'meta') return 'Meta Ads';
  if (v === 'google') return 'Google Ads';
  return 'Organico';
}
