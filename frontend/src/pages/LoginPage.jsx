import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { BRAND, BRAND_FONT, BREAKPOINTS } from '../constants/theme';
import ShieldMark from '../components/landing/ShieldMark';
import RequestAccessLink, { getRequestAccessUrl } from '../components/landing/RequestAccessLink';

// Split-screen log in, from design/app/login.dc.html: a dark panel with the product message on
// the left, the form on a white panel on the right. Under 640px only the logo stays on top.
export default function LoginPage() {
  const [email,    setEmail]    = useState('');
  const [password, setPassword] = useState('');
  const [error,    setError]    = useState('');
  const [loading,  setLoading]  = useState(false);
  const { login }  = useAuth();
  const navigate   = useNavigate();

  async function handleSubmit(e) {
    e.preventDefault();
    if (!email || !password) { setError('Email and password are required'); return; }
    setError(''); setLoading(true);
    try {
      await login(email.trim(), password);
      navigate('/check', { replace: true });
    } catch (err) {
      setError(err.response?.data?.error || 'Login failed — check your credentials');
    } finally {
      setLoading(false);
    }
  }

  const label = { fontSize: 13, fontWeight: 500, color: BRAND.ink };
  const input = {
    minHeight: 44, border: `1px solid ${BRAND.line}`, borderRadius: 8, padding: '0 12px',
    fontFamily: 'inherit', fontSize: 15, color: BRAND.ink, background: BRAND.white, boxSizing: 'border-box', width: '100%',
  };
  const showRequestAccess = !!getRequestAccessUrl();

  return (
    <div className="login-root" style={{ minHeight: '100vh', display: 'flex', flexWrap: 'wrap', fontFamily: BRAND_FONT.body, color: BRAND.body }}>
      <style>{`
        .login-root a:focus-visible, .login-btn:focus-visible { outline: 2px solid ${BRAND.blue}; outline-offset: 3px; }
        .login-hero a:focus-visible { outline-color: ${BRAND.white}; }
        .login-input:focus { outline: 2px solid ${BRAND.blue}; outline-offset: 1px; border-color: ${BRAND.blue}; }
        .login-btn { background: ${BRAND.blue}; transition: background .15s; }
        .login-btn:hover:not([disabled]) { background: ${BRAND.blueDeep}; }
        .login-btn:disabled { opacity: .6; cursor: not-allowed; }
        .lp-link-light:hover { color: ${BRAND.blueDeep} !important; }
        @media (max-width: ${BREAKPOINTS.mobile}px) {
          .login-root { align-content: flex-start !important; }
          .login-hero { flex-basis: auto !important; padding: 20px 24px !important; gap: 0 !important; }
          .login-hero-copy, .login-hero-art { display: none !important; }
          .login-form-panel { align-items: flex-start !important; padding-top: 32px !important; }
        }
      `}</style>

      <section className="login-hero" style={{
        flex: '1 1 480px', minWidth: 0, background: BRAND.ink, color: BRAND.onInk, padding: 48, boxSizing: 'border-box',
        display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 48,
      }}>
        <Link to="/" aria-label="MDD, Merchant Due Diligence, home" style={{ display: 'flex', alignItems: 'center', gap: 12, textDecoration: 'none', color: 'inherit', alignSelf: 'flex-start' }}>
          <ShieldMark />
          <span style={{ display: 'flex', flexDirection: 'column' }}>
            <b style={{ fontFamily: BRAND_FONT.heading, fontSize: 18, fontWeight: 600 }}>MDD</b>
            <span style={{ fontSize: 12, color: BRAND.onInkSoft }}>Merchant Due Diligence</span>
          </span>
        </Link>

        <div className="login-hero-copy" style={{ display: 'flex', flexDirection: 'column', gap: 16, maxWidth: 480 }}>
          <h2 style={{ margin: 0, fontFamily: BRAND_FONT.heading, fontWeight: 600, fontSize: 40, lineHeight: 1.1 }}>
            From a domain name to an onboarding decision.
          </h2>
          <p style={{ margin: 0, fontSize: 16, lineHeight: 1.6, color: BRAND.onInkMuted }}>
            Risk level, recommendation and a report you can file, checked against a 16-point framework built on Indian regulation.
          </p>
        </div>

        <svg className="login-hero-art" aria-hidden="true" width="320" height="120" viewBox="0 0 320 120" fill="none" stroke={BRAND.inkChip} strokeWidth="1.5" style={{ maxWidth: '100%' }}>
          <path d="M10 100L80 40l70 34 60-52 100 56" />
          <path d="M10 30l70 10 70 34 60 8 100-70" />
          <g fill={BRAND.ink} stroke={BRAND.sky} strokeWidth="2">
            <circle cx="80" cy="40" r="6" /><circle cx="150" cy="74" r="6" /><circle cx="210" cy="22" r="6" /><circle cx="210" cy="82" r="6" />
          </g>
        </svg>
      </section>

      <section className="login-form-panel" style={{
        flex: '1 1 480px', minWidth: 0, background: BRAND.white, display: 'flex', alignItems: 'center', justifyContent: 'center',
        padding: '48px 24px', boxSizing: 'border-box',
      }}>
        <form onSubmit={handleSubmit} noValidate style={{ width: '100%', maxWidth: 380, display: 'flex', flexDirection: 'column', gap: 18 }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <h1 style={{ margin: 0, fontFamily: BRAND_FONT.heading, fontWeight: 600, fontSize: 28, color: BRAND.ink }}>Log in</h1>
            <span style={{ fontSize: 14, color: BRAND.muted }}>Use the account your administrator set up for you.</span>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <label htmlFor="login-email" style={label}>Work email</label>
            <input
              id="login-email" className="login-input" type="email" value={email}
              onChange={e => setEmail(e.target.value)} placeholder="analyst@yourbank.com"
              autoComplete="email" style={input}
            />
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <label htmlFor="login-password" style={label}>Password</label>
            <input
              id="login-password" className="login-input" type="password" value={password}
              onChange={e => setPassword(e.target.value)} autoComplete="current-password" style={input}
            />
          </div>

          {error && (
            <div role="alert" style={{ background: '#FDF1F1', border: '1px solid #EBC0BE', color: '#A33D39', borderRadius: 8, padding: '10px 12px', fontSize: 13 }}>
              {error}
            </div>
          )}

          <button
            type="submit" disabled={loading} className="login-btn"
            style={{
              minHeight: 46, display: 'flex', alignItems: 'center', justifyContent: 'center', borderRadius: 8, border: 'none',
              color: BRAND.white, fontFamily: 'inherit', fontSize: 15, fontWeight: 600, cursor: 'pointer',
            }}
          >
            {loading ? 'Logging in…' : 'Log in'}
          </button>

          {showRequestAccess && (
            <span style={{ fontSize: 14, color: BRAND.muted, textAlign: 'center' }}>
              No account? <RequestAccessLink variant="light" size={14} />
            </span>
          )}
        </form>
      </section>
    </div>
  );
}
