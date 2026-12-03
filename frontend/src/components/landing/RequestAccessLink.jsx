import React from 'react';

// Where "Request access" points comes from VITE_REQUEST_ACCESS_URL (a mailto: address or a
// form URL). It is read at render time, never hardcoded. No value, or an unsafe one, means the
// link is not rendered at all: the page never shows a link that goes nowhere.
export function getRequestAccessUrl() {
  const url = String(import.meta.env.VITE_REQUEST_ACCESS_URL || '').trim();
  return /^(https?:|mailto:)/i.test(url) ? url : '';
}

export default function RequestAccessLink({ size = 15, underline = false }) {
  const url = getRequestAccessUrl();
  if (!url) return null;
  const external = /^https?:/i.test(url);
  return (
    <a
      className="lp-link-ink"
      href={url}
      {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
      style={{ fontSize: size, fontWeight: 500, textDecoration: underline ? 'underline' : 'none' }}
    >
      Request access
    </a>
  );
}
