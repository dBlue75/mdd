import React from 'react';
import { CASE_STATUS, NEUTRAL } from '../../constants/theme';

// Where a case is in processing: a dot and a word. Unknown values show grey with the raw text.
export default function CaseStatus({ status }) {
  const s = CASE_STATUS[status] || { label: status ? String(status) : 'Unknown', text: NEUTRAL.text, dot: NEUTRAL.dot };
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: 13, fontWeight: 500, color: s.text, whiteSpace: 'nowrap' }}>
      <span aria-hidden="true" style={{
        width: 8, height: 8, borderRadius: '50%', background: s.dot, flexShrink: 0,
        animation: status === 'processing' ? 'mddPulse 1s ease infinite' : 'none',
      }} />
      {s.label}
    </span>
  );
}
