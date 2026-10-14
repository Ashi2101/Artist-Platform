"use client";

import { useMemo } from "react";

interface Point {
  date: string;
  count: number;
}

interface LineChartProps {
  data: Point[];
  height?: number;
  ariaLabel?: string;
}

export function LineChart({ data, height = 220, ariaLabel = "Trend chart" }: LineChartProps) {
  const width = 800;
  const padding = { top: 20, right: 20, bottom: 30, left: 40 };
  const innerW = width - padding.left - padding.right;
  const innerH = height - padding.top - padding.bottom;

  const { maxY, points, areaPath, linePath, yTicks, xLabels } = useMemo(() => {
    const values = data.map((d) => d.count);
    const rawMax = Math.max(...values, 1);
    // Round up to a nice number
    const step = rawMax <= 5 ? 1 : Math.ceil(rawMax / 4);
    const maxY = Math.max(step * 4, rawMax);

    const n = Math.max(data.length - 1, 1);
    const points = data.map((d, i) => {
      const x = padding.left + (i / n) * innerW;
      const y = padding.top + innerH - (d.count / maxY) * innerH;
      return { x, y, ...d };
    });

    const linePath = points
      .map((p, i) => (i === 0 ? `M ${p.x} ${p.y}` : `L ${p.x} ${p.y}`))
      .join(" ");

    const areaPath =
      points.length > 0
        ? `${linePath} L ${points[points.length - 1].x} ${
            padding.top + innerH
          } L ${points[0].x} ${padding.top + innerH} Z`
        : "";

    const yTicks = Array.from({ length: 5 }).map((_, i) => {
      const val = Math.round((maxY / 4) * i);
      const y = padding.top + innerH - (val / maxY) * innerH;
      return { val, y };
    });

    // Pick ~6 labels from data
    const labelCount = Math.min(6, data.length);
    const step2 = Math.max(1, Math.floor(data.length / labelCount));
    const xLabels = data
      .filter((_, i) => i % step2 === 0 || i === data.length - 1)
      .map((d) => {
        const i = data.indexOf(d);
        const x = padding.left + (i / n) * innerW;
        const [y, m, day] = d.date.split("-");
        return { x, label: `${day}/${m}` };
      });

    return { maxY, points, areaPath, linePath, yTicks, xLabels };
  }, [data, innerW, innerH, padding.left, padding.top]);

  if (data.length === 0) {
    return (
      <div
        className="w-full flex items-center justify-center text-sm text-muted-foreground"
        style={{ height }}
      >
        No data yet
      </div>
    );
  }

  return (
    <div className="w-full" role="img" aria-label={ariaLabel}>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-auto"
        preserveAspectRatio="none"
      >
        <defs>
          <linearGradient id="areaGradient" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--gradient-1)" stopOpacity="0.35" />
            <stop offset="100%" stopColor="var(--gradient-1)" stopOpacity="0" />
          </linearGradient>
        </defs>

        {/* Y grid + labels */}
        {yTicks.map((t, i) => (
          <g key={i}>
            <line
              x1={padding.left}
              y1={t.y}
              x2={width - padding.right}
              y2={t.y}
              stroke="currentColor"
              strokeOpacity="0.08"
              strokeDasharray="3 3"
            />
            <text
              x={padding.left - 6}
              y={t.y + 4}
              textAnchor="end"
              fontSize="10"
              fill="currentColor"
              fillOpacity="0.5"
            >
              {t.val}
            </text>
          </g>
        ))}

        {/* Area */}
        <path d={areaPath} fill="url(#areaGradient)" />

        {/* Line */}
        <path
          d={linePath}
          fill="none"
          stroke="var(--gradient-1)"
          strokeWidth="2"
          strokeLinejoin="round"
          strokeLinecap="round"
        />

        {/* Points (only when few) */}
        {points.length <= 40 &&
          points.map((p, i) => (
            <circle
              key={i}
              cx={p.x}
              cy={p.y}
              r="2.5"
              fill="var(--gradient-1)"
            />
          ))}

        {/* X labels */}
        {xLabels.map((l, i) => (
          <text
            key={i}
            x={l.x}
            y={height - 10}
            textAnchor="middle"
            fontSize="10"
            fill="currentColor"
            fillOpacity="0.5"
          >
            {l.label}
          </text>
        ))}
      </svg>
    </div>
  );
}