import { memo } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

function PaginationComponent({ total, currentPage, totalPages, pageSize, label, onPage }) {
  const pages = Array.from({ length: totalPages }, (_, i) => i + 1)
    .filter((p) => p === 1 || p === totalPages || Math.abs(p - currentPage) <= 1)
    .reduce((acc, p, idx, arr) => {
      if (idx > 0 && p - arr[idx - 1] > 1) acc.push('...');
      acc.push(p);
      return acc;
    }, []);

  return (
    <div className="flex items-center justify-between border-t border-[var(--color-border)] px-5 py-3">
      <p className="text-[12px] text-[var(--color-text-faint)]">
        {((currentPage - 1) * pageSize) + 1}-{Math.min(currentPage * pageSize, total)} de {total} {label}
      </p>
      <div className="flex items-center gap-1">
        <button
          type="button"
          aria-label="Pagina anterior"
          onClick={() => onPage((p) => Math.max(1, p - 1))}
          disabled={currentPage === 1}
          className="grid h-8 w-8 place-items-center rounded-lg border border-[var(--color-border-strong)] text-[var(--color-text-muted)] transition hover:border-[#FB923C] hover:text-[#F97316] disabled:opacity-40"
        >
          <ChevronLeft size={14} />
        </button>
        {pages.map((item, idx) =>
          item === '...' ? (
            <span key={`ellipsis-${idx}`} className="px-1 text-[12px] text-[var(--color-text-faint)]">...</span>
          ) : (
            <button
              key={item}
              type="button"
              aria-label={`Pagina ${item}`}
              aria-current={currentPage === item ? 'page' : undefined}
              onClick={() => onPage(item)}
              className={`grid h-8 w-8 place-items-center rounded-lg border text-[12px] font-medium transition ${
                currentPage === item
                  ? 'border-[#F97316] bg-[#F97316] text-white'
                  : 'border-[var(--color-border-strong)] text-[var(--color-text-muted)] hover:border-[#FB923C] hover:text-[#F97316]'
              }`}
            >
              {item}
            </button>
          )
        )}
        <button
          type="button"
          aria-label="Proxima pagina"
          onClick={() => onPage((p) => Math.min(totalPages, p + 1))}
          disabled={currentPage === totalPages}
          className="grid h-8 w-8 place-items-center rounded-lg border border-[var(--color-border-strong)] text-[var(--color-text-muted)] transition hover:border-[#FB923C] hover:text-[#F97316] disabled:opacity-40"
        >
          <ChevronRight size={14} />
        </button>
      </div>
    </div>
  );
}

export const Pagination = memo(PaginationComponent);
