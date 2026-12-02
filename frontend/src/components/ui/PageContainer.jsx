import React from 'react';

// The one centred content column. Header, pages and footer all use it so they
// share a left edge. Width and gutters come from the tokens via GlobalStyles.
// `className` adds extra classes (for example a media-query hook) next to the base one.
export default function PageContainer({ children, style, className, as: Tag = 'div' }) {
  return <Tag className={className ? `mdd-container ${className}` : 'mdd-container'} style={style}>{children}</Tag>;
}
