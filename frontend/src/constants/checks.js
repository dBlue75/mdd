// Shared DS brand palette and compliance check constants.
// Single source of truth — import from here, do not copy-paste into pages.

export const DS = {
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
};

export const CHECKS = [
  { id: 'redirect',   label: 'URL Redirection',             group: 'Website Checks'       },
  { id: 'banned',     label: 'Banned / Restricted Content', group: 'Website Checks'       },
  { id: 'bizmodel',   label: 'Business Model',              group: 'Website Checks'       },
  { id: 'mcc',        label: 'MCC Alignment',               group: 'Website Checks'       },
  { id: 'mandatory',  label: 'Mandatory Fields',            group: 'Website Checks'       },
  { id: 'fake',       label: 'Fake / Copy Items',           group: 'Website Checks'       },
  { id: 'multimodel', label: 'Business Model Categories',   group: 'Website Checks'       },
  { id: 'reviews',    label: 'Public Reviews',              group: 'Public Domain Checks' },
  { id: 'traffic',    label: 'Search Traffic',              group: 'Public Domain Checks' },
  { id: 'compliance', label: 'Website Compliance',          group: 'Public Domain Checks' },
  { id: 'negative',   label: 'Negative Information',        group: 'Public Domain Checks' },
  { id: 'ip',         label: 'IP / Domain Verification',    group: 'Public Domain Checks' },
];

export const STATUS_MAP = {
  PASS:     { label: 'PASS',          icon: '✓', color: DS.green,   bg: DS.greenBg, border: '#A3D9B8' },
  CAUTION:  { label: 'CAUTION',       icon: '!', color: DS.amber,   bg: DS.amberBg, border: '#F7CC7A' },
  FAIL:     { label: 'FAIL',          icon: '✕', color: DS.red,     bg: DS.redBg,   border: '#EBA9A7' },
  CRITICAL: { label: 'CRITICAL FAIL', icon: '✕', color: '#B02020',  bg: '#FBEAEA',  border: '#E08080' },
  INFO:     { label: 'INFO',          icon: 'i', color: DS.teal,    bg: '#E8F4F6',  border: '#9EC8CE' },
};

export const RISK_COLOR = {
  LOW:           DS.green,
  'MEDIUM-LOW':  DS.green,
  MEDIUM:        DS.amber,
  HIGH:          DS.red,
  CRITICAL:      '#B02020',
};

export const REC_COLOR = {
  APPROVE:                   DS.green,
  'APPROVE WITH CONDITIONS': DS.amber,
  DECLINE:                   DS.red,
};

export function scoreColor(s) {
  return s <= 300 ? DS.red : s <= 600 ? DS.amber : DS.green;
}
