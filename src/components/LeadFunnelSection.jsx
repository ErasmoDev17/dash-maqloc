import { memo } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from 'recharts';
import { formatNumber } from '../utils/formatters.js';
import { CHANNEL_COLORS, CHANNEL_LABELS } from '../../shared/constants.js';
import { KpiCard } from './KpiCard.jsx';

const cardCls = 'rounded-2xl border border-[var(--color-border)] bg-[var(--color-bg-card)] p-4 transition-colors hover:bg-[var(--color-bg-elevated)]';
const cardStyle = { boxShadow: 'var(--shadow-card)' };

const tooltipStyle = {
  background: 'var(--color-bg-elevated)',
  border: '1px solid var(--color-border-strong)',
  borderRadius: 10,
  color: 'var(--color-text-primary)',
  boxShadow: '0 8px 32px rgba(0,0,0,0.45)'
};

const STAGES = [
  { key: 'arrived',   label: 'Leads Recebidos',    shortLabel: 'Recebidos',      detail: 'Chegaram no periodo',               tone: 'green'  },
  { key: 'started',   label: 'Iniciaram Conversa', shortLabel: 'Iniciaram',      detail: 'Conversa aberta no Chatwoot',       tone: 'blue'   },
  { key: 'inService', label: 'Em Atendimento',     shortLabel: 'Em Atendimento', detail: 'Atendido, qualificado ou agendado', tone: 'yellow' },
  { key: 'closed',    label: 'Fecharam',           shortLabel: 'Fecharam',       detail: 'Status convertido',                 tone: 'red'    }
];

function LeadFunnelSectionComponent({ funnel = [] }) {
  const totals = Object.fromEntries(
    STAGES.map((stage) => [stage.key, funnel.reduce((sum, row) => sum + Number(row[stage.key] || 0), 0)])
  );

  const chartData = STAGES.map((stage) => {
    const entry = { stage: stage.shortLabel };
    for (const row of funnel) entry[row.channel] = Number(row[stage.key] || 0);
    return entry;
  });

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-2.5 min-[420px]:grid-cols-2 md:grid-cols-4">
        {STAGES.map((stage) => (
          <KpiCard key={stage.key} label={stage.label} value={formatNumber(totals[stage.key])} detail={stage.detail} tone={stage.tone} compact />
        ))}
      </div>

      <div className="grid gap-4 xl:grid-cols-[1.05fr_0.95fr]">
        <section className={cardCls} style={cardStyle}>
          <div className="mb-3">
            <h3 className="text-[14px] font-medium text-[var(--color-text-primary)]">Jornada dos Leads por Canal</h3>
            <p className="text-[12px] text-[var(--color-text-muted)]">Do recebimento ao fechamento, por canal de entrada</p>
          </div>
          <div className="h-56 sm:h-60 lg:h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} barGap={6} barCategoryGap="14%" margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--color-divider)" strokeWidth={0.8} />
                <XAxis dataKey="stage" stroke="var(--color-text-faint)" fontSize={10} tickLine={false} axisLine={false} />
                <YAxis stroke="var(--color-text-faint)" fontSize={10} tickLine={false} axisLine={false} allowDecimals={false} />
                <Tooltip
                  cursor={{ fill: 'rgba(249,115,22,0.08)' }}
                  contentStyle={tooltipStyle}
                  formatter={(value, name) => [formatNumber(value), CHANNEL_LABELS[name] || name]}
                />
                <Legend iconType="circle" formatter={(value) => CHANNEL_LABELS[value] || value} />
                {funnel.map((row) => (
                  <Bar key={row.channel} dataKey={row.channel} fill={CHANNEL_COLORS[row.channel]} radius={[6, 6, 0, 0]} barSize={12} maxBarSize={28} isAnimationActive={false} />
                ))}
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className={cardCls} style={cardStyle}>
          <div className="mb-3">
            <h3 className="text-[14px] font-medium text-[var(--color-text-primary)]">Leads por Canal de Entrada</h3>
            <p className="text-[12px] text-[var(--color-text-muted)]">Numeros de cada canal em cada etapa</p>
          </div>
          <div className="overflow-x-auto">
            <table className="min-w-full text-left">
              <thead>
                <tr className="border-b border-[var(--color-border)]">
                  <th scope="col" className="px-3 py-2.5 text-[11px] font-medium uppercase tracking-wide text-[var(--color-text-faint)]">Etapa</th>
                  {funnel.map((row) => (
                    <th key={row.channel} scope="col" className="px-3 py-2.5 text-right text-[11px] font-medium uppercase tracking-wide text-[var(--color-text-faint)]">
                      <span className="inline-flex items-center gap-1.5">
                        <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: CHANNEL_COLORS[row.channel] }} />
                        {CHANNEL_LABELS[row.channel] || row.channel}
                      </span>
                    </th>
                  ))}
                  <th scope="col" className="px-3 py-2.5 text-right text-[11px] font-medium uppercase tracking-wide text-[var(--color-text-faint)]">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--color-divider)]">
                {STAGES.map((stage) => (
                  <tr key={stage.key} className="transition hover:bg-[var(--color-hover)]">
                    <td className="px-3 py-2.5 text-[13px] font-medium text-[var(--color-text-primary)]">{stage.label}</td>
                    {funnel.map((row) => (
                      <td key={row.channel} className="px-3 py-2.5 text-right text-[13px] text-[var(--color-text-muted)]">{formatNumber(row[stage.key])}</td>
                    ))}
                    <td className="px-3 py-2.5 text-right text-[13px] font-semibold text-[var(--color-text-primary)]">{formatNumber(totals[stage.key])}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
}

export const LeadFunnelSection = memo(LeadFunnelSectionComponent);
