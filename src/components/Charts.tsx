interface LineChartProps {
  data: { label: string; value: number }[];
  height?: number;
  color?: string;
  yLabel?: string;
}

export function LineChart({ data, height = 220, color = '#234b34', yLabel }: LineChartProps) {
  if (!data.length) {
    return (
      <div className="flex items-center justify-center text-slate-400 text-sm" style={{ height }}>
        No data to display
      </div>
    );
  }

  const width = 600;
  const padding = { top: 20, right: 20, bottom: 36, left: 56 };
  const chartW = width - padding.left - padding.right;
  const chartH = height - padding.top - padding.bottom;

  const maxVal = Math.max(...data.map((d) => d.value), 1);
  const minVal = Math.min(...data.map((d) => d.value), 0);
  const range = maxVal - minVal || 1;

  const xStep = chartW / Math.max(data.length - 1, 1);
  const points = data.map((d, i) => ({
    x: padding.left + i * xStep,
    y: padding.top + chartH - ((d.value - minVal) / range) * chartH,
    label: d.label,
    value: d.value,
  }));

  const linePath = points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ');
  const areaPath = `${linePath} L ${points[points.length - 1].x} ${padding.top + chartH} L ${points[0].x} ${padding.top + chartH} Z`;

  const yTicks = 5;
  const yTickValues = Array.from({ length: yTicks + 1 }, (_, i) => minVal + (range * i) / yTicks);

  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="w-full" style={{ height }}>
      {/* Gridlines */}
      {yTickValues.map((val, i) => {
        const y = padding.top + chartH - ((val - minVal) / range) * chartH;
        return (
          <g key={i}>
            <line x1={padding.left} y1={y} x2={width - padding.right} y2={y} stroke="#eceef2" strokeWidth={1} />
            <text x={padding.left - 8} y={y + 4} textAnchor="end" className="fill-slate-400" style={{ fontSize: 10 }}>
              {Math.round(val)}
            </text>
          </g>
        );
      })}

      {/* Area fill */}
      <path d={areaPath} fill={color} fillOpacity={0.08} />

      {/* Line */}
      <path d={linePath} fill="none" stroke={color} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />

      {/* Points */}
      {points.map((p, i) => (
        <g key={i}>
          <circle cx={p.x} cy={p.y} r={3} fill={color} />
          <text x={p.x} y={height - 12} textAnchor="middle" className="fill-slate-500" style={{ fontSize: 10 }}>
            {p.label}
          </text>
        </g>
      ))}

      {/* Y axis label */}
      {yLabel && (
        <text x={14} y={height / 2} textAnchor="middle" className="fill-slate-400" style={{ fontSize: 10 }} transform={`rotate(-90 14 ${height / 2})`}>
          {yLabel}
        </text>
      )}
    </svg>
  );
}

interface BarChartProps {
  data: { label: string; value: number; color?: string }[];
  height?: number;
  yLabel?: string;
}

export function BarChart({ data, height = 240, yLabel }: BarChartProps) {
  if (!data.length) {
    return (
      <div className="flex items-center justify-center text-slate-400 text-sm" style={{ height }}>
        No data to display
      </div>
    );
  }

  const width = 600;
  const padding = { top: 20, right: 20, bottom: 56, left: 64 };
  const chartW = width - padding.left - padding.right;
  const chartH = height - padding.top - padding.bottom;

  const maxVal = Math.max(...data.map((d) => d.value), 1);
  const barWidth = chartW / data.length * 0.6;
  const barGap = chartW / data.length * 0.4;

  const yTicks = 5;
  const yTickValues = Array.from({ length: yTicks + 1 }, (_, i) => (maxVal * i) / yTicks);

  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="w-full" style={{ height }}>
      {yTickValues.map((val, i) => {
        const y = padding.top + chartH - (val / maxVal) * chartH;
        return (
          <g key={i}>
            <line x1={padding.left} y1={y} x2={width - padding.right} y2={y} stroke="#eceef2" strokeWidth={1} />
            <text x={padding.left - 8} y={y + 4} textAnchor="end" className="fill-slate-400" style={{ fontSize: 10 }}>
              {Math.round(val).toLocaleString()}
            </text>
          </g>
        );
      })}

      {data.map((d, i) => {
        const barH = (d.value / maxVal) * chartH;
        const x = padding.left + i * (barWidth + barGap) + barGap / 2;
        const y = padding.top + chartH - barH;
        return (
          <g key={i}>
            <rect x={x} y={y} width={barWidth} height={barH} fill={d.color || '#3d7a55'} rx={2} />
            <text x={x + barWidth / 2} y={height - 28} textAnchor="middle" className="fill-slate-600" style={{ fontSize: 10 }}>
              {d.label.length > 14 ? d.label.slice(0, 12) + '…' : d.label}
            </text>
            <text x={x + barWidth / 2} y={height - 14} textAnchor="middle" className="fill-slate-400" style={{ fontSize: 9 }}>
              {Math.round(d.value).toLocaleString()}
            </text>
          </g>
        );
      })}

      {yLabel && (
        <text x={14} y={height / 2} textAnchor="middle" className="fill-slate-400" style={{ fontSize: 10 }} transform={`rotate(-90 14 ${height / 2})`}>
          {yLabel}
        </text>
      )}
    </svg>
  );
}
