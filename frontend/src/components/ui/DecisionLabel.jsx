import React from 'react';
import { BRAND, DECISION, NEUTRAL } from '../../constants/theme';

// A recommendation or manager decision: a dot and ink text. Nothing renders for an empty value.
export default function DecisionLabel({ value }) {
  if (!value) return <span style={{ color: BRAND.muted, fontSize: 13 }}>—</span>;
  const d = DECISION[value] || { label: String(value).replace(/_/g, ' ').replace(/ w\/ /i, ' with '), dot: NEUTRAL.dot };
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: 13, fontWeight: 500, color: BRAND.ink }}>
      <span aria-hidden="true" style={{ width: 8, height: 8, borderRadius: '50%', background: d.dot, flexShrink: 0 }} />
      {d.label}
    </span>
  );
}
