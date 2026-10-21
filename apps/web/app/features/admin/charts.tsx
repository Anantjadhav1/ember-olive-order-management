import { motion, useReducedMotion } from 'motion/react';
import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { cn } from '~/lib/utils';

/**
 * Dashboard charts. Every chart encodes a single magnitude, so one hue is used (ember),
 * text always stays in ink tokens, gridlines are hairline and recessive, and each chart
 * offers a table view so no value depends on hovering or on colour.
 */
const BAR = 'var(--color-ember-500)';
const BAR_ACTIVE = 'var(--color-ember-700)';
const GRID = 'var(--color-sand-300)';

function useElementWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [width, setWidth] = useState(0);
  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;
    const update = () => setWidth(element.clientWidth);
    update();
    const observer = new ResizeObserver(update);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  return [ref, width] as const;
}

/** Clean y-axis ticks: 0 and multiples of 1, 2 or 5 × 10^n. */
export function niceTicks(max: number, count = 4): number[] {
  if (max <= 0) return [0, 1];
  const raw = max / count;
  const magnitude = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 5, 10]
    .map((factor) => factor * magnitude)
    .find((candidate) => candidate >= raw)!;
  const top = Math.ceil(max / step) * step;
  return Array.from({ length: Math.round(top / step) + 1 }, (_, index) => index * step);
}

export interface ColumnDatum {
  key: string;
  label: string;
  axisLabel: string;
  value: number;
}

export function ColumnChart({
  data,
  formatValue,
  unit,
  height = 220,
}: {
  data: ColumnDatum[];
  formatValue: (value: number) => string;
  unit: string;
  height?: number;
}) {
  const [ref, width] = useElementWidth<HTMLDivElement>();
  const [active, setActive] = useState<number | null>(null);
  const reduceMotion = useReducedMotion();
  const margin = { top: 22, right: 8, bottom: 26, left: 36 };
  const ticks = niceTicks(Math.max(...data.map((datum) => datum.value), 0));
  const top = ticks[ticks.length - 1]!;
  const plotWidth = Math.max(0, width - margin.left - margin.right);
  const plotHeight = height - margin.top - margin.bottom;
  const band = data.length ? plotWidth / data.length : 0;
  const barWidth = Math.max(4, Math.min(24, band * 0.62));
  const y = (value: number) => margin.top + plotHeight - (value / top) * plotHeight;
  const maxIndex = data.reduce(
    (best, datum, index) => (datum.value > (data[best]?.value ?? -1) ? index : best),
    0,
  );
  const labelEvery = Math.ceil(data.length / Math.max(1, Math.floor(plotWidth / 56)));

  return (
    <div ref={ref} className="relative">
      {width > 0 ? (
        <svg
          width={width}
          height={height}
          // A labelled group: each focusable bar below is announced on its own, and the
          // axis text is hidden from assistive tech ("View as table" lists every value).
          role="group"
          aria-label={`Column chart of ${unit} per day`}
        >
          {ticks.map((tick) => (
            <g key={tick} aria-hidden="true">
              <line
                x1={margin.left}
                x2={width - margin.right}
                y1={y(tick)}
                y2={y(tick)}
                stroke={GRID}
                strokeWidth={1}
              />
              <text
                x={margin.left - 8}
                y={y(tick)}
                dy="0.32em"
                textAnchor="end"
                className="fill-charcoal-500 text-[11px] tabular-nums"
              >
                {tick.toLocaleString('en-IN')}
              </text>
            </g>
          ))}
          {data.map((datum, index) => {
            const x = margin.left + index * band + (band - barWidth) / 2;
            const barTop = y(datum.value);
            const barHeight = margin.top + plotHeight - barTop;
            const radius = Math.min(4, barHeight / 2, barWidth / 2);
            const baseline = margin.top + plotHeight;
            // Rounded data-end, square at the baseline.
            const path =
              barHeight > 0
                ? `M${x},${baseline} V${barTop + radius} Q${x},${barTop} ${x + radius},${barTop} H${x + barWidth - radius} Q${x + barWidth},${barTop} ${x + barWidth},${barTop + radius} V${baseline} Z`
                : '';
            const showLabel = datum.value > 0 && (index === maxIndex || index === data.length - 1);
            return (
              <g key={datum.key}>
                {path ? (
                  <motion.path
                    d={path}
                    fill={active === index ? BAR_ACTIVE : BAR}
                    initial={reduceMotion ? false : { scaleY: 0 }}
                    animate={{ scaleY: 1 }}
                    transition={{
                      duration: 0.6,
                      delay: reduceMotion ? 0 : index * 0.02,
                      ease: [0.16, 1, 0.3, 1],
                    }}
                    style={{ transformOrigin: `0px ${baseline}px`, transformBox: 'view-box' }}
                  />
                ) : null}
                {showLabel ? (
                  <text
                    aria-hidden="true"
                    x={x + barWidth / 2}
                    y={barTop - 6}
                    textAnchor="middle"
                    className="fill-charcoal-800 text-[11px] font-semibold"
                  >
                    {formatValue(datum.value)}
                  </text>
                ) : null}
                {index % labelEvery === 0 || index === data.length - 1 ? (
                  <text
                    aria-hidden="true"
                    x={x + barWidth / 2}
                    y={height - 8}
                    textAnchor="middle"
                    className="fill-charcoal-500 text-[11px]"
                  >
                    {datum.axisLabel}
                  </text>
                ) : null}
                {/* Hit target: the whole band, larger than the bar; focusable for keyboards. */}
                <rect
                  x={margin.left + index * band}
                  y={margin.top}
                  width={band}
                  height={plotHeight}
                  fill="transparent"
                  tabIndex={0}
                  role="img"
                  aria-label={`${datum.label}: ${formatValue(datum.value)} ${unit}`}
                  onPointerEnter={() => setActive(index)}
                  onPointerLeave={() => setActive(null)}
                  onFocus={() => setActive(index)}
                  onBlur={() => setActive(null)}
                  className="cursor-default outline-none focus-visible:stroke-ring"
                />
              </g>
            );
          })}
        </svg>
      ) : (
        <div style={{ height }} />
      )}
      {active !== null && data[active] ? (
        <div
          role="tooltip"
          className="pointer-events-none absolute z-10 -translate-x-1/2 rounded-lg border border-sand-300 bg-paper px-3 py-2 text-xs shadow-soft"
          style={{
            left: Math.min(Math.max(margin.left + active * band + band / 2, 60), width - 60),
            top: Math.max(0, y(data[active].value) - 58),
          }}
        >
          <p className="text-sm font-semibold text-charcoal-950 tabular-nums">
            {formatValue(data[active].value)} {unit}
          </p>
          <p className="text-charcoal-600">{data[active].label}</p>
        </div>
      ) : null}
    </div>
  );
}

export interface BarDatum {
  key: string;
  label: string;
  value: number;
}

/** Horizontal ranked bars with the value at each tip (short lists only). */
export function BarList({
  data,
  formatValue = (value) => value.toLocaleString('en-IN'),
  emptyText = 'No data for this period yet.',
}: {
  data: BarDatum[];
  formatValue?: (value: number) => string;
  emptyText?: string;
}) {
  const reduceMotion = useReducedMotion();
  const max = Math.max(...data.map((datum) => datum.value), 0);
  if (!data.length || max === 0) return <p className="text-sm text-charcoal-600">{emptyText}</p>;
  return (
    <ul className="space-y-3">
      {data.map((datum, index) => (
        <li
          key={datum.key}
          className="grid grid-cols-[minmax(0,9rem)_1fr] items-center gap-3 sm:grid-cols-[minmax(0,12rem)_1fr]"
        >
          <span className="truncate text-sm text-charcoal-800" title={datum.label}>
            {datum.label}
          </span>
          <span className="flex items-center gap-2">
            <motion.span
              className="block h-3 rounded-r-[4px]"
              style={{ backgroundColor: BAR }}
              initial={reduceMotion ? false : { width: 0 }}
              animate={{
                width: datum.value > 0 ? `${Math.max(1.5, (datum.value / max) * 85)}%` : '0%',
              }}
              transition={{
                duration: 0.7,
                delay: reduceMotion ? 0 : index * 0.05,
                ease: [0.16, 1, 0.3, 1],
              }}
            />
            <span className="text-sm font-semibold text-charcoal-950 tabular-nums">
              {formatValue(datum.value)}
            </span>
          </span>
        </li>
      ))}
    </ul>
  );
}

/** "View as table": every charted value without hovering. */
export function ChartTable({
  caption,
  columns,
  rows,
}: {
  caption: string;
  columns: [string, string];
  rows: Array<[string, string]>;
}) {
  return (
    <details className="mt-4 text-sm">
      <summary className="cursor-pointer text-xs font-semibold text-charcoal-600 hover:text-charcoal-950">
        View as table
      </summary>
      <div className="mt-3 max-h-64 overflow-y-auto rounded-lg border border-sand-300">
        <table className="w-full text-left">
          <caption className="sr-only">{caption}</caption>
          <thead className="sticky top-0 bg-sand/90">
            <tr>
              <th scope="col" className="px-3 py-2 font-semibold">
                {columns[0]}
              </th>
              <th scope="col" className="px-3 py-2 text-right font-semibold">
                {columns[1]}
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map(([label, value]) => (
              <tr key={label} className="border-t border-sand-300">
                <th scope="row" className="px-3 py-1.5 font-normal">
                  {label}
                </th>
                <td className="px-3 py-1.5 text-right tabular-nums">{value}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}

export function StatTile({
  label,
  value,
  hint,
  className,
}: {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn('rounded-2xl border border-sand-300 bg-paper p-5', className)}>
      <p className="text-xs font-semibold text-charcoal-600">{label}</p>
      <p className="mt-2 text-3xl font-semibold tracking-tight text-charcoal-950">{value}</p>
      {hint ? <p className="mt-1 text-xs text-charcoal-600">{hint}</p> : null}
    </div>
  );
}
