import { memo } from 'react';

function StatusBadgeComponent({ className, children }) {
  return (
    <span className={`rounded-full px-2.5 py-1 text-[11px] font-medium ${className}`}>
      {children}
    </span>
  );
}

export const StatusBadge = memo(StatusBadgeComponent);
