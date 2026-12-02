import React from 'react';
import { THEME } from '../constants/checks';

// One key signal. The icon comes from the tone the assessor stated for the flag
// (positive / negative / neutral); nothing here guesses from the wording.
// Results stored before tones existed hold plain strings, which show as neutral.
const TONE = {
  positive: { icon: '✓', color: THEME.greenText },
  negative: { icon: '✕', color: THEME.redText },
  neutral:  { icon: '·', color: THEME.slateText },
};

export function normalizeFlag(flag) {
  if (typeof flag === 'string') return { text: flag, tone: 'neutral' };
  const text = flag && typeof flag.text === 'string' ? flag.text : '';
  const tone = flag && TONE[flag.tone] ? flag.tone : 'neutral';
  return { text, tone };
}

export default function KeyFlagItem({ flag, style }) {
  const { text, tone } = normalizeFlag(flag);
  if (!text) return null;
  const t = TONE[tone];
  return (
    <div style={{ display:'flex', gap:10, alignItems:'flex-start', background:THEME.cream, borderRadius:5, ...style }}>
      <span style={{ fontWeight:900, color:t.color, fontSize:14, lineHeight:1.5, flexShrink:0 }}>{t.icon}</span>
      <span style={{ fontSize:12, color:THEME.charcoal, lineHeight:1.6 }}>{text}</span>
    </div>
  );
}
