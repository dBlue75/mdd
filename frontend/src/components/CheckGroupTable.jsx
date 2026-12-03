import React from 'react';
import Card from './ui/Card';
import StatusBadge from './ui/StatusBadge';
import { BRAND } from '../constants/theme';
import { CHECKS } from '../constants/checks';

const COLS = '200px 130px 1fr';
const head = { padding: '10px 24px', fontSize: 12, fontWeight: 600, color: BRAND.muted, letterSpacing: '.08em', textTransform: 'uppercase' };

// One table of check results for a group (Check, Status, Finding). Shared by the new-check
// results and the case page.
export default function CheckGroupTable({ group, checks }) {
  const rows = CHECKS.filter(c => c.group === group);
  return (
    <Card padding={0} style={{ overflow: 'hidden' }}>
      <div style={{ padding: '20px 24px 12px', display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 10 }}>
        <h2 style={{ fontSize: 18, color: BRAND.ink }}>{group.charAt(0) + group.slice(1).toLowerCase()}</h2>
        <span style={{ fontSize: 13, color: BRAND.muted }}>{rows.length} checks</span>
      </div>
      <div className="mdd-check-head" style={{ display: 'grid', gridTemplateColumns: COLS, background: BRAND.paper, borderTop: `1px solid ${BRAND.lineSoft}`, borderBottom: `1px solid ${BRAND.lineSoft}` }}>
        {['Check', 'Status', 'Finding'].map(h => <div key={h} style={head}>{h}</div>)}
      </div>
      {rows.map((ch, idx) => {
        const c = (checks || {})[ch.id] || { status: 'INFO', finding: '—' };
        return (
          <div key={ch.id} className="check-row" style={{ display: 'grid', gridTemplateColumns: COLS, alignItems: 'start', borderBottom: idx < rows.length - 1 ? `1px solid ${BRAND.lineSoft}` : 'none' }}>
            <div style={{ padding: '14px 24px', fontSize: 14, fontWeight: 500, color: BRAND.ink }}>{ch.label}</div>
            <div style={{ padding: 12 }}><StatusBadge check={c} /></div>
            <div style={{ padding: '14px 24px 14px 12px', fontSize: 14, color: BRAND.body, lineHeight: 1.55 }}>{c.finding}</div>
          </div>
        );
      })}
    </Card>
  );
}
