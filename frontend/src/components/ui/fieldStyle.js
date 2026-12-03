import { BRAND } from '../../constants/theme';

// Text field: 44px high, a line border (the 2px blue focus border comes from GlobalStyles .mdd-field).
export const fieldStyle = {
  minHeight: 44, width: '100%', padding: '0 12px', border: `1px solid ${BRAND.line}`, borderRadius: 8,
  background: BRAND.white, color: BRAND.ink, fontSize: 15,
};

export const labelStyle = { display: 'block', fontSize: 13, fontWeight: 500, color: BRAND.ink, marginBottom: 6 };
