import {
  Area, AreaChart, Bar, BarChart, CartesianGrid,
  Cell, ResponsiveContainer, Tooltip, XAxis, YAxis
} from 'recharts';
import { formatCurrency, formatNumber, formatRatio } from '../utils/formatters.js';

const funnelColors = ['#5B35B5', '#7B52D4', '#00BFA5', '#F5A623', '#E040A0'];

const tooltipStyle = {
  background: '#FFFFFF',
  border: '1px solid #E5E7EB',
  borderRadius: 10,
  color: '#1A1A2E',
  boxShadow: '0 4px 20px rgba(59,30,122,0.10)'
};

const cardCls = 'rounded-2xl border border-[#E5E7EB] bg-white p-5 transition-colors dark:border-white/10 dark:bg-[#111827]';
const cardStyle = { boxShadow: 'var(--shadow-card)' };

export function DashboardCharts({ evolution, funnel }) {
  return (
    <div className="grid gap-5 xl:grid-cols-[1.6fr_1fr]">
      <section className={cardCls} style={cardStyle}>
        <div className="mb-4">
          <h3 className="text-[15px] font-medium text-[#1A1A2E] dark:text-slate-100">Evolução</h3>
          <p className="text-[13px] text-[#6B7280] dark:text-slate-400">CPA, ROAS e conversas</p>
        </div>
        <div className="h-72">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={evolution}>
              <defs>
                <linearGradient id="fillCpa" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#F5A623" stopOpacity={0.18} />
                  <stop offset="95%" stopColor="#F5A623" stopOpacity={0} />
                </linearGradient>
                <linearGradient id="fillConversas" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#5B35B5" stopOpacity={0.14} />
                  <stop offset="95%" stopColor="#5B35B5" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" strokeWidth={0.8} />
              <XAxis dataKey="date" stroke="#9CA3AF" fontSize={11} tickLine={false} axisLine={false} />
              <YAxis stroke="#9CA3AF" fontSize={11} tickLine={false} axisLine={false} />
              <Tooltip contentStyle={tooltipStyle} formatter={(v, n) => {
                if (n === 'cpa') return [formatCurrency(v), 'CPA'];
                if (n === 'roas') return [formatRatio(v), 'ROAS'];
                return [formatNumber(v), 'Conversas'];
              }} />
              <Area type="monotone" dataKey="cpa"       stroke="#F5A623" fill="url(#fillCpa)"       strokeWidth={2} dot={false} />
              <Area type="monotone" dataKey="roas"      stroke="#00BFA5" fill="transparent"          strokeWidth={2} strokeDasharray="4 2" dot={false} />
              <Area type="monotone" dataKey="conversas" stroke="#5B35B5" fill="url(#fillConversas)"  strokeWidth={2} dot={false} />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </section>

      <section className={cardCls} style={cardStyle}>
        <div className="mb-4">
          <h3 className="text-[15px] font-medium text-[#1A1A2E] dark:text-slate-100">Funil de Aquisição</h3>
          <p className="text-[13px] text-[#6B7280] dark:text-slate-400">Do anúncio ao atendimento</p>
        </div>
        <div className="h-72">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={funnel} layout="vertical" margin={{ left: 18, right: 12 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" strokeWidth={0.8} />
              <XAxis type="number" hide />
              <YAxis dataKey="stage" type="category" width={110} stroke="#9CA3AF" fontSize={11} tickLine={false} axisLine={false} />
              <Tooltip
                cursor={{ fill: 'rgba(91,53,181,0.04)' }}
                contentStyle={tooltipStyle}
                formatter={(v) => [formatNumber(v), 'Volume']}
              />
              <Bar dataKey="value" radius={[0, 6, 6, 0]}>
                {funnel.map((entry, i) => <Cell key={entry.stage} fill={funnelColors[i % funnelColors.length]} />)}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>
    </div>
  );
}
