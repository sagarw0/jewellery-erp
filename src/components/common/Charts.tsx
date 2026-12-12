import React, { useState } from 'react';
import { useTheme } from '../../context/ThemeContext';
import { TrendingUp, TrendingDown, Minus } from 'lucide-react';
import { formatCurrency, formatWeight } from '../../utils/calculations';

// -----------------------------------------------------------------
// 1. Interactive Donut / Pie Chart for Category Distribution
// -----------------------------------------------------------------
export interface DonutSlice {
  label: string;
  value: number;
  color: string;
  subValue?: string;
}

export interface DonutChartProps {
  data: DonutSlice[];
  totalLabel?: string;
  totalValue?: string | number;
  size?: number;
  donutThickness?: number;
  valuePrefix?: string;
  isCurrency?: boolean;
  className?: string;
}

export const DonutChart: React.FC<DonutChartProps> = ({
  data,
  totalLabel = 'Total Vault',
  totalValue,
  size = 240,
  donutThickness = 34,
  valuePrefix = '₹',
  isCurrency = true,
  className = '',
}) => {
  const { isDark } = useTheme();
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const total = data.reduce((sum, item) => sum + item.value, 0);
  const center = size / 2;
  const radius = center - 16;
  const innerRadius = radius - donutThickness;

  // Compute angles for each slice
  let currentAngle = -90; // Start at top
  const slices = data.map((item, index) => {
    const sliceAngle = total > 0 ? (item.value / total) * 360 : 0;
    const startAngle = currentAngle;
    const endAngle = currentAngle + sliceAngle;
    currentAngle = endAngle;

    const startRad = (startAngle * Math.PI) / 180;
    const endRad = (endAngle * Math.PI) / 180;

    const x1 = center + radius * Math.cos(startRad);
    const y1 = center + radius * Math.sin(startRad);
    const x2 = center + radius * Math.cos(endRad);
    const y2 = center + radius * Math.sin(endRad);

    const x3 = center + innerRadius * Math.cos(endRad);
    const y3 = center + innerRadius * Math.sin(endRad);
    const x4 = center + innerRadius * Math.cos(startRad);
    const y4 = center + innerRadius * Math.sin(startRad);

    const largeArc = sliceAngle > 180 ? 1 : 0;

    const pathData =
      sliceAngle >= 359.9
        ? `M ${center - radius} ${center} A ${radius} ${radius} 0 1 0 ${center + radius} ${center} A ${radius} ${radius} 0 1 0 ${center - radius} ${center} M ${center - innerRadius} ${center} A ${innerRadius} ${innerRadius} 0 1 1 ${center + innerRadius} ${center} A ${innerRadius} ${innerRadius} 0 1 1 ${center - innerRadius} ${center} Z`
        : `M ${x1} ${y1} A ${radius} ${radius} 0 ${largeArc} 1 ${x2} ${y2} L ${x3} ${y3} A ${innerRadius} ${innerRadius} 0 ${largeArc} 0 ${x4} ${y4} Z`;

    const percentage = total > 0 ? ((item.value / total) * 100).toFixed(1) : '0';

    return {
      ...item,
      pathData,
      percentage,
      index,
    };
  });

  const displayTotal =
    totalValue !== undefined
      ? typeof totalValue === 'number'
        ? isCurrency
          ? formatCurrency(totalValue)
          : totalValue.toLocaleString()
        : totalValue
      : isCurrency
      ? formatCurrency(total)
      : total.toLocaleString();

  const activeSlice = hoveredIdx !== null ? slices[hoveredIdx] : null;

  return (
    <div className={`flex flex-col md:flex-row items-center gap-6 ${className}`}>
      {/* SVG Donut Visual */}
      <div className="relative shrink-0 flex items-center justify-center">
        <svg
          width={size}
          height={size}
          viewBox={`0 0 ${size} ${size}`}
          className="overflow-visible"
        >
          {slices.map((slice) => {
            const isHovered = hoveredIdx === slice.index;
            return (
              <path
                key={slice.index}
                d={slice.pathData}
                fill={slice.color}
                opacity={hoveredIdx === null ? 0.95 : isHovered ? 1 : 0.45}
                transform={
                  isHovered
                    ? `scale(1.03) translate(${center * -0.03}, ${center * -0.03})`
                    : 'scale(1)'
                }
                className="transition-all duration-200 cursor-pointer"
                onMouseEnter={() => setHoveredIdx(slice.index)}
                onMouseLeave={() => setHoveredIdx(null)}
              />
            );
          })}
        </svg>

        {/* Center Label and Value */}
        <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none text-center px-4">
          <span
            className={`text-[11px] font-semibold uppercase tracking-wider ${
              isDark ? 'text-slate-400' : 'text-slate-500'
            }`}
          >
            {activeSlice ? activeSlice.label : totalLabel}
          </span>
          <span
            className={`text-base sm:text-lg font-bold font-mono leading-tight mt-0.5 ${
              isDark ? 'text-white' : 'text-slate-900'
            }`}
          >
            {activeSlice
              ? isCurrency
                ? formatCurrency(activeSlice.value)
                : activeSlice.value.toLocaleString()
              : displayTotal}
          </span>
          <span
            className={`text-[10px] font-mono mt-0.5 px-2 py-0.5 rounded-full border ${
              activeSlice
                ? isDark
                  ? 'bg-amber-400/20 text-amber-300 border-amber-400/40'
                  : 'bg-amber-100 text-amber-900 border-amber-300'
                : isDark
                ? 'bg-white/10 text-slate-300 border-white/10'
                : 'bg-slate-100 text-slate-600 border-slate-200'
            }`}
          >
            {activeSlice ? `${activeSlice.percentage}% Share` : `${data.length} Categories`}
          </span>
        </div>
      </div>

      {/* Interactive Legend */}
      <div className="flex-1 w-full space-y-2">
        {slices.map((slice) => {
          const isHovered = hoveredIdx === slice.index;
          return (
            <div
              key={slice.index}
              onMouseEnter={() => setHoveredIdx(slice.index)}
              onMouseLeave={() => setHoveredIdx(null)}
              className={`p-2 rounded-xl border transition-all cursor-pointer flex items-center justify-between text-xs ${
                isHovered
                  ? isDark
                    ? 'bg-white/10 border-white/25 shadow-sm'
                    : 'bg-amber-50/70 border-amber-300 shadow-sm'
                  : isDark
                  ? 'bg-white/[0.03] border-white/5 hover:border-white/15'
                  : 'bg-slate-50/70 border-slate-200/80 hover:bg-slate-100'
              }`}
            >
              <div className="flex items-center space-x-2.5 min-w-0">
                <span
                  className="w-3 h-3 rounded-full shrink-0 shadow-2xs"
                  style={{ backgroundColor: slice.color }}
                />
                <div className="truncate">
                  <span className="font-semibold block truncate">{slice.label}</span>
                  {slice.subValue && (
                    <span className="text-[10px] text-slate-400 block font-mono">
                      {slice.subValue}
                    </span>
                  )}
                </div>
              </div>

              <div className="text-right shrink-0 font-mono">
                <span className="font-bold block">
                  {isCurrency ? formatCurrency(slice.value) : slice.value.toLocaleString()}
                </span>
                <span className="text-[10px] text-slate-400 font-semibold">
                  {slice.percentage}%
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

// -----------------------------------------------------------------
// 2. Comparative Bar Chart (e.g. Sales vs Purchases / Categories)
// -----------------------------------------------------------------
export interface BarGroup {
  label: string;
  primaryValue: number;
  primaryLabel?: string;
  secondaryValue?: number;
  secondaryLabel?: string;
  subText?: string;
}

export interface BarChartProps {
  data: BarGroup[];
  height?: number;
  primaryColor?: string;
  secondaryColor?: string;
  primaryName?: string;
  secondaryName?: string;
  isCurrency?: boolean;
  className?: string;
}

export const BarChart: React.FC<BarChartProps> = ({
  data,
  height = 200,
  primaryColor = '#d97706', // amber-600
  secondaryColor = '#0284c7', // sky-600
  primaryName = 'Sales',
  secondaryName = 'Purchases',
  isCurrency = true,
  className = '',
}) => {
  const { isDark } = useTheme();
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const maxValue = Math.max(
    ...data.flatMap((d) => [d.primaryValue, d.secondaryValue || 0]),
    1
  );

  return (
    <div className={`flex flex-col space-y-3 ${className}`}>
      {/* Legend */}
      <div className="flex items-center justify-end space-x-4 text-xs font-semibold">
        <div className="flex items-center space-x-1.5">
          <span className="w-2.5 h-2.5 rounded-sm" style={{ backgroundColor: primaryColor }} />
          <span className={isDark ? 'text-slate-300' : 'text-slate-700'}>{primaryName}</span>
        </div>
        {data.some((d) => d.secondaryValue !== undefined) && (
          <div className="flex items-center space-x-1.5">
            <span
              className="w-2.5 h-2.5 rounded-sm"
              style={{ backgroundColor: secondaryColor }}
            />
            <span className={isDark ? 'text-slate-300' : 'text-slate-700'}>{secondaryName}</span>
          </div>
        )}
      </div>

      {/* Bars Container */}
      <div
        style={{ height: `${height}px` }}
        className={`w-full flex items-end justify-between gap-2 pt-6 pb-2 px-2 border-b ${
          isDark ? 'border-white/10' : 'border-slate-200'
        }`}
      >
        {data.map((item, idx) => {
          const pHeight = Math.max(6, (item.primaryValue / maxValue) * (height - 30));
          const sHeight = item.secondaryValue
            ? Math.max(6, (item.secondaryValue / maxValue) * (height - 30))
            : 0;
          const isHovered = hoveredIdx === idx;

          return (
            <div
              key={idx}
              onMouseEnter={() => setHoveredIdx(idx)}
              onMouseLeave={() => setHoveredIdx(null)}
              className="flex-1 flex flex-col items-center justify-end h-full group relative cursor-pointer"
            >
              {/* Tooltip on Hover */}
              {isHovered && (
                <div
                  className={`absolute -top-12 z-20 px-2.5 py-1.5 rounded-lg shadow-xl text-[10px] font-mono whitespace-nowrap pointer-events-none border ${
                    isDark
                      ? 'bg-slate-900 border-white/20 text-white'
                      : 'bg-slate-900 text-white border-slate-700'
                  }`}
                >
                  <p className="font-bold text-amber-300">{item.label}</p>
                  <p>
                    {primaryName}:{' '}
                    {isCurrency
                      ? formatCurrency(item.primaryValue)
                      : item.primaryValue.toLocaleString()}
                  </p>
                  {item.secondaryValue !== undefined && (
                    <p>
                      {secondaryName}:{' '}
                      {isCurrency
                        ? formatCurrency(item.secondaryValue)
                        : item.secondaryValue.toLocaleString()}
                    </p>
                  )}
                </div>
              )}

              {/* Bar Columns */}
              <div className="flex items-end justify-center gap-1 w-full max-w-[48px]">
                {/* Primary Bar */}
                <div
                  style={{
                    height: `${pHeight}px`,
                    backgroundColor: primaryColor,
                  }}
                  className={`w-full rounded-t-md transition-all duration-300 shadow-2xs ${
                    isHovered ? 'brightness-110 scale-y-105 origin-bottom' : 'opacity-90'
                  }`}
                />
                {/* Secondary Bar */}
                {item.secondaryValue !== undefined && (
                  <div
                    style={{
                      height: `${sHeight}px`,
                      backgroundColor: secondaryColor,
                    }}
                    className={`w-full rounded-t-md transition-all duration-300 shadow-2xs ${
                      isHovered ? 'brightness-110 scale-y-105 origin-bottom' : 'opacity-90'
                    }`}
                  />
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* X-Axis Labels */}
      <div className="flex items-center justify-between gap-2 px-2 text-[10px] font-mono text-slate-500">
        {data.map((item, idx) => (
          <span
            key={idx}
            className={`flex-1 text-center truncate ${
              hoveredIdx === idx
                ? isDark
                  ? 'text-amber-300 font-bold'
                  : 'text-amber-800 font-bold'
                : ''
            }`}
          >
            {item.label}
          </span>
        ))}
      </div>
    </div>
  );
};

// -----------------------------------------------------------------
// 3. Historical Trends Line Chart (Smooth SVG Wave & Gradient Fill)
// -----------------------------------------------------------------
export interface TrendPoint {
  label: string;
  value: number;
  subText?: string;
}

export interface LineChartProps {
  data: TrendPoint[];
  height?: number;
  strokeColor?: string;
  fillGradientId?: string;
  isCurrency?: boolean;
  unitLabel?: string;
  className?: string;
}

export const LineChart: React.FC<LineChartProps> = ({
  data,
  height = 180,
  strokeColor = '#f59e0b', // amber-500
  fillGradientId = 'goldGradient',
  isCurrency = true,
  unitLabel,
  className = '',
}) => {
  const { isDark } = useTheme();
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  if (data.length < 2) return null;

  const width = 600; // virtual SVG coordinates
  const paddingY = 24;
  const paddingX = 20;
  const drawWidth = width - paddingX * 2;
  const drawHeight = height - paddingY * 2;

  const values = data.map((d) => d.value);
  const minVal = Math.min(...values);
  const maxVal = Math.max(...values);
  const range = maxVal - minVal || 1;

  // Calculate coordinates
  const points = data.map((d, i) => {
    const x = paddingX + (i / (data.length - 1)) * drawWidth;
    const y = paddingY + drawHeight - ((d.value - minVal) / range) * drawHeight;
    return { ...d, x, y, index: i };
  });

  // Build SVG path with cubic bezier curves
  let pathD = `M ${points[0].x} ${points[0].y}`;
  for (let i = 0; i < points.length - 1; i++) {
    const current = points[i];
    const next = points[i + 1];
    const cx = (current.x + next.x) / 2;
    pathD += ` C ${cx} ${current.y}, ${cx} ${next.y}, ${next.x} ${next.y}`;
  }

  const fillD = `${pathD} L ${points[points.length - 1].x} ${height} L ${points[0].x} ${height} Z`;

  const hoveredPoint = hoveredIdx !== null ? points[hoveredIdx] : null;

  return (
    <div className={`relative flex flex-col ${className}`}>
      <div className="relative w-full overflow-hidden" style={{ height: `${height}px` }}>
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-full overflow-visible"
          preserveAspectRatio="none"
        >
          <defs>
            <linearGradient id={fillGradientId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={strokeColor} stopOpacity={0.35} />
              <stop offset="100%" stopColor={strokeColor} stopOpacity={0.02} />
            </linearGradient>
          </defs>

          {/* Grid lines */}
          <line
            x1={paddingX}
            y1={paddingY}
            x2={width - paddingX}
            y2={paddingY}
            stroke={isDark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.06)'}
            strokeDasharray="4 4"
          />
          <line
            x1={paddingX}
            y1={paddingY + drawHeight / 2}
            x2={width - paddingX}
            y2={paddingY + drawHeight / 2}
            stroke={isDark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.06)'}
            strokeDasharray="4 4"
          />
          <line
            x1={paddingX}
            y1={height - paddingY}
            x2={width - paddingX}
            y2={height - paddingY}
            stroke={isDark ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.1)'}
          />

          {/* Area fill */}
          <path d={fillD} fill={`url(#${fillGradientId})`} />

          {/* Stroke curve */}
          <path
            d={pathD}
            fill="none"
            stroke={strokeColor}
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Data Points */}
          {points.map((p) => {
            const isHovered = hoveredIdx === p.index;
            return (
              <g key={p.index}>
                <circle
                  cx={p.x}
                  cy={p.y}
                  r={isHovered ? 6 : 4}
                  fill={isHovered ? '#ffffff' : strokeColor}
                  stroke={strokeColor}
                  strokeWidth={isHovered ? 3 : 2}
                  className="transition-all duration-150 cursor-pointer"
                  onMouseEnter={() => setHoveredIdx(p.index)}
                  onMouseLeave={() => setHoveredIdx(null)}
                />
              </g>
            );
          })}
        </svg>

        {/* Hover Tooltip Popup */}
        {hoveredPoint && (
          <div
            style={{
              left: `${(hoveredPoint.x / width) * 100}%`,
              top: `${(hoveredPoint.y / height) * 100}%`,
            }}
            className="absolute -translate-x-1/2 -translate-y-12 z-20 px-3 py-1.5 rounded-xl shadow-xl text-xs font-mono pointer-events-none border bg-slate-950 text-white border-white/20"
          >
            <span className="font-bold text-amber-300 block">{hoveredPoint.label}</span>
            <span className="font-semibold">
              {isCurrency
                ? formatCurrency(hoveredPoint.value)
                : `${hoveredPoint.value.toLocaleString()} ${unitLabel || ''}`}
            </span>
          </div>
        )}
      </div>

      {/* X-Axis Labels */}
      <div className="flex items-center justify-between text-[10px] font-mono text-slate-500 pt-1.5">
        {data.map((d, i) => (
          <span
            key={i}
            className={
              hoveredIdx === i
                ? isDark
                  ? 'text-amber-300 font-bold'
                  : 'text-amber-800 font-bold'
                : ''
            }
          >
            {d.label}
          </span>
        ))}
      </div>
    </div>
  );
};

// -----------------------------------------------------------------
// 4. Premium Jewellery KPI Card Component
// -----------------------------------------------------------------
export interface KpiCardProps {
  title: string;
  value: string | number;
  subValue?: string;
  icon?: React.ReactNode;
  trend?: {
    value: string | number;
    isPositive?: boolean;
    isNeutral?: boolean;
    label?: string;
  };
  badge?: string;
  badgeColor?: string;
  progressPct?: number;
  progressBarColor?: string;
  onClick?: () => void;
  className?: string;
}

export const KpiCard: React.FC<KpiCardProps> = ({
  title,
  value,
  subValue,
  icon,
  trend,
  badge,
  badgeColor,
  progressPct,
  progressBarColor = 'bg-amber-500',
  onClick,
  className = '',
}) => {
  const { isDark } = useTheme();

  return (
    <div
      onClick={onClick}
      className={`p-4 rounded-2xl border transition-all duration-200 flex flex-col justify-between ${
        onClick ? 'cursor-pointer hover:-translate-y-0.5 hover:shadow-lg' : ''
      } ${
        isDark
          ? 'bg-slate-900/90 border-white/10 hover:border-white/20 text-white'
          : 'bg-white border-slate-200/90 hover:border-amber-300/80 text-slate-900 shadow-sm'
      } ${className}`}
    >
      <div>
        <div className="flex items-center justify-between gap-2 mb-2">
          <span
            className={`text-xs font-semibold uppercase tracking-wider ${
              isDark ? 'text-slate-400' : 'text-slate-500'
            }`}
          >
            {title}
          </span>
          {icon && (
            <div
              className={`p-2 rounded-xl border shrink-0 ${
                isDark
                  ? 'bg-amber-400/15 text-amber-300 border-amber-400/30'
                  : 'bg-amber-50 text-amber-800 border-amber-200'
              }`}
            >
              {icon}
            </div>
          )}
        </div>

        <div className="flex items-baseline space-x-2">
          <span className="text-xl sm:text-2xl font-bold font-mono tracking-tight">{value}</span>
          {badge && (
            <span
              className={`text-[10px] font-mono font-semibold px-2 py-0.5 rounded-full border ${
                badgeColor ||
                (isDark
                  ? 'bg-amber-400/20 text-amber-300 border-amber-400/30'
                  : 'bg-amber-100 text-amber-900 border-amber-300')
              }`}
            >
              {badge}
            </span>
          )}
        </div>

        {subValue && (
          <p
            className={`text-xs mt-1 font-medium ${isDark ? 'text-slate-400' : 'text-slate-600'}`}
          >
            {subValue}
          </p>
        )}
      </div>

      <div className={`mt-3 pt-2.5 border-t flex items-center justify-between text-xs ${isDark ? 'border-white/10' : 'border-slate-100'}`}>
        {trend && (
          <div
            className={`flex items-center space-x-1 font-semibold text-[11px] ${
              trend.isNeutral
                ? isDark
                  ? 'text-slate-400'
                  : 'text-slate-500'
                : trend.isPositive
                ? isDark
                  ? 'text-emerald-400'
                  : 'text-emerald-700'
                : isDark
                ? 'text-rose-400'
                : 'text-rose-700'
            }`}
          >
            {trend.isNeutral ? (
              <Minus className="w-3.5 h-3.5" />
            ) : trend.isPositive ? (
              <TrendingUp className="w-3.5 h-3.5" />
            ) : (
              <TrendingDown className="w-3.5 h-3.5" />
            )}
            <span>{trend.value}</span>
            {trend.label && (
              <span className="text-slate-400 font-normal ml-1">{trend.label}</span>
            )}
          </div>
        )}

        {progressPct !== undefined && (
          <div className="flex-1 ml-4 flex items-center space-x-2">
            <div className={`flex-1 h-1.5 rounded-full overflow-hidden ${isDark ? 'bg-white/10' : 'bg-slate-200'}`}>
              <div
                className={`h-full rounded-full ${progressBarColor}`}
                style={{ width: `${Math.min(100, Math.max(0, progressPct))}%` }}
              />
            </div>
            <span className="text-[10px] font-mono text-slate-400 font-semibold">
              {progressPct.toFixed(0)}%
            </span>
          </div>
        )}
      </div>
    </div>
  );
};
