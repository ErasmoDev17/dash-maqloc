import { useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  Megaphone,
  MessagesSquare,
  Moon,
  RefreshCw,
  Search,
  Settings2,
  Sun
} from 'lucide-react';
import { AcquisitionCharts } from './components/AcquisitionCharts.jsx';
import { CrmView } from './components/CrmView.jsx';
import { DashboardCharts } from './components/DashboardCharts.jsx';
import { KpiCard } from './components/KpiCard.jsx';
import { LeadsTable } from './components/LeadsTable.jsx';
import { OrganicLeadsTable } from './components/OrganicLeadsTable.jsx';
import { RecentContacts } from './components/RecentContacts.jsx';
import { TopAdsTable } from './components/TopAdsTable.jsx';
import { getChatwootConversations, getDashboard, syncMetaAds, syncSupabaseLeads } from './services/api.js';
import { formatCurrency, formatNumber, formatPercent, formatRatio } from './utils/formatters.js';
import { dateOnlyDaysAgo, todayDateOnly } from '../shared/date.js';

const menu = [
  { id: 'dashboard', label: 'Dashboard', icon: BarChart3 },
  { id: 'meta', label: 'Meta Ads', icon: Megaphone },
  { id: 'google', label: 'Google Ads', icon: Search },
  { id: 'crm', label: 'CRM', icon: MessagesSquare }
];

const pages = {
  dashboard: { title: 'Campanhas e Leads WhatsApp', subtitle: 'Monitoramento em tempo real', platform: 'all' },
  meta:      { title: 'Meta Ads', subtitle: 'Leads e performance de campanhas', platform: 'meta' },
  google:    { title: 'Google Ads', subtitle: 'Leads e performance de pesquisa', platform: 'google' },
  crm:       { title: 'CRM', subtitle: 'Atendimento centralizado no Chatwoot', platform: null }
};

const periods = [
  { value: 'today',     label: 'Hoje' },
  { value: 'yesterday', label: 'Ontem' },
  { value: '7d',        label: '7 dias' },
  { value: '30d',       label: '30 dias' },
  { value: 'custom',    label: 'Personalizado' }
];

export default function App() {
  const [activeView, setActiveView]     = useState('dashboard');
  const [theme, setTheme]               = useState(() => localStorage.getItem('theme') || 'dark');
  const [period, setPeriod]             = useState('7d');
  const [customRange, setCustomRange]   = useState({ startDate: '', endDate: '' });
  const [data, setData]                 = useState(null);
  const [crmData, setCrmData]           = useState(null);
  const [crmInboxId, setCrmInboxId]     = useState('');
  const [crmPeriod, setCrmPeriod]       = useState('today');
  const [crmCustomRange, setCrmCustomRange] = useState({ startDate: '', endDate: '' });
  const [loading, setLoading]           = useState(true);
  const [error, setError]               = useState('');
  const [syncingMeta, setSyncingMeta]   = useState(false);
  const [syncingSupabase, setSyncingSupabase] = useState(false);
  const [syncMessage, setSyncMessage]   = useState('');
  const [refreshKey, setRefreshKey]     = useState(0);
  const page = pages[activeView];

  const params = useMemo(
    () => ({ period, platform: page.platform || 'all', ...(period === 'custom' ? customRange : {}) }),
    [period, page.platform, customRange]
  );

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    document.documentElement.classList.toggle('light', theme === 'light');
    localStorage.setItem('theme', theme);
  }, [theme]);

  useEffect(() => {
    if (activeView === 'crm') return undefined;
    let active = true;
    let inFlight = false;
    let controller = null;
    async function load() {
      if (inFlight) return;
      inFlight = true;
      controller = new AbortController();
      try {
        setLoading(true); setError('');
        const d = await getDashboard(params, controller.signal);
        if (active) setData(d);
      } catch (err) {
        if (active && err.name !== 'AbortError') setError(err.message);
      } finally {
        inFlight = false;
        if (active) setLoading(false);
      }
    }
    load();
    const timer = setInterval(load, 7000);
    return () => { active = false; clearInterval(timer); controller?.abort(); };
  }, [activeView, params, refreshKey]);

  useEffect(() => {
    if (activeView !== 'crm') return undefined;
    let active = true;
    let inFlight = false;
    let controller = null;
    async function loadCrm() {
      if (inFlight) return;
      inFlight = true;
      controller = new AbortController();
      try {
        setLoading(true); setError('');
        const d = await getChatwootConversations({ period: crmPeriod, ...(crmInboxId ? { inboxId: crmInboxId } : {}), ...(crmPeriod === 'custom' ? crmCustomRange : {}) }, controller.signal);
        if (active) setCrmData(d);
      } catch (err) {
        if (active && err.name !== 'AbortError') setError(err.message);
      } finally {
        inFlight = false;
        if (active) setLoading(false);
      }
    }
    loadCrm();
    const timer = setInterval(loadCrm, 30000);
    return () => { active = false; clearInterval(timer); controller?.abort(); };
  }, [activeView, crmInboxId, crmPeriod, crmCustomRange, refreshKey]);

  async function handleMetaSync() {
    try {
      if (period === 'custom' && (!customRange.startDate || !customRange.endDate)) {
        setError('Selecione data inicial e final para sincronizar Meta Ads.');
        return;
      }

      setSyncingMeta(true);
      setError('');
      setSyncMessage('');
      const result = await syncMetaAds(getSyncDateRange(period, customRange));
      setSyncMessage(`Meta Ads sincronizado: ${formatNumber(result.synced)} registros salvos.`);
      setRefreshKey((k) => k + 1);
    } catch (err) {
      setError(err.message || 'Erro ao sincronizar Meta Ads.');
    } finally {
      setSyncingMeta(false);
    }
  }

  async function handleSupabaseSync() {
    try {
      setSyncingSupabase(true);
      setError('');
      setSyncMessage('');
      const result = await syncSupabaseLeads(getSyncDateRange(period, customRange));
      setSyncMessage(`Dados do Supabase sincronizados: ${formatNumber(result.synced)} leads e ${formatNumber(result.metricsSynced || 0)} metricas salvas.`);
      setRefreshKey((k) => k + 1);
    } catch (err) {
      setError(err.message || 'Erro ao sincronizar dados do Supabase.');
    } finally {
      setSyncingSupabase(false);
    }
  }
  const summary = data?.summary || {};
  const platformShortLabel = activeView === 'google' ? 'Google' : 'Meta';
  const platformFullLabel = activeView === 'google' ? 'Google Ads' : 'Meta Ads';
  const trafficKpis = [
    { label: 'CTR',        value: formatPercent(summary.ctr),        detail: 'Cliques / impressoes', tone: 'blue'   },
    { label: 'CPC',        value: formatCurrency(summary.cpc),       detail: 'Custo por clique',     tone: 'yellow' },
    { label: 'CPM',        value: formatCurrency(summary.cpm),       detail: 'Custo por mil',        tone: 'red'    },
    { label: 'Alcance',    value: formatNumber(summary.reach),       detail: 'Pessoas alcancadas',   tone: 'green'  },
    { label: 'Frequencia', value: `${formatRatio(summary.frequency)}x`, detail: 'Impressoes / alcance', tone: 'blue' }
  ];
  const leadKpis = [
    { label: 'Conversas Iniciadas', value: formatNumber(summary.metaConversations), detail: `Eventos ${platformFullLabel}`, tone: 'green'  },
    { label: `Leads ${platformShortLabel}`, value: formatNumber(summary.metaLeads), detail: `Leads atribuidos ${platformShortLabel}`, tone: 'blue'   },
    { label: 'Leads Chatwoot',      value: formatNumber(summary.leadsChatwoot),     detail: 'Contatos reais',        tone: 'yellow' },
    { label: 'CPL',                 value: formatCurrency(summary.cpl),             detail: 'Custo por lead',        tone: 'red'    }
  ];
  const financialKpis = [
    { label: 'Valor Usado', value: formatCurrency(summary.spend),    detail: 'Total gasto em anuncios', tone: 'red'    },
    { label: 'Receita',     value: formatCurrency(summary.revenue),  detail: 'Valor atribuido/CRM',      tone: 'green'  },
    { label: `ROAS ${platformShortLabel}`, value: formatRatio(summary.roasMeta), detail: `Retorno atribuido ${platformShortLabel}`, tone: 'blue'   },
    { label: 'ROAS Real',   value: formatRatio(summary.roasReal),    detail: 'Receita / valor usado',    tone: 'yellow' }
  ];  const inputCls = 'h-10 min-w-0 rounded-lg border border-[var(--color-border-strong)] bg-[var(--color-bg-elevated)] px-3 text-sm text-[var(--color-text-primary)] shadow-sm outline-none transition focus:border-[#F97316]/60 focus:ring-2 focus:ring-[#F97316]/10 sm:min-w-32';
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

        <p className="text-center text-[11px] text-[var(--color-text-faint)]">Maqloc ? 2026</p>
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
                  <select value={period} onChange={(e) => setPeriod(e.target.value)} className={`${inputCls} col-span-1`}>
                    {periods.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
                  </select>
                  {period === 'custom' && (
                    <>
                      <input type="date" value={customRange.startDate} onChange={(e) => setCustomRange((r) => ({ ...r, startDate: e.target.value }))} className={`${inputCls} col-span-3 sm:col-span-1`} />
                      <input type="date" value={customRange.endDate}   onChange={(e) => setCustomRange((r) => ({ ...r, endDate: e.target.value }))}   className={`${inputCls} col-span-3 sm:col-span-1`} />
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
                  <select value={crmPeriod} onChange={(e) => setCrmPeriod(e.target.value)} className={inputCls}>
                    {periods.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
                  </select>
                  {crmPeriod === 'custom' && (
                    <>
                      <input type="date" value={crmCustomRange.startDate} onChange={(e) => setCrmCustomRange((r) => ({ ...r, startDate: e.target.value }))} className={inputCls} />
                      <input type="date" value={crmCustomRange.endDate}   onChange={(e) => setCrmCustomRange((r) => ({ ...r, endDate: e.target.value }))}   className={inputCls} />
                    </>
                  )}
                </>
              )}
              <button type="button" title="Atualizar" onClick={() => setRefreshKey((k) => k + 1)} className={iconBtnCls}>
                <RefreshCw size={16} className={loading ? 'animate-spin' : ''} />
              </button>
              <button type="button" title="Alternar tema" onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')} className={iconBtnCls}>
                {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
              </button>
            </div>
          </div>
        </header>

        <section className="space-y-3 bg-[var(--color-bg-page)] p-3 pb-24 transition-colors sm:p-4 lg:p-4 lg:pb-4">
          {error && (
            <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">
              {error}
            </div>
          )}
          {syncMessage && (activeView === 'meta' || activeView === 'dashboard') && (
            <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-300">
              {syncMessage}
            </div>
          )}

          {activeView !== 'crm' && data?.setupWarnings?.length > 0 && (
            <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-300">
              {data.setupWarnings.map((w) => <p key={w}>{w}</p>)}
            </div>
          )}

          {activeView === 'dashboard' && (
            <>
              <AcquisitionCharts monthly={data?.acquisitionMonthly || []} channels={data?.acquisitionChannels || []} />
              <DashboardCharts evolution={data?.evolution || []} funnel={data?.funnel || []} />
              <LeadsTable title="Todos os Leads" description="Meta Ads, Google Ads e leads organicos" rows={data?.leads || []} />
              <OrganicLeadsTable rows={data?.organicLeads || []} />
              <div className="grid gap-4 2xl:grid-cols-[1.4fr_0.9fr]">
                <div className="space-y-5">
                  <TopAdsTable title="Top 10 Meta Ads" platform="meta" rows={data?.topAds?.meta || []} />
                  <TopAdsTable title="Top 10 Google Ads" platform="google" rows={data?.topAds?.google || []} />
                </div>
                <RecentContacts rows={data?.recentLeads || []} />
              </div>
            </>
          )}

          {(activeView === 'meta' || activeView === 'google') && (
            <>
              <MetricSections traffic={trafficKpis} leads={leadKpis} financial={financialKpis} />
              <LeadsTable
                title={`Leads ${activeView === 'meta' ? 'Meta Ads' : 'Google Ads'}`}
                description="Contatos capturados no periodo selecionado"
                rows={data?.leads || []}
              />
              <TopAdsTable
                title={`Top 10 ${activeView === 'meta' ? 'Meta Ads' : 'Google Ads'}`}
                platform={activeView}
                rows={data?.topAds?.[activeView] || []}
              />
            </>
          )}

          {activeView === 'crm' && (
            <CrmView data={crmData} selectedInboxId={crmInboxId} onSelectInbox={setCrmInboxId} period={crmPeriod} customRange={crmCustomRange} />
          )}

          <footer className="flex items-center gap-2 text-xs text-[var(--color-text-faint)]">
            <Settings2 size={13} />
            <span>Atualizacao automatica a cada 7 segundos.</span>
          </footer>
        </section>
      </main>
    </div>
  );
}

function MetricSections({ traffic, leads, financial }) {
  return (
    <div className="space-y-3">
      <KpiGroup title="Trafego" items={traffic} />
      <KpiGroup title="WhatsApp e Leads" items={leads} />
      <KpiGroup title="Financeiro" items={financial} />
    </div>
  );
}

function KpiGroup({ title, items }) {
  return (
    <section className="space-y-2">
      <h3 className="text-sm font-semibold text-[var(--color-text-primary)]">{title}</h3>
      <KpiGrid items={items} />
    </section>
  );
}

function KpiGrid({ items }) {
  return (
    <div className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2 md:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5">
      {items.map((item) => <KpiCard key={item.label} {...item} />)}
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
