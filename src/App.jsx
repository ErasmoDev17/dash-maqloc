import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  Megaphone,
  MessagesSquare,
  Moon,
  RefreshCw,
  Search,
  Settings2,
  Sprout,
  Sun
} from 'lucide-react';
import { getChatwootConversations, getDashboard, syncChatwootRevenue, syncMetaAds, syncSupabaseLeads } from './services/api.js';
import { phoneKeyBR } from '../shared/phone.js';
import { formatCurrency, formatNumber, formatPercent, formatRatio } from './utils/formatters.js';
import { dateOnlyDaysAgo, todayDateOnly } from '../shared/date.js';
import { useTheme } from './hooks/useTheme.js';
import { usePolling } from './hooks/usePolling.js';

const DashboardView = lazy(() => import('./views/DashboardView.jsx'));
const AdsView = lazy(() => import('./views/AdsView.jsx'));
const OrganicView = lazy(() => import('./views/OrganicView.jsx'));
const CrmView = lazy(() => import('./components/CrmView.jsx').then((m) => ({ default: m.CrmView })));

const menu = [
  { id: 'dashboard', label: 'Dashboard', icon: BarChart3 },
  { id: 'meta', label: 'Meta Ads', icon: Megaphone },
  { id: 'google', label: 'Google Ads', icon: Search },
  { id: 'organico', label: 'Leads Orgânicos', icon: Sprout },
  { id: 'crm', label: 'CRM', icon: MessagesSquare }
];

const pages = {
  dashboard: { title: 'Campanhas e Contatos Maqloc', subtitle: 'Visão Geral', platform: 'all' },
  meta:      { title: 'Meta Ads', subtitle: 'Leads e Métricas', platform: 'meta' },
  google:    { title: 'Google Ads', subtitle: 'Leads e Métricas', platform: 'google' },
  organico:  { title: 'Leads Orgânicos', subtitle: 'Contatos Whatsapp', platform: 'organico' },
  crm:       { title: 'CRM', subtitle: 'Atendimento centralizado no Chatwoot', platform: null }
};

const periods = [
  { value: 'today',     label: 'Hoje' },
  { value: 'yesterday', label: 'Ontem' },
  { value: '7d',        label: '7 dias' },
  { value: '30d',       label: '30 dias' },
  { value: 'custom',    label: 'Personalizado' }
];

const periodValues = periods.map((p) => p.value);
const viewValues = menu.map((m) => m.id);

function getUrlParam(key, validValues, fallback) {
  const value = new URLSearchParams(window.location.search).get(key);
  if (!value) return fallback;
  if (validValues && !validValues.includes(value)) return fallback;
  return value;
}

function getUrlDateRange(startKey, endKey) {
  const params = new URLSearchParams(window.location.search);
  return { startDate: params.get(startKey) || '', endDate: params.get(endKey) || '' };
}

export default function App() {
  const [activeView, setActiveView]     = useState(() => getUrlParam('view', viewValues, 'dashboard'));
  const [theme, setTheme]               = useTheme();
  const [period, setPeriod]             = useState(() => getUrlParam('period', periodValues, '7d'));
  const [customRange, setCustomRange]   = useState(() => getUrlDateRange('start', 'end'));
  const [crmInboxId, setCrmInboxId]     = useState(() => getUrlParam('inbox', null, ''));
  const [crmPeriod, setCrmPeriod]       = useState(() => getUrlParam('crmPeriod', periodValues, 'today'));
  const [crmCustomRange, setCrmCustomRange] = useState(() => getUrlDateRange('crmStart', 'crmEnd'));
  const [syncError, setSyncError]       = useState('');
  const [syncingMeta, setSyncingMeta]   = useState(false);
  const [syncingSupabase, setSyncingSupabase] = useState(false);
  const [syncMessage, setSyncMessage]   = useState('');
  const [refreshKey, setRefreshKey]     = useState(0);
  const page = pages[activeView];

  useEffect(() => {
    const urlParams = new URLSearchParams();
    urlParams.set('view', activeView);

    if (activeView === 'crm') {
      if (crmInboxId) urlParams.set('inbox', crmInboxId);
      urlParams.set('crmPeriod', crmPeriod);
      if (crmPeriod === 'custom') {
        if (crmCustomRange.startDate) urlParams.set('crmStart', crmCustomRange.startDate);
        if (crmCustomRange.endDate) urlParams.set('crmEnd', crmCustomRange.endDate);
      }
    } else {
      urlParams.set('period', period);
      if (period === 'custom') {
        if (customRange.startDate) urlParams.set('start', customRange.startDate);
        if (customRange.endDate) urlParams.set('end', customRange.endDate);
      }
    }

    const newUrl = `${window.location.pathname}?${urlParams.toString()}`;
    window.history.replaceState(null, '', newUrl);
  }, [activeView, period, customRange, crmInboxId, crmPeriod, crmCustomRange]);

  const params = useMemo(
    () => ({ period, platform: page.platform || 'all', ...(period === 'custom' ? customRange : {}) }),
    [period, page.platform, customRange]
  );

  const dashboard = usePolling(
    (signal) => getDashboard(params, signal),
    {
      enabled: activeView !== 'crm',
      intervalMs: 60000,
      deps: [activeView, params, refreshKey],
      isSameData: (prev, next) => prev?.updatedAt === next?.updatedAt
    }
  );

  const crm = usePolling(
    (signal) => getChatwootConversations(
      { period: crmPeriod, ...(crmInboxId ? { inboxId: crmInboxId } : {}), ...(crmPeriod === 'custom' ? crmCustomRange : {}) },
      signal
    ),
    { enabled: activeView === 'crm', intervalMs: 30000, deps: [activeView, crmInboxId, crmPeriod, crmCustomRange, refreshKey] }
  );

  const adsChatwoot = usePolling(
    (signal) => getChatwootConversations(
      { period, ...(period === 'custom' ? customRange : {}) },
      signal
    ),
    { enabled: activeView === 'meta' || activeView === 'google' || activeView === 'organico', intervalMs: 30000, deps: [activeView, period, customRange, refreshKey] }
  );

  const chatwootUrlByPhone = useMemo(() => {
    const map = {};
    for (const conversation of adsChatwoot.data?.conversations || []) {
      const key = phoneKeyBR(conversation.contactPhone);
      if (key && conversation.url && !map[key]) map[key] = conversation.url;
    }
    return map;
  }, [adsChatwoot.data]);

  const data = dashboard.data;
  const crmData = crm.data;
  const loading = activeView === 'crm' ? crm.loading : dashboard.loading;
  const error = syncError || (activeView === 'crm' ? crm.error : dashboard.error);

  async function handleMetaSync() {
    try {
      if (period === 'custom' && (!customRange.startDate || !customRange.endDate)) {
        setSyncError('Selecione data inicial e final para sincronizar Meta Ads.');
        return;
      }

      setSyncingMeta(true);
      setSyncError('');
      setSyncMessage('');
      const result = await syncMetaAds(getSyncDateRange(period, customRange));
      setSyncMessage(`Meta Ads sincronizado: ${formatNumber(result.synced)} registros salvos.`);
      setRefreshKey((k) => k + 1);
    } catch (err) {
      setSyncError(err.message || 'Erro ao sincronizar Meta Ads.');
    } finally {
      setSyncingMeta(false);
    }
  }

  async function handleSupabaseSync() {
    try {
      setSyncingSupabase(true);
      setSyncError('');
      setSyncMessage('');
      const [result, revenueResult] = await Promise.all([
        syncSupabaseLeads(getSyncDateRange(period, customRange)),
        syncChatwootRevenue().catch(() => null)
      ]);
      const revenueSuffix = revenueResult ? ` e ${formatNumber(revenueResult.matched)} valor(es) de venda do Chatwoot atualizados` : '';
      setSyncMessage(`Dados do Supabase sincronizados: ${formatNumber(result.synced)} leads e ${formatNumber(result.metricsSynced || 0)} metricas salvas${revenueSuffix}.`);
      setRefreshKey((k) => k + 1);
    } catch (err) {
      setSyncError(err.message || 'Erro ao sincronizar dados do Supabase.');
    } finally {
      setSyncingSupabase(false);
    }
  }
  const summary = useMemo(() => data?.summary || {}, [data]);
  const platformFullLabel = activeView === 'google' ? 'Google Ads' : 'Meta Ads';
  const trafficKpis = useMemo(() => [
    { label: 'Impressoes', value: formatNumber(summary.impressions), detail: 'Total de impressoes',  tone: 'green'  },
    { label: 'Alcance',    value: formatNumber(summary.reach),       detail: 'Pessoas alcancadas',   tone: 'green'  },
    { label: 'Cliques',    value: formatNumber(summary.clicks),      detail: 'Total de cliques',     tone: 'blue'   },
    { label: 'CPC',        value: formatCurrency(summary.cpc),       detail: 'Custo por clique',     tone: 'yellow' },
    { label: 'CPM',        value: formatCurrency(summary.cpm),       detail: 'Custo por mil',        tone: 'red'    },
    { label: 'CTR',        value: formatPercent(summary.ctr),        detail: 'Cliques / impressoes', tone: 'blue'   },
    // Frequencia (impressoes/alcance) nao vem do Supabase para Google Ads,
    // entao so faz sentido mostrar na aba Meta.
    ...(activeView === 'google' ? [] : [
      { label: 'Frequencia', value: `${formatRatio(summary.frequency)}x`, detail: 'Impressoes / alcance', tone: 'blue' }
    ])
  ], [summary, activeView]);
  const leadKpis = useMemo(() => [
    { label: 'Conversas Iniciadas', value: formatNumber(summary.metaConversations), detail: `Eventos ${platformFullLabel}`, tone: 'green'  },
    { label: 'Custo por Conversas', value: formatCurrency(summary.metaConversations ? summary.spend / summary.metaConversations : 0), detail: 'Valor usado / conversas', tone: 'blue' },
    { label: 'Leads Chatwoot',      value: formatNumber(summary.leadsChatwoot),     detail: 'Contatos reais',        tone: 'yellow' }
  ], [summary, platformFullLabel]);
  const organicOriginKpis = useMemo(() => {
    const funnel = data?.leadFunnel || [];
    const arrivedByChannel = (channel) => funnel.find((row) => row.channel === channel)?.arrived || 0;
    return [
      { label: 'Leads Whatsapp',      value: formatNumber(arrivedByChannel('whatsapp')),  detail: 'Whatsapp direto', tone: 'green'  },
      { label: 'Leads Bio Instagram', value: formatNumber(arrivedByChannel('instagram')), detail: 'UTM da bio do Instagram', tone: 'blue'   },
      { label: 'Leads Site',          value: formatNumber(arrivedByChannel('site')),      detail: 'UTM do site', tone: 'yellow' }
    ];
  }, [data]);
  const organicKpis = useMemo(() => {
    const crm = data?.crmMetrics;
    return [
      { label: 'Contatos Unicos', value: formatNumber(summary.leadsChatwoot), detail: 'Telefones distintos no periodo', tone: 'green'  },
      { label: 'Convertidos',     value: formatNumber((data?.leads || []).filter((lead) => lead.status === 'convertido').length), detail: 'Leads com status convertido', tone: 'blue'   },
      { label: 'Perdidos',        value: formatNumber((data?.leads || []).filter((lead) => lead.status === 'perdido').length), detail: 'Leads com status perdido', tone: 'red'    },
      { label: 'Receita',         value: formatCurrency(summary.revenue),    detail: 'Valor de venda fechado no Chatwoot', tone: 'yellow' },
      { label: 'Receita Bio Instagram', value: formatCurrency(crm?.revenue || 0), detail: 'Negocios ganhos via Instagram', tone: 'green' },
      { label: 'Oportunidades Abertas Bio', value: formatCurrency(crm?.openValue || 0), detail: 'Negocios em aberto via Instagram', tone: 'blue' }
    ];
  }, [summary, data]);
  const financialKpis = useMemo(() => {
    const crm = data?.crmMetrics;
    return [
      { label: 'Valor Usado', value: formatCurrency(summary.spend),    detail: 'Total gasto em anuncios', tone: 'red'    },
      { label: 'ROAS Real',   value: formatRatio(summary.roasReal),    detail: 'Receita / valor usado',    tone: 'yellow' },
      { label: 'Custo por Lead Qualificado', value: formatCurrency(crm?.cplq || 0), detail: 'Investimento / leads qualificados', tone: 'red' },
      { label: 'Receita Gerada', value: formatCurrency(crm?.revenue || 0), detail: 'Negocios ganhos no periodo', tone: 'green' },
      { label: 'ROI', value: formatPercent((crm?.roi || 0) * 100), detail: 'Retorno sobre investimento', tone: 'blue' },
      { label: 'Oportunidades em Aberto', value: formatCurrency(crm?.openValue || 0), detail: 'Negocios em aberto no pipeline', tone: 'yellow' }
    ];
  }, [summary, data]);
  const inputCls = 'h-10 min-w-0 rounded-lg border border-[var(--color-border-strong)] bg-[var(--color-bg-elevated)] px-3 text-sm text-[var(--color-text-primary)] shadow-sm outline-none transition focus:border-[#F97316]/60 focus:ring-2 focus:ring-[#F97316]/10 sm:min-w-32';
  const iconBtnCls = 'grid h-10 w-10 shrink-0 place-items-center rounded-lg border border-[var(--color-border-strong)] bg-[var(--color-bg-elevated)] text-[var(--color-text-muted)] transition hover:border-[#F97316]/40 hover:text-[#F97316]';
  const primaryBtnCls = 'inline-flex h-10 shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-lg border border-[#F97316] bg-[#F97316] px-3 text-sm font-semibold text-[#0D0D0F] shadow-sm transition hover:bg-[#FB923C] disabled:cursor-not-allowed disabled:opacity-60';

  return (
    <div className="min-h-screen bg-[var(--color-bg-page)] text-[var(--color-text-primary)] transition-colors">
      {/* -- Sidebar desktop -- */}
      <aside
        className="fixed inset-y-0 left-0 hidden w-52 border-r border-[var(--color-border)] px-3 py-5 lg:flex lg:flex-col xl:w-56"
        style={{ background: 'var(--gradient-sidebar)' }}
      >
        {/* Logo - fundo branco solido para o PNG funcionar */}
        <div className="mx-auto mb-8 flex h-20 w-20 items-center justify-center overflow-hidden rounded-full border border-[#F97316]/25 bg-white shadow-[0_0_24px_rgba(249,115,22,0.16)]">
          <img src="/maqloc-logo.png" alt="Maqloc" className="h-full w-full object-contain p-2" />
        </div>

        <nav className="flex-1 space-y-1" aria-label="Navegacao principal">
          {menu.map((item) => {
            const Icon = item.icon;
            const active = item.id === activeView;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveView(item.id)}
                className={`flex w-full items-center gap-3 rounded-[10px] px-3 py-2.5 text-left text-sm font-medium transition-all duration-150 ${
                  active
                    ? 'border-l-2 border-[#F97316] bg-[rgba(249,115,22,0.10)] pl-[10px] text-[var(--color-text-primary)] shadow-sm'
                    : 'text-[var(--color-text-muted)] hover:bg-[var(--color-hover)] hover:text-[var(--color-text-primary)]'
                }`}
              >
                <Icon size={17} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <p className="text-center text-[11px] text-[var(--color-text-faint)]">Maqloc © 2026</p>
      </aside>

      {/* -- Conteudo principal -- */}
      {/* -- Navegacao mobile (bottom bar) -- */}
      <nav className="fixed bottom-0 inset-x-0 z-30 border-t border-[var(--color-border)] bg-[var(--color-bg-card)] pb-safe lg:hidden">
        <div className="grid grid-cols-4">
          {menu.map((item) => {
            const Icon = item.icon;
            const active = item.id === activeView;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveView(item.id)}
                className={`flex flex-col items-center gap-1 py-3 text-[11px] font-medium transition ${
                  active ? 'text-[#F97316]' : 'text-[#71717A]'
                }`}
              >
                <Icon size={20} strokeWidth={active ? 2 : 1.5} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      <main className="lg:pl-52 xl:pl-56">
        <header className="sticky top-0 z-20 border-b border-[var(--color-border)] bg-[var(--color-bg-page)]/95 px-3 py-3 backdrop-blur-sm transition-colors sm:px-5 lg:px-6">
          <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
            <div className="flex items-center gap-3">
              <div
                className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full border border-[#F97316]/25 bg-white lg:hidden"
                style={{ background: 'var(--gradient-sidebar)' }}
              >
                <img src="/maqloc-logo.png" alt="Maqloc" className="h-full w-full object-contain p-1" />
              </div>
              <div>
                <p className="text-xs text-[var(--color-text-muted)]">{page.subtitle}</p>
                <h2 className="text-lg font-semibold text-[var(--color-text-primary)] sm:text-xl">{page.title}</h2>
              </div>
            </div>

            <div className="grid grid-cols-[1fr_auto_auto] items-center gap-2 sm:flex sm:flex-wrap sm:justify-end">
              {activeView !== 'crm' && (
                <>
                  <select aria-label="Periodo" value={period} onChange={(e) => setPeriod(e.target.value)} className={`${inputCls} col-span-1`}>
                    {periods.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
                  </select>
                  {period === 'custom' && (
                    <>
                      <input aria-label="Data inicial" type="date" value={customRange.startDate} onChange={(e) => setCustomRange((r) => ({ ...r, startDate: e.target.value }))} className={`${inputCls} col-span-3 sm:col-span-1`} />
                      <input aria-label="Data final" type="date" value={customRange.endDate}   onChange={(e) => setCustomRange((r) => ({ ...r, endDate: e.target.value }))}   className={`${inputCls} col-span-3 sm:col-span-1`} />
                    </>
                  )}
                </>
              )}
              {activeView === 'dashboard' && (
                <button type="button" onClick={handleSupabaseSync} disabled={syncingSupabase} className={primaryBtnCls}>
                  <RefreshCw size={16} className={syncingSupabase ? 'animate-spin' : ''} />
                  <span>{syncingSupabase ? 'Sincronizando' : 'Sincronizar Dados'}</span>
                </button>
              )}
              {activeView === 'meta' && (
                <button type="button" onClick={handleMetaSync} disabled={syncingMeta} className={primaryBtnCls}>
                  <RefreshCw size={16} className={syncingMeta ? 'animate-spin' : ''} />
                  <span>{syncingMeta ? 'Sincronizando' : 'Sincronizar Meta'}</span>
                </button>
              )}
              {activeView === 'crm' && (
                <>
                  <select aria-label="Periodo" value={crmPeriod} onChange={(e) => setCrmPeriod(e.target.value)} className={inputCls}>
                    {periods.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
                  </select>
                  {crmPeriod === 'custom' && (
                    <>
                      <input aria-label="Data inicial" type="date" value={crmCustomRange.startDate} onChange={(e) => setCrmCustomRange((r) => ({ ...r, startDate: e.target.value }))} className={inputCls} />
                      <input aria-label="Data final" type="date" value={crmCustomRange.endDate}   onChange={(e) => setCrmCustomRange((r) => ({ ...r, endDate: e.target.value }))}   className={inputCls} />
                    </>
                  )}
                </>
              )}
              <button type="button" title="Atualizar" aria-label="Atualizar" onClick={() => setRefreshKey((k) => k + 1)} className={iconBtnCls}>
                <RefreshCw size={16} className={loading ? 'animate-spin' : ''} />
              </button>
              <button type="button" title="Alternar tema" aria-label="Alternar tema" onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')} className={iconBtnCls}>
                {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
              </button>
            </div>
          </div>
        </header>

        <section className="space-y-3 bg-[var(--color-bg-page)] p-3 pb-24 transition-colors sm:p-4 lg:p-4 lg:pb-4">
          {error && (
            <div role="alert" className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">
              {error}
            </div>
          )}
          {syncMessage && (activeView === 'meta' || activeView === 'dashboard') && (
            <div role="status" className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-300">
              {syncMessage}
            </div>
          )}

          {activeView !== 'crm' && data?.setupWarnings?.length > 0 && (
            <div role="status" className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-300">
              {data.setupWarnings.map((w) => <p key={w}>{w}</p>)}
            </div>
          )}

          <Suspense fallback={<ViewLoadingFallback />}>
            {activeView === 'dashboard' && <DashboardView data={data} />}

            {(activeView === 'meta' || activeView === 'google') && (
              <AdsView activeView={activeView} trafficKpis={trafficKpis} leadKpis={leadKpis} financialKpis={financialKpis} data={data} chatwootUrlByPhone={chatwootUrlByPhone} />
            )}

            {activeView === 'organico' && (
              <OrganicView originKpis={organicOriginKpis} kpis={organicKpis} data={data} chatwootUrlByPhone={chatwootUrlByPhone} />
            )}

            {activeView === 'crm' && (
              <CrmView data={crmData} selectedInboxId={crmInboxId} onSelectInbox={setCrmInboxId} period={crmPeriod} customRange={crmCustomRange} />
            )}
          </Suspense>

          <footer className="flex items-center gap-2 text-xs text-[var(--color-text-faint)]">
            <Settings2 size={13} />
            <span>Atualizacao automatica a cada 60 segundos.</span>
          </footer>
        </section>
      </main>
    </div>
  );
}

function ViewLoadingFallback() {
  return (
    <div role="status" className="py-16 text-center text-sm text-[var(--color-text-faint)]">
      Carregando...
    </div>
  );
}

function getSyncDateRange(period, customRange) {
  if (period === 'custom' && customRange.startDate && customRange.endDate) {
    return { startDate: customRange.startDate, endDate: customRange.endDate };
  }

  if (period === 'yesterday') {
    const date = dateOnlyDaysAgo(1);
    return { startDate: date, endDate: date };
  }

  const days = period === '30d' ? 29 : period === '7d' ? 6 : 0;
  return { startDate: dateOnlyDaysAgo(days), endDate: todayDateOnly() };
}
