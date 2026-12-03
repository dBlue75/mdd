import React from 'react';
import { BRAND, CHECK_STATUS } from '../../constants/theme';

const VARIANTS = {
  primary:     { background: BRAND.blue,  color: BRAND.white, border: `1px solid ${BRAND.blue}` },
  secondary:   { background: BRAND.white, color: BRAND.ink,   border: `1px solid ${BRAND.line}` },
  destructive: { background: CHECK_STATUS.FAIL.bg, color: CHECK_STATUS.FAIL.text, border: `1px solid ${CHECK_STATUS.FAIL.border}` },
};

// One primary button per view. 44px high at least, 8px radius.
export default function Button({ variant = 'primary', children, style, className = '', ...props }) {
  return (
    <button
      {...props}
      className={`mdd-btn mdd-btn-${variant} ${className}`.trim()}
      style={{
        minHeight: 44, padding: '0 20px', borderRadius: 8, fontSize: 14, fontWeight: 600, cursor: 'pointer',
        display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 8, whiteSpace: 'nowrap',
        ...VARIANTS[variant], ...style,
      }}
    >
      {children}
    </button>
  );
}
