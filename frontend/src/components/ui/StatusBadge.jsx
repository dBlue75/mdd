import React from 'react';
import { statusFor, STATUS_MAP } from '../../constants/checks';
import { TYPE } from '../../constants/theme';

// Status pill. Three ways to use it:
//   <StatusBadge check={c} />                  a check result; "Not assessed" gets its own grey badge
//   <StatusBadge status="PASS" />              a plain status key from STATUS_MAP
//   <StatusBadge status="FAIL" label="Failed" />  same look, custom wording (case status, risk level)
// `pulse` replaces the icon with a pulsing dot for work still in progress
// (the pulse keyframes live in GlobalStyles).
export default function StatusBadge({ check, status, label, pulse = false, style }) {
  const s = check ? statusFor(check) : (STATUS_MAP[status] || STATUS_MAP.INFO);
  return (
    <span style={{
      display: 'inline-flex', alignItems: 'center', gap: 5, padding: '3px 9px', borderRadius: 4,
      background: s.bg, color: s.color, border: `1px solid ${s.border}`,
      fontSize: TYPE.micro, fontWeight: 700, letterSpacing: '.08em', whiteSpace: 'nowrap',
      textTransform: 'uppercase', ...style,
    }}>
      {pulse
        ? <span style={{ width: 6, height: 6, borderRadius: '50%', background: s.color, animation: 'mddPulse 1s ease infinite' }} />
        : s.icon}
      {' '}{label || s.label}
    </span>
  );
}
