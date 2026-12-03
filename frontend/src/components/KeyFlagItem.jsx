import React from 'react';
import { CHECK_STATUS, BRAND } from '../constants/theme';

// One key signal: a row tinted in the status colour, with the status word in bold on the left.
// The tone is the one the assessor stated for the flag (positive / negative / neutral); nothing
// here guesses from the wording. Results stored before tones existed hold plain strings (neutral).
const TONE = {
  positive: { word: 'Pass', s: CHECK_STATUS.PASS },
  negative: { word: 'Fail', s: CHECK_STATUS.FAIL },
  neutral:  { word: 'Note', s: CHECK_STATUS.NOT_ASSESSED },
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
    <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start', background: t.s.bg, borderRadius: 8, padding: 12, fontSize: 14, lineHeight: 1.5, color: BRAND.body, ...style }}>
      <b style={{ color: t.s.text, fontSize: 12, minWidth: 40 }}>{t.word}</b>
      <span>{text}</span>
    </div>
  );
}
