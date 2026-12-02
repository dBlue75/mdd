import React from 'react';
import { THEME, TYPE, SPACE } from '../../constants/theme';

// Small uppercase label that titles a card or section.
export default function SectionHeading({ children, color = THEME.tealText, style }) {
  return (
    <div style={{
      fontSize: TYPE.micro, fontWeight: 700, color, letterSpacing: '.14em',
      textTransform: 'uppercase', marginBottom: SPACE.md, ...style,
    }}>
      {children}
    </div>
  );
}
