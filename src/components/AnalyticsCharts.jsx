import React, { useState } from 'react';
import { CHANNEL_LABELS, STAGE_BAR_COLORS } from '../utils/formatters';

const CHANNEL_COLORS = {
  WHATSAPP: '#059669',
  CALL: '#0F766E',
  EMAIL: '#4338CA',
  WALK_IN: '#D97706',
  WEB_CHAT: '#0284C7',
  SMS: '#7C3AED',
  VIDEO_CALL: '#E11D48',
};

export function CircularGauge({ value = 100, size = 72, strokeWidth = 7, color = '#10B981', trackColor = 'rgba(255,255,255,0.12)', textClass = 'text-white' }) {
  const clamped = Math.max(0, Math.min(100, Number(value) || 0));
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (clamped / 100) * circumference;

  return (
    <div className="relative inline-flex items-center justify-center shrink-0" style={{ width: size, height: size }}>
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
          className="transition-all duration-700 ease-out"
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

  const size = 176;
  const strokeWidth = 22;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;

  let cumulativeFraction = 0;
  const segments = sorted
    .filter((item) => item.count > 0)
    .map((item) => {
      const fraction = total > 0 ? item.count / total : 0;
      const dashLength = Math.max(fraction * circumference - 2, 2);
      const offset = -cumulativeFraction * circumference;
      cumulativeFraction += fraction;
      return {
        ...item,
        pct: total > 0 ? Math.round(fraction * 100) : 0,
        color: CHANNEL_COLORS[item.channel] || '#64748B',
        dashArray: `${dashLength} ${circumference}`,
        dashOffset: offset,
      };
    });

  const activeSeg = segments.find((s) => s.channel === hovered) || null;

  return (
    <div className="flex flex-col sm:flex-row items-center gap-6">
      {/* SVG Donut */}
      <div className="relative shrink-0 flex items-center justify-center" style={{ width: size, height: size }}>
        <svg width={size} height={size} className="-rotate-90">
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="#F2F0EA"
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
                strokeWidth={isHovered ? strokeWidth + 4 : strokeWidth}
                strokeDasharray={seg.dashArray}
                strokeDashoffset={seg.dashOffset}
                opacity={isDimmed ? 0.35 : 1}
                onMouseEnter={() => setHovered(seg.channel)}
                onMouseLeave={() => setHovered(null)}
                className="transition-all duration-200 cursor-pointer"
              />
            );
          })}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none px-4">
          <span className="text-2xl font-extrabold text-[#0C111D] leading-none">
            {activeSeg ? activeSeg.count : total}
          </span>
          <span className="text-[11px] font-semibold text-stone-500 mt-1 truncate max-w-[100px]">
            {activeSeg ? CHANNEL_LABELS[activeSeg.channel] || activeSeg.channel : 'Total Events'}
          </span>
          {activeSeg && (
            <span className="text-[10px] font-mono font-bold text-teal-700 mt-0.5">
              {activeSeg.pct}% share
            </span>
          )}
        </div>
      </div>

      {/* Interactive Legend */}
      <div className="flex-1 w-full space-y-1.5">
        {sorted.map((item) => {
          const pct = total > 0 ? Math.round((item.count / total) * 100) : 0;
          const isHovered = hovered === item.channel;
          return (
            <div
              key={item.channel}
              onMouseEnter={() => setHovered(item.channel)}
              onMouseLeave={() => setHovered(null)}
              className={`flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-xs transition-colors cursor-pointer ${
                isHovered ? 'bg-[#F6F5F1]' : 'hover:bg-[#FAF9F6]'
              }`}
            >
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: CHANNEL_COLORS[item.channel] || '#64748B' }}
                />
                <span className="font-medium text-stone-700 truncate">
                  {CHANNEL_LABELS[item.channel] || item.channel}
                </span>
              </div>
              <div className="flex items-center gap-2 font-mono text-[11px] shrink-0">
                <span className="font-bold text-[#0C111D]">{item.count}</span>
                <span className="text-stone-400 w-8 text-right">{pct}%</span>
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
    <div className="space-y-3">
      {funnel.map((step, idx) => {
        const barColor = STAGE_BAR_COLORS[step.stage] || '#0F766E';
        const widthPct = Math.max(step.overallPct, 14);
        return (
          <div key={step.stage} className="group">
            <div className="flex items-center justify-between text-xs mb-1.5">
              <div className="flex items-center gap-2">
                <span
                  className="w-5 h-5 rounded-md text-white text-[10px] font-mono font-bold flex items-center justify-center shrink-0"
                  style={{ backgroundColor: barColor }}
                >
                  {idx + 1}
                </span>
                <span className="font-bold text-[#0C111D]">{step.stage}</span>
                <span className="text-[11px] text-stone-400">
                  {step.currentCount} in stage
                </span>
              </div>
              <div className="flex items-center gap-2 font-mono text-[11px]">
                {idx > 0 && (
                  <span className="px-1.5 py-0.5 rounded bg-[#F6F5F1] text-stone-600 border border-[#E7E5DF]">
                    {step.stepConversionPct}% conv
                  </span>
                )}
                <span className="font-bold text-[#0C111D]">{step.reachedCount}</span>
                <span className="text-stone-400 w-9 text-right">{step.overallPct}%</span>
              </div>
            </div>

            {/* Tapered Funnel Track */}
            <div className="w-full h-7 bg-[#F6F5F1] rounded-xl overflow-hidden border border-[#ECEAE4] flex items-center p-0.5">
              <div
                className="h-full rounded-[9px] flex items-center justify-between px-3 text-[11px] font-mono font-semibold text-white transition-all duration-500"
                style={{
                  width: `${widthPct}%`,
                  background: `linear-gradient(90deg, ${barColor}, ${barColor}dd)`,
                }}
              >
                <span className="truncate">{step.reachedCount} reached</span>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
