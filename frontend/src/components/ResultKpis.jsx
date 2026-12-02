import React from 'react';
import Card from './ui/Card';
import SectionHeading from './ui/SectionHeading';
import { THEME, TYPE, textColor } from '../constants/theme';
import { RISK_COLOR, REC_COLOR } from '../constants/checks';

// The three headline cards on a result: risk, recommendation and MCC.
// Used by both the new-check results and the case page so they always match:
// same height (the grid stretches them) and the same value size.
export default function ResultKpis({ result, disposition }) {
  const items = [
    { label: 'Overall Risk',    value: result.overallRisk,         col: RISK_COLOR[result.overallRisk] || THEME.teal },
    { label: 'Recommendation',  value: disposition,                col: REC_COLOR[disposition] || THEME.teal },
    { label: 'Recommended MCC', value: result.mcc?.code || '—',    col: THEME.teal, sub: result.mcc?.description },
  ];
  return (
    <div className="mdd-kpi-grid">
      {items.map(k => (
        <Card key={k.label} accent={k.col} padding="16px 18px">
          <SectionHeading color={THEME.slateText} style={{ marginBottom: 8 }}>{k.label}</SectionHeading>
          <div style={{ fontSize: TYPE.h2, fontWeight: 700, color: textColor(k.col), lineHeight: 1.2 }}>{k.value || '—'}</div>
          {k.sub && <div style={{ fontSize: TYPE.small, color: THEME.slateText, marginTop: 4 }}>{k.sub}</div>}
        </Card>
      ))}
    </div>
  );
}
