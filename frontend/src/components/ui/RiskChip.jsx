import React from 'react';
import { RISK_LEVEL, NEUTRAL } from '../../constants/theme';

// Overall risk level. Unknown values show grey with the raw text; no value shows "Not available".
export default function RiskChip({ risk, size = 13, style }) {
  const s = RISK_LEVEL[risk] || { ...NEUTRAL, label: risk ? String(risk) : 'Not available' };
  return (
    <span style={{
      display: 'inline-flex', alignItems: 'center', padding: size > 13 ? '6px 14px' : '4px 10px', borderRadius: size > 13 ? 8 : 6, fontFamily: size > 13 ? "'IBM Plex Sans', sans-serif" : 'inherit',
      background: s.bg, color: s.text, border: `1px solid ${s.border}`,
      fontSize: size, fontWeight: 600, whiteSpace: 'nowrap', ...style,
    }}>
      {s.label}
    </span>
  );
}
