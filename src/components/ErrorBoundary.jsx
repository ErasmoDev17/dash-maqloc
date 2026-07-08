import * as Sentry from '@sentry/react';

export function AppErrorBoundary({ children }) {
  return (
    <Sentry.ErrorBoundary
      fallback={({ resetError }) => (
        <div className="flex min-h-screen items-center justify-center bg-[var(--color-bg-page)] p-6 text-center transition-colors">
          <div className="max-w-md space-y-4">
            <h1 className="text-xl font-semibold text-[var(--color-text-primary)]">Algo deu errado</h1>
            <p className="text-sm text-[var(--color-text-muted)]">
              Ocorreu um erro inesperado ao carregar o dashboard. Tente recarregar a pagina.
            </p>
            <button
              type="button"
              onClick={() => { resetError(); window.location.reload(); }}
              className="inline-flex h-10 items-center justify-center rounded-lg border border-[#F97316] bg-[#F97316] px-4 text-sm font-semibold text-[#0D0D0F] shadow-sm transition hover:bg-[#FB923C]"
            >
              Recarregar pagina
            </button>
          </div>
        </div>
      )}
    >
      {children}
    </Sentry.ErrorBoundary>
  );
}
