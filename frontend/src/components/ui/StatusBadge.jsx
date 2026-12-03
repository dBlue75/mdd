import React from 'react';
import { statusFor, statusEntry } from '../../constants/checks';

// Result badge for one check. Two ways to use it:
//   <StatusBadge check={c} />        a check result; "Not assessed" gets its own grey badge
//   <StatusBadge status="PASS" />    a plain status key; an unknown key shows grey with its raw value
// `label` overrides the wording. `pulse` adds a pulsing dot for work still in progress.
export default function StatusBadge({ check, status, label, pulse = false, style }) {
  const s = check ? statusFor(check) : statusEntry(status);
  return (
    <span style={{
      display: 'inline-flex', alignItems: 'center', gap: 6, padding: '4px 10px', borderRadius: 6,
      background: s.bg, color: s.text, border: `1px solid ${s.border}`,
      fontSize: 12, fontWeight: 600, whiteSpace: 'nowrap', ...style,
    }}>
      {pulse && <span style={{ width: 6, height: 6, borderRadius: '50%', background: s.text, animation: 'mddPulse 1s ease infinite' }} />}
      {label || s.label}
    </span>
  );
}
