import React, { useState } from 'react';
import { CHANNEL_LABELS } from '../utils/formatters';

// Strict Alpine Pine tonal palette — zero rainbow colors
const PINE_TONES = [
  '#14532D',
  '#166534',
  '#1E7A40',
  '#2E8F52',
  '#52A872',
  '#82C299',
  '#C2DEC9',
];

export function CircularGauge({
  value = 100,
  size = 76,
  strokeWidth = 7,
  color = '#166534',
  trackColor = '#D2E0D6',
  textClass = 'text-[#14532D]',
}) {
  const clamped = Math.max(0, Math.min(100, Number(value) || 0));
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (clamped / 100) * circumference;

  return (
    <div
      className="relative inline-flex items-center justify-center shrink-0"
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={trackColor}
          strokeWidth={strokeWidth}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth={strokeWidth}
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          strokeLinecap="round"
          className="transition-all duration-500 ease-out"
        />
      </svg>
      <span className={`absolute text-xs font-mono font-bold ${textClass}`}>
        {clamped}%
      </span>
    </div>
  );
}

export function ChannelDonutChart({ channelCounts = [] }) {
  const [hovered, setHovered] = useState(null);
  const total = channelCounts.reduce((acc, c) => acc + (c.count || 0), 0);
  const sorted = [...channelCounts].sort((a, b) => (b.count || 0) - (a.count || 0));

  const size = 172;
  const strokeWidth = 22;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;

  let cumulativeFraction = 0;
  const segments = sorted
    .filter((item) => item.count > 0)
    .map((item, idx) => {
      const fraction = total > 0 ? item.count / total : 0;
      const dashLength = Math.max(fraction * circumference - 2, 2);
      const offset = -cumulativeFraction * circumference;
      cumulativeFraction += fraction;
      return {
        ...item,
        pct: total > 0 ? Math.round(fraction * 100) : 0,
        color: PINE_TONES[idx % PINE_TONES.length],
        dashArray: `${dashLength} ${circumference}`,
        dashOffset: offset,
      };
    });

  const activeSeg = segments.find((s) => s.channel === hovered) || null;

  return (
    <div className="flex flex-col sm:flex-row items-center gap-6">
      {/* SVG Donut */}
      <div
        className="relative shrink-0 flex items-center justify-center"
        style={{ width: size, height: size }}
      >
        <svg width={size} height={size} className="-rotate-90">
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="#ECEAE4"
            strokeWidth={strokeWidth}
          />
          {segments.map((seg) => {
            const isHovered = hovered === seg.channel;
            const isDimmed = hovered && !isHovered;
            return (
              <circle
                key={seg.channel}
                cx={size / 2}
                cy={size / 2}
                r={radius}
                fill="none"
                stroke={seg.color}
                strokeWidth={isHovered ? strokeWidth + 3 : strokeWidth}
                strokeDasharray={seg.dashArray}
                strokeDashoffset={seg.dashOffset}
                opacity={isDimmed ? 0.3 : 1}
                onMouseEnter={() => setHovered(seg.channel)}
                onMouseLeave={() => setHovered(null)}
                className="transition-all duration-150 cursor-pointer"
              />
            );
          })}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none px-4">
          <span className="text-2xl font-extrabold font-mono text-[#141413] leading-none">
            {activeSeg ? activeSeg.count : total}
          </span>
          <span className="text-[11px] font-medium text-[#6E6C66] mt-1 truncate max-w-[100px]">
            {activeSeg ? CHANNEL_LABELS[activeSeg.channel] || activeSeg.channel : 'Total Events'}
          </span>
          {activeSeg && (
            <span className="text-[10px] font-mono font-bold text-[#166534] mt-0.5">
              {activeSeg.pct}%
            </span>
          )}
        </div>
      </div>

      {/* Interactive Tonal Legend */}
      <div className="flex-1 w-full space-y-1">
        {sorted.map((item, idx) => {
          const pct = total > 0 ? Math.round((item.count / total) * 100) : 0;
          const isHovered = hovered === item.channel;
          return (
            <div
              key={item.channel}
              onMouseEnter={() => setHovered(item.channel)}
              onMouseLeave={() => setHovered(null)}
              className={`flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-md text-xs transition-colors cursor-pointer ${
                isHovered ? 'bg-[#F2F6F3]' : 'hover:bg-[#F7F6F2]'
              }`}
            >
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: PINE_TONES[idx % PINE_TONES.length] }}
                />
                <span className="font-medium text-[#141413] truncate">
                  {CHANNEL_LABELS[item.channel] || item.channel}
                </span>
              </div>
              <div className="flex items-center gap-2 font-mono text-[11px] shrink-0">
                <span className="font-bold text-[#141413]">{item.count}</span>
                <span className="text-[#6E6C66] w-8 text-right">{pct}%</span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function VisualConversionFunnel({ funnel = [] }) {
  return (
    <div className="space-y-3.5">
      {funnel.map((step, idx) => {
        const barColor = PINE_TONES[Math.min(idx, PINE_TONES.length - 1)];
        const widthPct = Math.max(step.overallPct, 6);
        return (
          <div key={step.stage}>
            <div className="flex items-center justify-between text-xs mb-1.5">
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-mono font-bold text-[#6E6C66] w-4">
                  0{idx + 1}
                </span>
                <span className="font-semibold text-[#141413]">{step.stage}</span>
                <span className="text-[11px] text-[#6E6C66]">({step.currentCount} current)</span>
              </div>
              <div className="flex items-center gap-2.5 font-mono text-[11px]">
                {idx > 0 && (
                  <span className="px-1.5 py-0.5 rounded bg-[#F4F3EE] text-[#6E6C66] border border-[#E5E3DC]">
                    {step.stepConversionPct}% step
                  </span>
                )}
                <span className="font-bold text-[#141413]">{step.reachedCount}</span>
                <span className="text-[#6E6C66] w-9 text-right">{step.overallPct}%</span>
              </div>
            </div>

            <div className="w-full h-2.5 bg-[#ECEAE4] rounded-full overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-500"
                style={{ width: `${widthPct}%`, backgroundColor: barColor }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}
