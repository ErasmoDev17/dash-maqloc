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
import { CrmView } from './components/CrmView.jsx';
import { DashboardCharts } from './components/DashboardCharts.jsx';
import { KpiCard } from './components/KpiCard.jsx';
import { LeadsTable } from './components/LeadsTable.jsx';
import { OrganicLeadsTable } from './components/OrganicLeadsTable.jsx';
import { RecentContacts } from './components/RecentContacts.jsx';
import { TopAdsTable } from './components/TopAdsTable.jsx';
import { getChatwootConversations, getDashboard, syncMetaAds } from './services/api.js';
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
  const [theme, setTheme]               = useState(() => localStorage.getItem('theme') || 'light');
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
  const [syncMessage, setSyncMessage]   = useState('');
const [refreshKey, setRefreshKey]     = useState(0);
  const page = pages[activeView];

  const params = useMemo(
    () => ({ period, platform: page.platform || 'all', ...(period === 'custom' ? customRange : {}) }),
    [period, page.platform, customRange]
  );

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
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
  const summary = data?.summary || {};
  const kpis = [
    { label: 'Investimento', value: formatCurrency(summary.investment), detail: 'Mídia paga',           tone: 'blue'   },
    { label: 'Leads',        value: formatNumber(summary.leads),        detail: 'Conversas WhatsApp',    tone: 'green'  },
    { label: 'CPL',          value: formatCurrency(summary.cpl),        detail: 'Custo por lead',        tone: 'yellow' },
    { label: 'Valor Usado',  value: formatCurrency(summary.investment), detail: 'Total gasto',           tone: 'red'    },
    { label: 'ROAS',         value: formatRatio(summary.roas),          detail: 'Retorno / valor usado', tone: 'green' },
    { label: 'Conversão',    value: formatPercent(summary.conversionRate), detail: 'Leads por clique',   tone: 'blue'   }
  ];

  const inputCls = 'rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 text-sm text-[#1A1A2E] focus:outline-none focus:border-purple-soft dark:border-white/10 dark:bg-[#182033] dark:text-slate-100';
  const iconBtnCls = 'grid h-9 w-9 place-items-center rounded-lg border border-[#E5E7EB] bg-white text-[#6B7280] transition hover:border-purple-soft hover:text-purple-mid dark:border-white/10 dark:bg-[#182033] dark:text-slate-400 dark:hover:text-purple-soft';

    const primaryBtnCls = 'inline-flex h-9 items-center gap-2 whitespace-nowrap rounded-lg border border-purple-mid bg-purple-mid px-3 text-sm font-semibold text-white shadow-sm transition hover:bg-purple-dark disabled:cursor-not-allowed disabled:opacity-60 dark:border-purple-soft dark:bg-purple-mid dark:hover:bg-purple-dark';

  return (
    <div className="min-h-screen bg-[#F5F6FA] text-[#1A1A2E] transition-colors dark:bg-[#0b0f17] dark:text-slate-100">
      {/* ── Sidebar desktop ── */}
      <aside
        className="fixed inset-y-0 left-0 hidden w-56 px-3 py-5 lg:flex lg:flex-col"
        style={{ background: 'var(--gradient-sidebar)' }}
      >
        {/* Logo — fundo branco sólido para o PNG funcionar */}
        <div className="mx-auto mb-8 flex h-20 w-20 items-center justify-center overflow-hidden rounded-full border-2 border-white/40 bg-white shadow-md">
          <img src="/maqloc-logo.png" alt="Maqloc" className="h-full w-full object-contain p-2" />
        </div>

        <nav className="flex-1 space-y-1" aria-label="Navegação principal">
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
                    ? 'bg-white/[0.18] text-white shadow-sm dark:bg-purple-mid/20 dark:text-purple-soft'
                    : 'text-white/70 hover:bg-white/[0.08] hover:text-white/90 dark:text-slate-400 dark:hover:bg-white/[0.05] dark:hover:text-slate-200'
                }`}
              >
                <Icon size={17} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <p className="text-center text-[11px] text-white/40 dark:text-slate-600">Maqloc © 2026</p>
      </aside>

      {/* ── Conteúdo principal ── */}
      {/* ── Navegação mobile (bottom bar) ── */}
      <nav className="fixed bottom-0 inset-x-0 z-30 border-t border-[#E5E7EB] bg-white pb-safe lg:hidden dark:border-white/10 dark:bg-[#111827]">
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
                  active ? 'text-purple-mid' : 'text-[#9CA3AF] dark:text-slate-500'
                }`}
              >
                <Icon size={20} strokeWidth={active ? 2 : 1.5} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      <main className="lg:pl-56">
        <header className="sticky top-0 z-20 border-b border-[#E5E7EB] bg-white/95 px-4 py-3.5 backdrop-blur-sm transition-colors dark:border-white/10 dark:bg-[#111827]/95 sm:px-6">
          <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
            <div className="flex items-center gap-3">
              <div
                className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-white/30 bg-white lg:hidden"
                style={{ background: 'var(--gradient-sidebar)' }}
              >
                <img src="/maqloc-logo.png" alt="Maqloc" className="h-full w-full object-contain p-1" />
              </div>
              <div>
                <p className="text-xs text-[#6B7280] dark:text-slate-400">{page.subtitle}</p>
                <h2 className="text-xl font-semibold">{page.title}</h2>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {activeView !== 'crm' && (
                <>
                  <select value={period} onChange={(e) => setPeriod(e.target.value)} className={inputCls}>
                    {periods.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
                  </select>
                  {period === 'custom' && (
                    <>
                      <input type="date" value={customRange.startDate} onChange={(e) => setCustomRange((r) => ({ ...r, startDate: e.target.value }))} className={inputCls} />
                      <input type="date" value={customRange.endDate}   onChange={(e) => setCustomRange((r) => ({ ...r, endDate: e.target.value }))}   className={inputCls} />
                    </>
                  )}
                </>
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

        <section className="space-y-4 p-3 pb-20 sm:p-4 lg:p-5 lg:pb-5">
          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-600 dark:border-red-900/40 dark:bg-red-900/20 dark:text-red-400">
              {error}
            </div>
          )}
          {syncMessage && activeView === 'meta' && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700 dark:border-emerald-900/40 dark:bg-emerald-900/20 dark:text-emerald-300">
              {syncMessage}
            </div>
          )}

          {activeView !== 'crm' && data?.setupWarnings?.length > 0 && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-700 dark:border-amber-900/40 dark:bg-amber-900/20 dark:text-amber-400">
              {data.setupWarnings.map((w) => <p key={w}>{w}</p>)}
            </div>
          )}

          {activeView === 'dashboard' && (
            <>
              <KpiGrid items={kpis} />
              <DashboardCharts evolution={data?.evolution || []} funnel={data?.funnel || []} />
              <LeadsTable title="Todos os Leads" description="Meta Ads, Google Ads e leads orgânicos" rows={data?.leads || []} />
              <OrganicLeadsTable rows={data?.organicLeads || []} />
              <div className="grid gap-5 2xl:grid-cols-[1.4fr_0.9fr]">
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
              <KpiGrid items={kpis} />
              <DashboardCharts evolution={data?.evolution || []} funnel={data?.funnel || []} />
              <LeadsTable
                title={`Leads ${activeView === 'meta' ? 'Meta Ads' : 'Google Ads'}`}
                description="Contatos capturados no período selecionado"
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

          <footer className="flex items-center gap-2 text-xs text-[#6B7280] dark:text-slate-500">
            <Settings2 size={13} />
            <span>Atualização automática a cada 7 segundos.</span>
          </footer>
        </section>
      </main>
    </div>
  );
}

function KpiGrid({ items }) {
  return (
    <div className="grid gap-3 grid-cols-2 md:grid-cols-3 xl:grid-cols-6">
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
