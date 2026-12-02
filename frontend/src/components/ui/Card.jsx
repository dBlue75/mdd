import React from 'react';
import { THEME, RADIUS, SPACE } from '../../constants/theme';

// White surface with a hairline border. `accent` adds a coloured edge on the
// top or left side (accent colours are fills, never text).
export default function Card({ children, accent, accentSide = 'top', padding = SPACE.xl, style }) {
  const edge = accent ? { [accentSide === 'left' ? 'borderLeft' : 'borderTop']: `${accentSide === 'left' ? 4 : 3}px solid ${accent}` } : null;
  return (
    <div style={{
      background: THEME.white, border: `1px solid ${THEME.border}`, borderRadius: RADIUS.card,
      padding, ...edge, ...style,
    }}>
      {children}
    </div>
  );
}
