import React from 'react';
import Card from './ui/Card';
import StatusBadge from './ui/StatusBadge';
import { BRAND } from '../constants/theme';
import { CHECKS, GROUP_META } from '../constants/checks';

const COLS = '220px 150px 1fr';
const head = { padding: '10px 16px', fontSize: 12, fontWeight: 600, color: BRAND.muted, letterSpacing: '.12em', textTransform: 'uppercase' };

// One table of check results for a group (Check, Status, Finding). Shared by the new-check
// results and the case page.
export default function CheckGroupTable({ group, checks }) {
  const rows = CHECKS.filter(c => c.group === group);
  return (
    <Card padding={0} style={{ overflow: 'hidden' }}>
      <div style={{ padding: '16px 16px 12px', display: 'flex', alignItems: 'baseline', gap: 10 }}>
        <h2 style={{ fontSize: 18, color: BRAND.ink }}>{GROUP_META[group].label}</h2>
        <span style={{ fontSize: 13, color: BRAND.muted }}>{rows.length} checks</span>
      </div>
      <div className="mdd-check-head" style={{ display: 'grid', gridTemplateColumns: COLS, background: BRAND.paper, borderTop: `1px solid ${BRAND.lineSoft}`, borderBottom: `1px solid ${BRAND.lineSoft}` }}>
        {['Check', 'Status', 'Finding'].map(h => <div key={h} style={head}>{h}</div>)}
      </div>
      {rows.map((ch, idx) => {
        const c = (checks || {})[ch.id] || { status: 'INFO', finding: '—' };
        return (
          <div key={ch.id} className="check-row" style={{ display: 'grid', gridTemplateColumns: COLS, borderBottom: idx < rows.length - 1 ? `1px solid ${BRAND.lineSoft}` : 'none' }}>
            <div style={{ padding: '12px 16px', fontSize: 14, fontWeight: 600, color: BRAND.ink, display: 'flex', alignItems: 'center' }}>{ch.label}</div>
            <div style={{ padding: '12px 16px', display: 'flex', alignItems: 'center' }}><StatusBadge check={c} /></div>
            <div style={{ padding: '12px 16px', fontSize: 14, color: BRAND.body, lineHeight: 1.6, display: 'flex', alignItems: 'center' }}>{c.finding}</div>
          </div>
        );
      })}
    </Card>
  );
}
