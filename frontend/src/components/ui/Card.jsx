import React from 'react';
import { BRAND, SPACE } from '../../constants/theme';

// White surface with a hairline border and a 14px radius.
export default function Card({ children, padding = SPACE.xl, style, className, as: Tag = 'div' }) {
  return (
    <Tag className={className} style={{ background: BRAND.white, border: `1px solid ${BRAND.line}`, borderRadius: 14, padding, ...style }}>
      {children}
    </Tag>
  );
}
