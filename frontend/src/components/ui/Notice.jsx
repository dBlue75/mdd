import React from 'react';
import { CHECK_STATUS } from '../../constants/theme';

// An inline panel: tone "info" (blue) or "fail" (red). Failures use role="alert".
export default function Notice({ tone = 'info', children, style, action }) {
  const s = tone === 'fail' ? CHECK_STATUS.FAIL : CHECK_STATUS.INFO;
  return (
    <div role={tone === 'fail' ? 'alert' : 'status'} style={{
      background: s.bg, border: `1px solid ${s.border}`, color: s.text, borderRadius: 8, padding: '12px 16px',
      fontSize: 14, display: 'flex', alignItems: 'center', gap: 12, ...style,
    }}>
      <div style={{ flex: 1 }}>{children}</div>
      {action}
    </div>
  );
}
