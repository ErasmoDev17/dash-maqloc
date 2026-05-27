import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from 'recharts';
import { formatCurrency, formatNumber, formatRatio } from '../utils/formatters.js';

const funnelColors = ['#1877f2', '#4285f4', '#34a853', '#fbbc05', '#ea4335'];

export function DashboardCharts({ evolution, funnel }) {
  return (
    <div className="grid gap-5 xl:grid-cols-[1.6fr_1fr]">
      <section className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm dark:border-white/10 dark:bg-surface-900">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h3 className="text-base font-semibold">Evolução</h3>
            <p className="text-sm text-slate-500 dark:text-slate-400">CPA, ROAS e conversas</p>
          </div>
        </div>
        <div className="h-80">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={evolution}>
              <defs>
                <linearGradient id="metaFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#1877f2" stopOpacity={0.45} />
                  <stop offset="95%" stopColor="#1877f2" stopOpacity={0} />
                </linearGradient>
                <linearGradient id="googleFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#34a853" stopOpacity={0.38} />
                  <stop offset="95%" stopColor="#34a853" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.18)" />
              <XAxis dataKey="date" stroke="#94a3b8" fontSize={12} />
              <YAxis stroke="#94a3b8" fontSize={12} />
              <Tooltip
                contentStyle={{ background: '#111827', border: '1px solid rgba(255,255,255,.12)', borderRadius: 8, color: '#fff' }}
                formatter={(value, name) => {
                  if (name === 'cpa') return [formatCurrency(value), 'CPA'];
                  if (name === 'roas') return [formatRatio(value), 'ROAS'];
                  return [formatNumber(value), 'Conversas'];
                }}
              />
              <Area type="monotone" dataKey="cpa" stroke="#1877f2" fill="url(#metaFill)" strokeWidth={2} />
              <Area type="monotone" dataKey="roas" stroke="#fbbc05" fill="transparent" strokeWidth={2} />
              <Area type="monotone" dataKey="conversas" stroke="#34a853" fill="url(#googleFill)" strokeWidth={2} />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </section>

      <section className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm dark:border-white/10 dark:bg-surface-900">
        <div className="mb-4">
          <h3 className="text-base font-semibold">Funil de Aquisição</h3>
          <p className="text-sm text-slate-500 dark:text-slate-400">Do anúncio ao atendimento</p>
        </div>
        <div className="h-80">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={funnel} layout="vertical" margin={{ left: 18, right: 12 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.18)" />
              <XAxis type="number" hide />
              <YAxis dataKey="stage" type="category" width={110} stroke="#94a3b8" fontSize={12} />
              <Tooltip
                cursor={{ fill: 'rgba(148,163,184,.08)' }}
                contentStyle={{ background: '#111827', border: '1px solid rgba(255,255,255,.12)', borderRadius: 8, color: '#fff' }}
                formatter={(value) => [formatNumber(value), 'Volume']}
              />
              <Bar dataKey="value" radius={[0, 6, 6, 0]}>
                {funnel.map((entry, index) => (
                  <Cell key={entry.stage} fill={funnelColors[index % funnelColors.length]} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>
    </div>
  );
}
