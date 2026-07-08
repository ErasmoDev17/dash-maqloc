import { memo } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from 'recharts';
import { formatNumber } from '../utils/formatters.js';

const channelColors = {
  meta: '#F97316',
  google: '#4285F4',
  site: '#00BFA5',
  instagram: '#E040A0',
  whatsapp: '#25D366'
};

const channelLabels = {
  meta: 'Meta Ads',
  google: 'Google Ads',
  site: 'Site',
  instagram: 'Instagram',
  whatsapp: 'WhatsApp'
};

const cardCls = 'rounded-2xl border border-[var(--color-border)] bg-[var(--color-bg-card)] p-4 transition-colors hover:bg-[var(--color-bg-elevated)]';
const cardStyle = { boxShadow: 'var(--shadow-card)' };

const tooltipStyle = {
  background: 'var(--color-bg-elevated)',
  border: '1px solid var(--color-border-strong)',
  borderRadius: 10,
  color: 'var(--color-text-primary)',
  boxShadow: '0 8px 32px rgba(0,0,0,0.45)'
};

const channelKeys = ['meta', 'google', 'site', 'instagram', 'whatsapp'];

function AcquisitionChartsComponent({ monthly = [], channels = [] }) {
  const total = channels.reduce((sum, item) => sum + Number(item.value || 0), 0);

  return (
    <div className="grid gap-4 xl:grid-cols-[1.45fr_0.95fr]">
      <section className={cardCls} style={cardStyle}>
        <div className="mb-3 flex items-start justify-between gap-3">
          <div>
            <h3 className="text-[14px] font-medium text-[var(--color-text-primary)]">Contatos por Canal</h3>
            <p className="text-[12px] text-[var(--color-text-muted)]">Volume mensal por origem de aquisicao</p>
          </div>
          <span className="rounded-full bg-[#FB923C]/10 px-2 py-0.5 text-[10px] font-semibold text-[#F97316] dark:bg-[#FB923C]/15 dark:text-[#FB923C]">
            Jan-Dez
          </span>
        </div>
        <div className="h-56 sm:h-60 lg:h-64">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={monthly} barGap={6} barCategoryGap="8%" margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--color-divider)" strokeWidth={0.8} />
              <XAxis dataKey="monthLabel" stroke="var(--color-text-faint)" fontSize={10} tickLine={false} axisLine={false} />
              <YAxis stroke="var(--color-text-faint)" fontSize={10} tickLine={false} axisLine={false} />
              <Tooltip
                cursor={{ fill: 'rgba(249,115,22,0.08)' }}
                contentStyle={tooltipStyle}
                formatter={(value, name) => [formatNumber(value), channelLabels[name] || name]}
              />
              <Legend iconType="circle" formatter={(value) => channelLabels[value] || value} />
              {channelKeys.map((key) => (
                <Bar key={key} dataKey={key} fill={channelColors[key]} radius={[6, 6, 0, 0]} barSize={10} maxBarSize={28} isAnimationActive={false} />
              ))}
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>

      <section className={cardCls} style={cardStyle}>
        <div className="mb-3">
          <h3 className="text-[14px] font-medium text-[var(--color-text-primary)]">Leads por Canal</h3>
          <p className="text-[12px] text-[var(--color-text-muted)]">Distribuicao por canal de aquisicao</p>
        </div>
        <div className="grid gap-3 md:grid-cols-[0.85fr_1.15fr] xl:grid-cols-1 2xl:grid-cols-[0.9fr_1.1fr]">
          <div className="relative h-40 sm:h-44">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Tooltip contentStyle={tooltipStyle} formatter={(value) => [formatNumber(value), 'Leads']} />
                <Pie data={channels} dataKey="value" nameKey="label" innerRadius={50} outerRadius={72} paddingAngle={3} stroke="none" isAnimationActive={false}>
                  {channels.map((entry) => <Cell key={entry.key} fill={entry.color} />)}
                </Pie>
              </PieChart>
            </ResponsiveContainer>
            <div className="pointer-events-none absolute inset-0 z-10 flex flex-col items-center justify-center text-center leading-none">
              <span className="mb-1 text-[9px] font-bold uppercase tracking-wide text-[var(--color-text-muted)]">Total de leads</span>
              <strong className="block text-3xl font-bold text-[var(--color-text-primary)]">{formatNumber(total)}</strong>
            </div>
          </div>

          <div className="space-y-1.5 self-center">
            {channels.map((item) => (
              <div key={item.key} className="flex items-center justify-between gap-3 rounded-lg border border-[#E5E7EB] px-3 py-1.5 border-[var(--color-border)]">
                <span className="flex min-w-0 items-center gap-2 text-[12px] text-[var(--color-text-muted)]">
                  <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: item.color }} />
                  <span className="truncate">{item.label}</span>
                </span>
                <span className="text-[12px] font-semibold text-[var(--color-text-primary)]">{formatNumber(item.value)}</span>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}

export const AcquisitionCharts = memo(AcquisitionChartsComponent);

