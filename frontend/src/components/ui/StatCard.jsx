import React from 'react';
import Card from './Card';
import { THEME, TYPE, SPACE, textColor } from '../../constants/theme';

// One number with a label. `accent` colours the top edge and the value; the
// value uses the text-safe variant of the accent so it stays readable.
export default function StatCard({ label, value, sub, accent = THEME.teal }) {
  // A count of zero is shown neutral: a red "0" reads as a problem when it is good news.
  const color = Number(value) === 0 ? THEME.slate : accent;
  return (
    <Card accent={color} padding={`${SPACE.lg}px ${SPACE.xl}px`}>
      <div style={{ fontSize: TYPE.micro, color: THEME.slateText, letterSpacing: '.14em', textTransform: 'uppercase', fontWeight: 700, marginBottom: SPACE.sm }}>
        {label}
      </div>
      <div style={{ fontSize: TYPE.display, fontWeight: 700, color: textColor(color), lineHeight: 1 }}>{value ?? '—'}</div>
      {sub && <div style={{ fontSize: TYPE.small, color: THEME.slateText, marginTop: SPACE.sm }}>{sub}</div>}
    </Card>
  );
}
