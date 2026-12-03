import React from 'react';
import { BRAND } from '../../constants/theme';

// What the check is doing at each point of the bar. The percentage comes from the backend,
// which moves it on as each real stage finishes.
export function stageLabel(pct, status) {
  if (status === 'pending') return 'Queued for analysis';
  if (pct < 10) return 'Starting';
  if (pct < 35) return "Reading the merchant's website";
  if (pct < 90) return 'Running the independent assessors';
  return 'Finishing the report';
}

export default function ProgressBar({ value = 0, status = 'processing' }) {
  const pct = Math.max(0, Math.min(100, Math.round(Number(value) || 0)));
  const label = stageLabel(pct, status);
  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 12, marginBottom: 8 }}>
        <span style={{ fontSize: 14, fontWeight: 600, color: BRAND.ink }}>{label}</span>
        <span style={{ fontSize: 14, fontWeight: 600, color: BRAND.blue, fontVariantNumeric: 'tabular-nums' }}>{pct}%</span>
      </div>
      <div role="progressbar" aria-label="Check progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-valuetext={`${pct}%, ${label}`}
        style={{ height: 8, borderRadius: 999, background: BRAND.line, overflow: 'hidden' }}>
        <div style={{ height: '100%', width: `${pct}%`, background: BRAND.blue, borderRadius: 999, transition: 'width .6s ease' }} />
      </div>
    </div>
  );
}
