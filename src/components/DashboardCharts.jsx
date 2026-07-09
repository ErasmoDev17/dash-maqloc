import { memo, useState } from 'react';
import {
  Area, AreaChart, CartesianGrid,
  ResponsiveContainer, Tooltip, XAxis, YAxis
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

const FUNNEL_COLORS = ['#F97316', '#E040A0', '#4285F4', '#5B35B5', '#25D366'];
const FUNNEL_MIN_WIDTH_PCT = 30;
const FUNNEL_VIEW_WIDTH = 400;
const FUNNEL_VIEW_HEIGHT = 220;
const FUNNEL_GAP = 6;

function AcquisitionFunnel({ data }) {
  const [hovered, setHovered] = useState(null);
  const n = data.length;
  const bandHeight = (FUNNEL_VIEW_HEIGHT - (n - 1) * FUNNEL_GAP) / n;
  const widthStep = (100 - FUNNEL_MIN_WIDTH_PCT) / n;

  return (
    <div className="relative h-full w-full">
      <svg viewBox={`0 0 ${FUNNEL_VIEW_WIDTH} ${FUNNEL_VIEW_HEIGHT}`} className="h-full w-full" preserveAspectRatio="xMidYMid meet">
        {data.map((item, i) => {
          const topPct = 100 - i * widthStep;
          const bottomPct = 100 - (i + 1) * widthStep;
          const topWidth = (topPct / 100) * FUNNEL_VIEW_WIDTH;
          const bottomWidth = (bottomPct / 100) * FUNNEL_VIEW_WIDTH;
          const y0 = i * (bandHeight + FUNNEL_GAP);
          const y1 = y0 + bandHeight;
          const topX0 = (FUNNEL_VIEW_WIDTH - topWidth) / 2;
          const topX1 = topX0 + topWidth;
          const bottomX0 = (FUNNEL_VIEW_WIDTH - bottomWidth) / 2;
          const bottomX1 = bottomX0 + bottomWidth;

          return (
            <g
              key={item.stage}
              onMouseEnter={() => setHovered(i)}
              onMouseLeave={() => setHovered(null)}
              style={{ cursor: 'pointer' }}
            >
              <polygon
                points={`${topX0},${y0} ${topX1},${y0} ${bottomX1},${y1} ${bottomX0},${y1}`}
                fill={FUNNEL_COLORS[i % FUNNEL_COLORS.length]}
                opacity={hovered === null || hovered === i ? 1 : 0.6}
              />
              <text
                x={FUNNEL_VIEW_WIDTH / 2}
                y={(y0 + y1) / 2}
                textAnchor="middle"
                dominantBaseline="middle"
                fill="#fff"
                fontSize="15"
                fontWeight="600"
              >
                {item.stage}
              </text>
            </g>
          );
        })}
      </svg>
      {hovered !== null && (
        <div
          className="pointer-events-none absolute left-1/2 z-10 -translate-x-1/2 rounded-lg px-3 py-2 text-[12px]"
          style={{ ...tooltipStyle, top: `${(hovered / n) * 100}%` }}
        >
          <p className="mb-1 font-medium text-[var(--color-text-primary)]">{data[hovered].stage}</p>
          <p style={{ color: '#F97316' }}>Meta Ads : {data[hovered].isCurrency ? formatCurrency(data[hovered].meta) : formatNumber(data[hovered].meta)}</p>
          <p style={{ color: '#4285F4' }}>Google Ads : {data[hovered].isCurrency ? formatCurrency(data[hovered].google) : formatNumber(data[hovered].google)}</p>
        </div>
      )}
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
          <AcquisitionFunnel data={funnel} />
        </div>
      </section>
    </div>
  );
}

export const DashboardCharts = memo(DashboardChartsComponent);


