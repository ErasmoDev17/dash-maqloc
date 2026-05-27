import { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  BarChart3,
  BellDot,
  DatabaseZap,
  LayoutDashboard,
  Link2,
  ListChecks,
  Moon,
  RefreshCw,
  Settings2,
  Sun
} from 'lucide-react';
import { DashboardCharts } from './components/DashboardCharts.jsx';
import { KpiCard } from './components/KpiCard.jsx';
import { OrganicLeadsTable } from './components/OrganicLeadsTable.jsx';
import { RecentContacts } from './components/RecentContacts.jsx';
import { TopAdsTable } from './components/TopAdsTable.jsx';
import { getDashboard } from './services/api.js';
import { formatCurrency, formatNumber, formatPercent, formatRatio } from './utils/formatters.js';

const menu = [
  { label: 'Painel', icon: LayoutDashboard },
  { label: 'Dashboard', icon: BarChart3 },
  { label: 'Gerenciador', icon: ListChecks },
  { label: 'Integrações', icon: Link2 },
  { label: 'Logs', icon: DatabaseZap }
];

const periods = [
  { value: 'today', label: 'Hoje' },
  { value: '7d', label: '7 dias' },
  { value: '30d', label: '30 dias' },
  { value: 'custom', label: 'Personalizado' }
];

export default function App() {
  const [theme, setTheme] = useState('dark');
  const [period, setPeriod] = useState('7d');
  const [platform, setPlatform] = useState('all');
  const [customRange, setCustomRange] = useState({ startDate: '', endDate: '' });
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);

  const params = useMemo(
    () => ({
      period,
      platform,
      ...(period === 'custom' ? customRange : {})
    }),
    [period, platform, customRange]
  );

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
  }, [theme]);

  useEffect(() => {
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
    const timer = setInterval(() => setRefreshKey((key) => key + 1), 7000);

    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [params, refreshKey]);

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
        <div className="flex items-center gap-3 px-2">
          <div className="grid h-10 w-10 place-items-center rounded-lg bg-googleYellow text-slate-950">
            <Activity size={22} />
          </div>
          <div>
            <p className="text-sm text-slate-500 dark:text-slate-400">Maqloc</p>
            <h1 className="text-lg font-semibold">Performance</h1>
          </div>
        </div>

        <nav className="mt-8 space-y-1">
          {menu.map((item, index) => {
            const Icon = item.icon;
            const active = item.label === 'Dashboard';
            return (
              <button
                key={item.label}
                className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm transition ${
                  active
                    ? 'bg-meta text-white shadow-panel'
                    : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-white/5'
                }`}
              >
                <Icon size={18} />
                <span>{item.label}</span>
                {index === 3 && <BellDot className="ml-auto text-googleRed" size={16} />}
              </button>
            );
          })}
        </nav>
      </aside>

      <main className="lg:pl-64">
        <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/90 px-4 py-4 backdrop-blur dark:border-white/10 dark:bg-surface-950/90 sm:px-6">
          <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
            <div>
              <p className="text-sm text-slate-500 dark:text-slate-400">Monitoramento em tempo real</p>
              <h2 className="text-2xl font-semibold tracking-normal">Campanhas e Leads WhatsApp</h2>
            </div>

            <div className="flex flex-wrap items-center gap-2">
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
              <select value={platform} onChange={(event) => setPlatform(event.target.value)} className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-white/10 dark:bg-surface-850">
                <option value="all">Todas plataformas</option>
                <option value="meta">Meta Ads</option>
                <option value="google">Google Ads</option>
                <option value="organico">Lead Orgânico</option>
              </select>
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
          {data?.setupWarnings?.length > 0 && (
            <div className="rounded-lg border border-googleYellow/40 bg-googleYellow/10 px-4 py-3 text-sm text-yellow-700 dark:text-googleYellow">
              {data.setupWarnings.map((warning) => (
                <p key={warning}>{warning}</p>
              ))}
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-6">
            {kpis.map((item) => <KpiCard key={item.label} {...item} />)}
          </div>

          <DashboardCharts evolution={data?.evolution || []} funnel={data?.funnel || []} />

          <OrganicLeadsTable rows={data?.organicLeads || []} />

          <div className="grid gap-5 2xl:grid-cols-[1.4fr_0.9fr]">
            <div className="space-y-5">
              <TopAdsTable title="Top 10 Meta Ads" platform="meta" rows={data?.topAds?.meta || []} />
              <TopAdsTable title="Top 10 Google Ads" platform="google" rows={data?.topAds?.google || []} />
            </div>
            <RecentContacts rows={data?.recentLeads || []} />
          </div>

          <footer className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <Settings2 size={14} />
            <span>Atualização automática a cada 7 segundos. Último sync: {data?.updatedAt ? new Date(data.updatedAt).toLocaleTimeString('pt-BR') : '-'}</span>
          </footer>
        </section>
      </main>
    </div>
  );
}
