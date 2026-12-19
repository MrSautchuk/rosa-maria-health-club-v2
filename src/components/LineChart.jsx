import { useId, useRef, useState } from 'react';
import { formatDateBR } from '../../shared/domain/time.js';
import { formatNumber } from '../../shared/domain/evolution.js';

const WEEKDAYS_PT = ['dom.', 'seg.', 'ter.', 'qua.', 'qui.', 'sex.', 'sáb.'];
const MONTHS_PT = ['jan.', 'fev.', 'mar.', 'abr.', 'mai.', 'jun.', 'jul.', 'ago.', 'set.', 'out.', 'nov.', 'dez.'];

/** Formata YYYY-MM-DD localmente (sem desvio UTC) no estilo curto "sex., 20 de nov.". */
function formatTooltipDate(iso) {
  if (!iso) return '';
  const parts = String(iso).slice(0, 10).split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return String(iso);
  const [y, m, d] = parts;
  const date = new Date(y, m - 1, d);
  return `${WEEKDAYS_PT[date.getDay()]}, ${d} de ${MONTHS_PT[m - 1]}`;
}

/** Calcula o índice do ponto mais próximo à posição horizontal do ponteiro no SVG. */
function findNearestIndex(clientX, svgEl, viewWidth, padLeft, padRight, count) {
  if (!svgEl || count <= 1) return 0;
  const rect = svgEl.getBoundingClientRect();
  if (!rect.width) return 0;
  const svgX = ((clientX - rect.left) / rect.width) * viewWidth;
  const ratio = Math.max(0, Math.min(1, (svgX - padLeft) / (viewWidth - padLeft - padRight)));
  return Math.round(ratio * (count - 1));
}

/** Gera caminho suave (Catmull-Rom -> Bézier cúbica) para gráficos de área/linha. */
function smoothPath(coords) {
  if (coords.length === 0) return '';
  if (coords.length === 1) return `M${coords[0][0].toFixed(1)},${coords[0][1].toFixed(1)}`;
  let d = `M${coords[0][0].toFixed(1)},${coords[0][1].toFixed(1)}`;
  for (let i = 0; i < coords.length - 1; i++) {
    const p0 = coords[i - 1] ?? coords[i];
    const p1 = coords[i];
    const p2 = coords[i + 1];
    const p3 = coords[i + 2] ?? p2;
    const c1x = p1[0] + (p2[0] - p0[0]) / 6;
    const c1y = p1[1] + (p2[1] - p0[1]) / 6;
    const c2x = p2[0] - (p3[0] - p1[0]) / 6;
    const c2y = p2[1] - (p3[1] - p1[1]) / 6;
    d += ` C${c1x.toFixed(1)},${c1y.toFixed(1)} ${c2x.toFixed(1)},${c2y.toFixed(1)} ${p2[0].toFixed(1)},${p2[1].toFixed(1)}`;
  }
  return d;
}

/** Gráfico de evolução física com curva suave, área dourada e inspetor no hover. */
export function LineChart({ points, unit, height = 144, label }) {
  const uid = useId();
  const svgRef = useRef(null);
  const [hoverIdx, setHoverIdx] = useState(null);
  if (!points || points.length < 2) return null;
  const W = 320;
  const H = height;
  const pad = { l: 38, r: 12, t: 14, b: 22 };
  const values = points.map((p) => p.value);
  let min = Math.min(...values);
  let max = Math.max(...values);
  if (min === max) { min -= 1; max += 1; }
  const span = max - min;
  min -= span * 0.15;
  max += span * 0.15;
  const x = (i) => pad.l + (i * (W - pad.l - pad.r)) / (points.length - 1);
  const y = (v) => pad.t + (1 - (v - min) / (max - min)) * (H - pad.t - pad.b);
  const coords = points.map((p, i) => [x(i), y(p.value)]);
  const lineD = smoothPath(coords);
  const baseY = H - pad.b;
  const areaD = `${lineD} L${coords.at(-1)[0].toFixed(1)},${baseY} L${coords[0][0].toFixed(1)},${baseY} Z`;
  const ticks = [max - (max - min) * 0.15, min + (max - min) * 0.15];
  const gradId = `evo-${uid.replace(/:/g, '')}`;
  const activeIdx = hoverIdx !== null && hoverIdx < points.length ? hoverIdx : null;
  const activePoint = activeIdx !== null ? points[activeIdx] : null;
  const handlePointer = (e) => {
    setHoverIdx(findNearestIndex(e.clientX, svgRef.current, W, pad.l, pad.r, points.length));
  };

  return (
    <div
      className="chart-interactive"
      onPointerMove={handlePointer}
      onPointerDown={handlePointer}
      onPointerLeave={() => setHoverIdx(null)}
      onPointerCancel={() => setHoverIdx(null)}
    >
      <svg ref={svgRef} className="chart" viewBox={`0 0 ${W} ${H}`} role="img"
        aria-label={`${label}: ${points.map((p) => `${formatDateBR(p.date)} ${formatNumber(p.value)} ${unit}`).join('; ')}`}>
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#d4af62" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#d4af62" stopOpacity="0.01" />
          </linearGradient>
        </defs>
        {ticks.map((t) => (
          <g key={t}>
            <line className="grid" x1={pad.l} x2={W - pad.r} y1={y(t)} y2={y(t)} />
            <text x={pad.l - 6} y={y(t) + 4} textAnchor="end">{formatNumber(t)}</text>
          </g>
        ))}
        <path d={areaD} fill={`url(#${gradId})`} />
        <path className="line" d={lineD} />
        {activeIdx !== null && (
          <line className="chart-crosshair" x1={x(activeIdx)} x2={x(activeIdx)} y1={pad.t} y2={baseY} />
        )}
        {points.map((p, i) => {
          const isActive = i === activeIdx;
          return (
            <g key={p.date + i}>
              {isActive && <circle cx={x(i)} cy={y(p.value)} r={8} fill="#d4af62" fillOpacity="0.22" />}
              <circle
                className={`dot ${i === points.length - 1 ? 'dot-last' : ''} ${isActive ? 'dot-active' : ''}`}
                cx={x(i)} cy={y(p.value)} r={isActive ? 4.5 : 3.5}
              />
            </g>
          );
        })}
        <text x={x(0)} y={H - 4} textAnchor="start">{formatDateBR(points[0].date).slice(0, 5)}</text>
        <text x={x(points.length - 1)} y={H - 4} textAnchor="end">{formatDateBR(points.at(-1).date).slice(0, 5)}</text>
      </svg>

      {activePoint && (
        <div
          className="chart-tooltip"
          style={{ left: `clamp(88px, ${(x(activeIdx) / W) * 100}%, calc(100% - 88px))`, bottom: 26 }}
        >
          <span className="chart-tooltip-item">
            <i className="chart-tooltip-dot" style={{ background: '#d4af62' }} />
            <strong className="chart-tooltip-val">{formatNumber(activePoint.value)}{unit ? ` ${unit}` : ''}</strong>
          </span>
          <span className="chart-tooltip-date">{formatTooltipDate(activePoint.date)}</span>
        </div>
      )}
    </div>
  );
}

const PALETTE = {
  gold: { stroke: '#d4af62', fill: '#d4af62', opacity: 0.24 },
  emerald: { stroke: '#34d399', fill: '#10b981', opacity: 0.20 },
};

/** Gráfico de área dupla com curvas suaves e crosshair interativo no hover (estilo Google). */
export function AreaTrendChart({ labels, dates, series, height = 210, ariaLabel = 'Gráfico de tendência' }) {
  const uid = useId().replace(/:/g, '');
  const svgRef = useRef(null);
  const [hoverIdx, setHoverIdx] = useState(null);
  if (!labels?.length || !series?.length) return null;

  const W = 760;
  const H = height;
  const pad = { l: 34, r: 14, t: 14, b: 28 };
  const allValues = series.flatMap((s) => s.values);
  const rawMax = Math.max(4, ...allValues);
  const maxVal = Math.ceil(rawMax * 1.15);
  const baseY = H - pad.b;
  const count = labels.length;

  const x = (i) => (count <= 1 ? pad.l : pad.l + (i * (W - pad.l - pad.r)) / (count - 1));
  const y = (v) => pad.t + (1 - v / maxVal) * (baseY - pad.t);

  const gridSteps = [0, Math.round(maxVal / 2), maxVal];
  const tickStep = count <= 8 ? 1 : Math.max(1, Math.floor((count - 1) / 6));
  const xTickIndices = labels.map((_, i) => i).filter((i) => i === 0 || i === count - 1 || (i % tickStep === 0 && count - 1 - i >= Math.ceil(tickStep / 2)));

  const activeIdx = hoverIdx !== null && hoverIdx < count ? hoverIdx : null;
  const activeDateText = activeIdx !== null
    ? (dates?.[activeIdx] ? formatTooltipDate(dates[activeIdx]) : labels[activeIdx])
    : '';
  const tooltipSeries = [...series].reverse();

  const handlePointer = (e) => {
    setHoverIdx(findNearestIndex(e.clientX, svgRef.current, W, pad.l, pad.r, count));
  };

  return (
    <div
      className="chart-interactive"
      onPointerMove={handlePointer}
      onPointerDown={handlePointer}
      onPointerLeave={() => setHoverIdx(null)}
      onPointerCancel={() => setHoverIdx(null)}
    >
      <svg ref={svgRef} className="area-chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={ariaLabel}>
        <defs>
          {series.map((s, si) => {
            const theme = PALETTE[s.color] ?? PALETTE.gold;
            return (
              <linearGradient key={s.name} id={`area-${uid}-${si}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={theme.fill} stopOpacity={theme.opacity} />
                <stop offset="100%" stopColor={theme.fill} stopOpacity="0.01" />
              </linearGradient>
            );
          })}
        </defs>

        {gridSteps.map((val, gi) => (
          <g key={`${val}-${gi}`}>
            <line className="grid" x1={pad.l} x2={W - pad.r} y1={y(val)} y2={y(val)} />
            <text x={pad.l - 8} y={y(val) + 4} textAnchor="end">{val}</text>
          </g>
        ))}

        {series.map((s, si) => {
          const theme = PALETTE[s.color] ?? PALETTE.gold;
          const coords = s.values.map((v, i) => [x(i), Math.min(baseY, y(v))]);
          const lineD = smoothPath(coords);
          const areaD = `${lineD} L${coords.at(-1)[0].toFixed(1)},${baseY} L${coords[0][0].toFixed(1)},${baseY} Z`;
          return (
            <g key={s.name}>
              <path d={areaD} fill={`url(#area-${uid}-${si})`} />
              <path d={lineD} fill="none" stroke={theme.stroke} strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
            </g>
          );
        })}

        {activeIdx !== null && (
          <g className="chart-hover-layer">
            <line
              className="chart-crosshair"
              x1={x(activeIdx)}
              x2={x(activeIdx)}
              y1={pad.t}
              y2={baseY}
            />
            {series.map((s) => {
              const theme = PALETTE[s.color] ?? PALETTE.gold;
              const cx = x(activeIdx);
              const cy = Math.min(baseY, y(s.values[activeIdx] ?? 0));
              return (
                <g key={`dot-${s.name}`}>
                  <circle cx={cx} cy={cy} r={8.5} fill={theme.stroke} fillOpacity="0.22" />
                  <circle cx={cx} cy={cy} r={4.5} fill={theme.stroke} stroke="#101012" strokeWidth="1.8" />
                </g>
              );
            })}
          </g>
        )}

        {xTickIndices.map((i) => (
          <text key={i} x={x(i)} y={H - 6} textAnchor={i === 0 ? 'start' : i === count - 1 ? 'end' : 'middle'}>
            {labels[i]}
          </text>
        ))}
      </svg>

      {activeIdx !== null && (
        <div
          className="chart-tooltip"
          style={{ left: `clamp(136px, ${(x(activeIdx) / W) * 100}%, calc(100% - 136px))`, bottom: 30 }}
        >
          {tooltipSeries.map((s) => {
            const theme = PALETTE[s.color] ?? PALETTE.gold;
            const val = s.values[activeIdx] ?? 0;
            return (
              <span key={s.name} className="chart-tooltip-item">
                <i className="chart-tooltip-dot" style={{ background: theme.stroke }} />
                <strong className="chart-tooltip-val">{val}</strong>
                {s.shortLabel && <span className="chart-tooltip-label">{s.shortLabel}</span>}
              </span>
            );
          })}
          <span className="chart-tooltip-date">{activeDateText}</span>
        </div>
      )}
    </div>
  );
}
