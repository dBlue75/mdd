import React from 'react';

// The one centred content column. Header, pages and footer all use it so they
// share a left edge. Width and gutters come from the tokens via GlobalStyles.
export default function PageContainer({ children, style, as: Tag = 'div' }) {
  return <Tag className="mdd-container" style={style}>{children}</Tag>;
}
