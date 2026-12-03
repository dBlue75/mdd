import React from 'react';
import Card from './ui/Card';
import RiskChip from './ui/RiskChip';
import { BRAND, BRAND_FONT } from '../constants/theme';
import { DECISION } from '../constants/theme';

// The three headline cards on a result: risk, recommendation and MCC.
// Used by both the new-check results and the case page so they always match.
const label = { fontSize: 12, color: BRAND.muted, fontWeight: 600, letterSpacing: '.12em', textTransform: 'uppercase', marginBottom: 10 };

export default function ResultKpis({ result, disposition }) {
  const rec = disposition ? (DECISION[disposition]?.label || String(disposition).replace(/_/g, ' ')) : '—';
  return (
    <div className="mdd-kpi-grid">
      <Card padding={20}>
        <div style={label}>Overall risk</div>
        <RiskChip risk={result.overallRisk} size={20} />
      </Card>
      <Card padding={20}>
        <div style={label}>Recommendation</div>
        <div style={{ fontSize: 22, fontFamily: BRAND_FONT.heading, fontWeight: 600, color: BRAND.ink, lineHeight: 1.2 }}>{rec}</div>
      </Card>
      <Card padding={20}>
        <div style={label}>Recommended MCC</div>
        <div style={{ fontSize: 22, fontFamily: BRAND_FONT.mono, fontWeight: 500, color: BRAND.ink, lineHeight: 1.2 }}>{result.mcc?.code || '—'}</div>
        {result.mcc?.description && <div style={{ fontSize: 12, color: BRAND.muted, marginTop: 6 }}>{result.mcc.description}</div>}
      </Card>
    </div>
  );
}
