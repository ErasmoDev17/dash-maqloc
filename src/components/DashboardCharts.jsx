import { memo } from 'react';
import {
  Area, AreaChart, CartesianGrid, Cell,
  Funnel, FunnelChart, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis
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

const FUNNEL_COLORS = ['#F97316', '#E040A0', '#4285F4', '#5B35B5'];

function FunnelTooltip({ active, payload }) {
  if (!active || !payload?.length) return null;
  const item = payload[0]?.payload;
  if (!item) return null;

  return (
    <div style={tooltipStyle} className="px-3 py-2 text-[12px]">
      <p className="mb-1 font-medium text-[var(--color-text-primary)]">{item.stage}</p>
      <p style={{ color: '#F97316' }}>Meta Ads : {formatNumber(item.meta)}</p>
      <p style={{ color: '#4285F4' }}>Google Ads : {formatNumber(item.google)}</p>
    </div>
  );
}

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
            <FunnelChart>
              <Tooltip content={<FunnelTooltip />} />
              <Funnel data={funnel} dataKey="total" nameKey="stage" isAnimationActive={false}>
                <LabelList dataKey="stage" position="right" fill="var(--color-text-muted)" fontSize={11} stroke="none" />
                {funnel.map((entry, index) => (
                  <Cell key={entry.stage} fill={FUNNEL_COLORS[index % FUNNEL_COLORS.length]} />
                ))}
              </Funnel>
            </FunnelChart>
          </ResponsiveContainer>
        </div>
      </section>
    </div>
  );
}

export const DashboardCharts = memo(DashboardChartsComponent);


