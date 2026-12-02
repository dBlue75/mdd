// Design tokens: the single source for colour, type, spacing and layout.
// Pages import from here (or via constants/checks.js, which re-exports THEME).

export const THEME = {
  // Brand colours. Use for fills, borders, accents and badge backgrounds.
  // Do NOT use the bright ones for text on white or cream: they fail contrast.
  teal:     '#028090',
  mint:     '#00A896',
  cream:    '#F5F5F5',
  white:    '#FFFFFF',
  charcoal: '#36454F',
  slate:    '#5C7A83',
  border:   '#D5E4E7',
  mist:     '#B8CDD1',
  red:      '#D9534F',
  amber:    '#F39C12',
  green:    '#27AE60',
  redBg:    '#FDF1F1',
  amberBg:  '#FEF8EC',
  greenBg:  '#EDF7F2',

  // Text-safe variants. Every one is at least 4.6:1 on white, cream, the tinted
  // backgrounds above, and on chips filled with up to 15% of the bright colour
  // over white or cream (WCAG AA needs 4.5:1). Any coloured TEXT uses these.
  tealText:  '#026B79',
  mintText:  '#006F64',
  slateText: '#4C6870',
  amberText: '#8A5A0E',
  greenText: '#17703D',
  redText:   '#A33D39',
};

// Bright colour -> the text-safe colour to use when it colours text.
const TEXT_SAFE = {
  [THEME.teal]:  THEME.tealText,
  [THEME.mint]:  THEME.mintText,
  [THEME.slate]: THEME.slateText,
  [THEME.amber]: THEME.amberText,
  [THEME.green]: THEME.greenText,
  [THEME.red]:   THEME.redText,
};
export const textColor = (c) => TEXT_SAFE[c] || c;

// One font stack on every platform (Calibri is missing on a Mac without Office).
export const FONT = {
  stack: '"Segoe UI", -apple-system, BlinkMacSystemFont, Roboto, "Helvetica Neue", Arial, sans-serif',
};

// Type scale in px. Nothing below micro; micro is for uppercase labels only.
export const TYPE = {
  micro:     11,
  small:     12,
  body:      14,
  bodyLarge: 15,
  h3:        16,
  h2:        20,
  h1:        26,
  display:   36,
};

export const SPACE = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32, xxxl: 48 };
export const RADIUS = { control: 6, card: 10 };

// Content column and gutters. Gutter is 16 under the mobile breakpoint (see global CSS).
export const LAYOUT = { contentMaxWidth: 1200, gutter: 32, gutterMobile: 16 };
export const BREAKPOINTS = { mobile: 640, desktop: 1024 };
