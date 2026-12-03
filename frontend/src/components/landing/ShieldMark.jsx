import React from 'react';
import { BRAND } from '../../constants/theme';

// The product mark: a blue circle with the thin-line shield (as in heroDirection.dc.html).
export default function ShieldMark({ size = 36 }) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 36 36">
      <circle cx="18" cy="18" r="18" fill={BRAND.blue} />
      <path d="M18 28s7-3.5 7-9v-6l-7-2.6-7 2.6v6c0 5.5 7 9 7 9z" fill="none" stroke={BRAND.white} strokeWidth="1.8" />
    </svg>
  );
}
