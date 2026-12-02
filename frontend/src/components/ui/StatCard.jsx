import React from 'react';
import Card from './Card';
import { THEME, TYPE, SPACE, textColor } from '../../constants/theme';

// One number with a label. `accent` colours the top edge and the value; the
// value uses the text-safe variant of the accent so it stays readable.
export default function StatCard({ label, value, sub, accent = THEME.teal }) {
  return (
    <Card accent={accent} padding={`${SPACE.lg}px ${SPACE.xl}px`}>
      <div style={{ fontSize: TYPE.micro, color: THEME.slateText, letterSpacing: '.14em', textTransform: 'uppercase', fontWeight: 700, marginBottom: SPACE.sm }}>
        {label}
      </div>
      <div style={{ fontSize: TYPE.display, fontWeight: 700, color: textColor(accent), lineHeight: 1 }}>{value ?? '—'}</div>
      {sub && <div style={{ fontSize: TYPE.small, color: THEME.slateText, marginTop: SPACE.sm }}>{sub}</div>}
    </Card>
  );
}
