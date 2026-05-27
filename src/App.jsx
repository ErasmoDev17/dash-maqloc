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
import { getChatwootConversations, getDashboard } from './services/api.js';
import { formatCurrency, formatNumber, formatPercent, formatRatio } from './utils/formatters.js';

const menu = [
  { id: 'dashboard', label: 'Dashboard', icon: BarChart3 },
  { id: 'meta', label: 'Meta Ads', icon: Megaphone },
  { id: 'google', label: 'Google Ads', icon: Search },
  { id: 'crm', label: 'CRM', icon: MessagesSquare }
];

const pages = {
  dashboard: {
    title: 'Campanhas e Leads WhatsApp',
    subtitle: 'Monitoramento em tempo real',
    platform: 'all'
  },
  meta: {
    title: 'Meta Ads',
    subtitle: 'Leads e performance de campanhas',
    platform: 'meta'
  },
  google: {
    title: 'Google Ads',
    subtitle: 'Leads e performance de pesquisa',
    platform: 'google'
  },
  crm: {
    title: 'CRM',
    subtitle: 'Atendimento centralizado no Chatwoot',
    platform: null
  }
};

const periods = [
  { value: 'today', label: 'Hoje' },
  { value: '7d', label: '7 dias' },
  { value: '30d', label: '30 dias' },
  { value: 'custom', label: 'Personalizado' }
];

export default function App() {
  const [activeView, setActiveView] = useState('dashboard');
  const [theme, setTheme] = useState('dark');
  const [period, setPeriod] = useState('7d');
  const [customRange, setCustomRange] = useState({ startDate: '', endDate: '' });
  const [data, setData] = useState(null);
  const [crmData, setCrmData] = useState(null);
  const [crmInboxId, setCrmInboxId] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);
  const page = pages[activeView];

  const params = useMemo(
    () => ({
      period,
      platform: page.platform || 'all',
      ...(period === 'custom' ? customRange : {})
    }),
    [period, page.platform, customRange]
  );

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
  }, [theme]);

  useEffect(() => {
    if (activeView === 'crm') return undefined;
    let active = true;

    async function load() {
      try {
        setLoading(true);
        setError('');
        const dashboard = await getDashboard(params);
        if (active) setData(dashboard);
      } catch (err) {
        if (active) setError(err.message);
      } finally {
        if (active) setLoading(false);
      }
    }

    load();
    const timer = setInterval(load, 7000);

    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [activeView, params, refreshKey]);

  useEffect(() => {
    if (activeView !== 'crm') return undefined;
    let active = true;

    async function loadCrm() {
      try {
        setLoading(true);
        setError('');
        const conversations = await getChatwootConversations(crmInboxId ? { inboxId: crmInboxId } : {});
        if (active) setCrmData(conversations);
      } catch (err) {
        if (active) setError(err.message);
      } finally {
        if (active) setLoading(false);
      }
    }

    loadCrm();
    const timer = setInterval(loadCrm, 7000);

    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [activeView, crmInboxId, refreshKey]);

  const summary = data?.summary || {};
  const kpis = [
    { label: 'Investimento', value: formatCurrency(summary.investment), detail: 'Mídia paga', tone: 'blue' },
    { label: 'Leads', value: formatNumber(summary.leads), detail: 'Conversas WhatsApp', tone: 'green' },
    { label: 'CPL', value: formatCurrency(summary.cpl), detail: 'Custo por lead', tone: 'yellow' },
    { label: 'Receita', value: formatCurrency(summary.revenue), detail: 'Quando disponível', tone: 'red' },
    { label: 'ROAS', value: formatRatio(summary.roas), detail: 'Receita / investimento', tone: 'green' },
    { label: 'Conversão', value: formatPercent(summary.conversionRate), detail: 'Leads por clique', tone: 'blue' }
  ];

  return (
    <div className="min-h-screen bg-slate-50 text-slate-950 dark:bg-surface-950 dark:text-white">
      <aside className="fixed inset-y-0 left-0 hidden w-64 border-r border-slate-200 bg-white px-4 py-5 dark:border-white/10 dark:bg-surface-900 lg:block">
        <div className="mx-auto grid h-24 w-24 place-items-center overflow-hidden rounded-full border border-slate-200 bg-white shadow-sm">
          <img src="/maqloc-logo.png" alt="Maqloc - Locação de Equipamentos" className="h-full w-full object-contain p-2" />
        </div>

        <nav className="mt-7 space-y-1" aria-label="Navegação principal">
          {menu.map((item) => {
            const Icon = item.icon;
            const active = item.id === activeView;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveView(item.id)}
                className={`flex w-full items-center gap-3 rounded-lg px-3 py-3 text-left text-sm transition ${
                  active
                    ? 'bg-meta text-white shadow-panel'
                    : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-white/5'
                }`}
              >
                <Icon size={18} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>
      </aside>

      <main className="lg:pl-64">
        <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/90 px-4 py-4 backdrop-blur dark:border-white/10 dark:bg-surface-950/90 sm:px-6">
          <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
            <div className="flex items-center gap-4">
              <img src="/maqloc-logo.png" alt="Maqloc" className="h-12 w-auto rounded bg-white p-1 lg:hidden" />
              <div>
                <p className="text-sm text-slate-500 dark:text-slate-400">{page.subtitle}</p>
                <h2 className="text-2xl font-semibold tracking-normal">{page.title}</h2>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {activeView !== 'crm' && (
                <>
                  <select value={period} onChange={(event) => setPeriod(event.target.value)} className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-white/10 dark:bg-surface-850">
                    {periods.map((item) => (
                      <option key={item.value} value={item.value}>{item.label}</option>
                    ))}
                  </select>
                  {period === 'custom' && (
                    <>
                      <input type="date" value={customRange.startDate} onChange={(event) => setCustomRange((range) => ({ ...range, startDate: event.target.value }))} className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-white/10 dark:bg-surface-850" />
                      <input type="date" value={customRange.endDate} onChange={(event) => setCustomRange((range) => ({ ...range, endDate: event.target.value }))} className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-white/10 dark:bg-surface-850" />
                    </>
                  )}
                </>
              )}
              <button type="button" title="Atualizar" onClick={() => setRefreshKey((key) => key + 1)} className="grid h-10 w-10 place-items-center rounded-lg border border-slate-300 bg-white dark:border-white/10 dark:bg-surface-850">
                <RefreshCw size={18} className={loading ? 'animate-spin' : ''} />
              </button>
              <button type="button" title="Alternar tema" onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')} className="grid h-10 w-10 place-items-center rounded-lg border border-slate-300 bg-white dark:border-white/10 dark:bg-surface-850">
                {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
              </button>
            </div>
          </div>
        </header>

        <section className="space-y-5 p-4 sm:p-6">
          {error && <div className="rounded-lg border border-googleRed/40 bg-googleRed/10 px-4 py-3 text-sm text-googleRed">{error}</div>}
          {activeView !== 'crm' && data?.setupWarnings?.length > 0 && (
            <div className="rounded-lg border border-googleYellow/40 bg-googleYellow/10 px-4 py-3 text-sm text-yellow-700 dark:text-googleYellow">
              {data.setupWarnings.map((warning) => <p key={warning}>{warning}</p>)}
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
            <CrmView data={crmData} selectedInboxId={crmInboxId} onSelectInbox={setCrmInboxId} />
          )}

          <footer className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <Settings2 size={14} />
            <span>Atualização automática a cada 7 segundos.</span>
          </footer>
        </section>
      </main>
    </div>
  );
}

function KpiGrid({ items }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-6">
      {items.map((item) => <KpiCard key={item.label} {...item} />)}
    </div>
  );
}
