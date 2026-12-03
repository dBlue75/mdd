// Design tokens: the single source for colour, type, spacing and layout.

export const SPACE = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32, xxxl: 48 };

// Content column. Side padding is 24px, or 16px under the mobile breakpoint (see GlobalStyles).
export const LAYOUT = { contentMaxWidth: 1200 };
export const BREAKPOINTS = { mobile: 640, desktop: 1024 };

// ── Landing page and login brand (from design/landingPage/landingPageSpec.md) ──
// Built on the dBlue logo (#004AAD). Used by the landing page, the login and the whole app.
export const BRAND = {
  blue:      '#004AAD', // logo, primary buttons, links. 8:1 on white, safe for text
  blueDeep:  '#003A8C', // hover and pressed
  ink:       '#0A1F44', // hero and footer background, headings
  sky:       '#4F8DF5', // small accents only, never text on white
  body:      '#33415C', // body text
  muted:     '#4A5A78', // secondary text
  line:      '#D6E0F0', // borders
  lineSoft:  '#E6EBF3', // rules inside cards
  paper:     '#F5F7FB', // page background
  tint:      '#E8F0FB', // chips, highlighted strips, mono snippets
  white:     '#FFFFFF',

  // On the ink background
  onInk:      '#FFFFFF',
  onInkMuted: '#C9D6EE',
  onInkSoft:  '#AFC4E6',
  onInkLabel: '#8DB4FF', // eyebrow labels and links on ink
  inkChip:    '#16305E',
};

// The risk scale. Always shown with its word, never colour alone.
export const RISK = {
  low:      { text: '#17703D', bg: '#EDF7F2' },
  medium:   { text: '#8A5A0E', bg: '#FEF8EC' },
  high:     { text: '#A24A07', bg: '#FDF0E6' },
  critical: { text: '#FFFFFF', bg: '#A33D39' },
};

export const BRAND_FONT = {
  heading: '"IBM Plex Sans", "Segoe UI", system-ui, sans-serif',
  body:    'Inter, "Segoe UI", system-ui, sans-serif',
  mono:    '"IBM Plex Mono", ui-monospace, Consolas, monospace',
};

// ── Result, risk, case status and decision tokens (design spec, part B, section 12.2) ──
// Result of one check. Labels are sentence case; no glyphs inside the badge.
export const CHECK_STATUS = {
  PASS:         { label: 'Pass',          text: '#17703D', bg: '#EDF7F2', border: '#BFE3CD' },
  CAUTION:      { label: 'Caution',       text: '#8A5A0E', bg: '#FEF8EC', border: '#F3D9A4' },
  FAIL:         { label: 'Fail',          text: '#A33D39', bg: '#FDF1F1', border: '#EBC0BE' },
  CRITICAL:     { label: 'Critical fail', text: '#FFFFFF', bg: '#A33D39', border: '#A33D39' },
  INFO:         { label: 'Info',          text: '#004AAD', bg: '#E8F0FB', border: '#C7D8F3' },
  NOT_ASSESSED: { label: 'Not assessed',  text: '#4A5A78', bg: '#EEF1F6', border: '#D6E0F0' },
};

// Overall risk. Keys match the backend values.
export const RISK_LEVEL = {
  LOW:          { label: 'Low',        text: '#17703D', bg: '#EDF7F2', border: '#BFE3CD' },
  'MEDIUM-LOW': { label: 'Medium-low', text: '#17703D', bg: '#FFFFFF', border: '#BFE3CD' },
  MEDIUM:       { label: 'Medium',     text: '#8A5A0E', bg: '#FEF8EC', border: '#F3D9A4' },
  HIGH:         { label: 'High',       text: '#A24A07', bg: '#FDF0E6', border: '#F2C9A8' },
  CRITICAL:     { label: 'Critical',   text: '#FFFFFF', bg: '#A33D39', border: '#A33D39' },
};

// Where a case is in processing. Shown as a dot and a word, never a chip.
export const CASE_STATUS = {
  completed:  { label: 'Completed',  text: '#17703D', dot: '#17703D' },
  processing: { label: 'Processing', text: '#004AAD', dot: '#4F8DF5' },
  pending:    { label: 'Pending',    text: '#4A5A78', dot: '#AFC4E6' },
  failed:     { label: 'Failed',     text: '#A33D39', dot: '#A33D39' },
};

// Recommendations and manager decisions. Ink text plus a dot.
export const DECISION = {
  APPROVE:                   { label: 'Approve',                 dot: '#17703D' },
  APPROVED:                  { label: 'Approved',                dot: '#17703D' },
  'APPROVE WITH CONDITIONS': { label: 'Approve with conditions', dot: '#004AAD' },
  APPROVE_WITH_CONDITIONS:   { label: 'Approve with conditions', dot: '#004AAD' },
  ESCALATE:                  { label: 'Escalated',               dot: '#C28A1E' },
  ESCALATED:                 { label: 'Escalated',               dot: '#C28A1E' },
  DECLINE:                   { label: 'Decline',                 dot: '#A33D39' },
  DECLINED:                  { label: 'Declined',                dot: '#A33D39' },
};

// A raw value we have no token for is shown in neutral grey, never as an empty badge.
export const NEUTRAL = { text: '#4A5A78', bg: '#EEF1F6', border: '#D6E0F0', dot: '#AFC4E6' };
