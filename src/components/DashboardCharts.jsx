import { memo } from 'react';
import {
  Area, AreaChart, Bar, BarChart, CartesianGrid,
  Legend, ResponsiveContainer, Tooltip, XAxis, YAxis
} from 'recharts';
import { formatCurrency, formatNumber, formatRatio } from '../utils/formatters.js';

const tooltipStyle = {
  background: 'var(--color-bg-elevated)',
  border: '1px solid var(--color-border-strong)',
  borderRadius: 10,
  color: 'var(--color-text-primary)',
  boxShadow: '0 8px 32px rgba(0,0,0,0.45)'
};

const cardCls = 'rounded-2xl border border-[var(--color-border)] bg-[var(--color-bg-card)] p-4 transition-colors hover:bg-[var(--color-bg-elevated)]';
const cardStyle = { boxShadow: 'var(--shadow-card)' };

function DashboardChartsComponent({ evolution, funnel }) {
  return (
    <div className="grid gap-4 xl:grid-cols-[1.45fr_0.95fr]">
      <section className={cardCls} style={cardStyle}>
        <div className="mb-3">
          <h3 className="text-[14px] font-medium text-[var(--color-text-primary)]">Evolucao</h3>
          <p className="text-[12px] text-[var(--color-text-muted)]">CPA, ROAS e conversas</p>
        </div>
        <div className="h-56 sm:h-60">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={evolution}>
              <defs>
                <linearGradient id="fillCpa" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#F5A623" stopOpacity={0.18} />
                  <stop offset="95%" stopColor="#F5A623" stopOpacity={0} />
                </linearGradient>
                <linearGradient id="fillConversas" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#F97316" stopOpacity={0.14} />
                  <stop offset="95%" stopColor="#F97316" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--color-divider)" strokeWidth={0.8} />
              <XAxis dataKey="date" stroke="var(--color-text-faint)" fontSize={10} tickLine={false} axisLine={false} />
              <YAxis stroke="var(--color-text-faint)" fontSize={10} tickLine={false} axisLine={false} />
              <Tooltip contentStyle={tooltipStyle} formatter={(v, n) => {
                if (n === 'cpa') return [formatCurrency(v), 'CPA'];
                if (n === 'roas') return [formatRatio(v), 'ROAS'];
                return [formatNumber(v), 'Conversas'];
              }} />
              <Area type="monotone" dataKey="cpa"       stroke="#F5A623" fill="url(#fillCpa)"       strokeWidth={1.8} dot={false} isAnimationActive={false} />
              <Area type="monotone" dataKey="roas"      stroke="#00BFA5" fill="transparent"          strokeWidth={1.8} strokeDasharray="4 2" dot={false} isAnimationActive={false} />
              <Area type="monotone" dataKey="conversas" stroke="#F97316" fill="url(#fillConversas)"  strokeWidth={1.8} dot={false} isAnimationActive={false} />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </section>

      <section className={cardCls} style={cardStyle}>
        <div className="mb-3">
          <h3 className="text-[14px] font-medium text-[var(--color-text-primary)]">Funil de Aquisicao</h3>
          <p className="text-[12px] text-[var(--color-text-muted)]">Do anuncio ao atendimento</p>
        </div>
        <div className="h-56 sm:h-60">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={funnel} layout="vertical" barGap={6} barCategoryGap="20%" margin={{ left: 8, right: 8, top: 2, bottom: 2 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--color-divider)" strokeWidth={0.8} />
              <XAxis type="number" hide />
              <YAxis dataKey="stage" type="category" width={86} stroke="var(--color-text-faint)" fontSize={10} tickLine={false} axisLine={false} />
              <Tooltip
                cursor={{ fill: 'rgba(249,115,22,0.08)' }}
                contentStyle={tooltipStyle}
                formatter={(value, name, item) => {
                  const label = name === 'meta' ? 'Meta Ads' : 'Google Ads';
                  if (item?.payload?.stage === 'Frequancia') return [formatRatio(value), label];
                  return [formatNumber(value), label];
                }}
              />
              <Legend
                iconType="circle"
                wrapperStyle={{ fontSize: 11, color: 'var(--color-text-muted)' }}
                formatter={(value) => (value === 'meta' ? 'Meta Ads' : 'Google Ads')}
              />
              <Bar dataKey="meta" name="meta" fill="#F97316" radius={[0, 6, 6, 0]} barSize={14} isAnimationActive={false} />
              <Bar dataKey="google" name="google" fill="#4285F4" radius={[0, 6, 6, 0]} barSize={14} isAnimationActive={false} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>
    </div>
  );
}

export const DashboardCharts = memo(DashboardChartsComponent);


