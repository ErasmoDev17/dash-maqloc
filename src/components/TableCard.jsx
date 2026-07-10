import { memo } from 'react';

/**
 * @param {object} props
 * @param {import('react').ReactNode} props.title
 * @param {import('react').ReactNode} props.description
 * @param {import('react').ReactNode} [props.icon] - Icone opcional antes do titulo.
 * @param {import('react').ReactNode} [props.headerExtra] - Conteudo extra no cabecalho (ex.: busca, indicador).
 * @param {boolean} [props.stackOnMobile] - Empilha o cabecalho em telas pequenas (default: false).
 * @param {import('react').ReactNode} props.children
 */
function TableCardComponent({ title, description, icon, headerExtra, stackOnMobile = false, children }) {
  const headerCls = stackOnMobile
    ? 'flex flex-col gap-3 border-b border-[var(--color-border)] px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-5'
    : 'flex items-center justify-between border-b border-[var(--color-border)] px-5 py-4';

  return (
    <section className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-bg-card)] transition-colors" style={{ boxShadow: 'var(--shadow-card)' }}>
      <div className={headerCls}>
        <div className="flex items-center gap-3">
          {icon}
          <div>
            <h3 className="text-[15px] font-medium text-[var(--color-text-primary)]">{title}</h3>
            <p className="text-[13px] text-[var(--color-text-muted)]">{description}</p>
          </div>
        </div>
        {headerExtra}
      </div>
      {children}
    </section>
  );
}

export const TableCard = memo(TableCardComponent);
