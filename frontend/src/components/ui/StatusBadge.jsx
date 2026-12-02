import React from 'react';
import { statusFor, STATUS_MAP } from '../../constants/checks';
import { TYPE } from '../../constants/theme';

// Status pill for a check result. Pass the check object ({ status, finding }) so
// "Not assessed" gets its own grey badge, or pass `status` alone for a plain status.
export default function StatusBadge({ check, status, style }) {
  const s = check ? statusFor(check) : (STATUS_MAP[status] || STATUS_MAP.INFO);
  return (
    <span style={{
      display: 'inline-flex', alignItems: 'center', gap: 5, padding: '3px 9px', borderRadius: 4,
      background: s.bg, color: s.color, border: `1px solid ${s.border}`,
      fontSize: TYPE.micro, fontWeight: 700, letterSpacing: '.08em', whiteSpace: 'nowrap',
      textTransform: 'uppercase', ...style,
    }}>
      {s.icon} {s.label}
    </span>
  );
}
