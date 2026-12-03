import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { THEME, BRAND, BRAND_FONT } from '../constants/theme';
import ShieldMark from '../components/landing/ShieldMark';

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

  const label = { display:'block', fontSize:14, fontWeight:500, color:BRAND.ink, marginBottom:6 };
  const input = {
    width:'100%', padding:'12px 14px', border:`1px solid ${BRAND.line}`, borderRadius:8,
    fontSize:15, color:BRAND.body, background:BRAND.white, fontFamily:'inherit', boxSizing:'border-box',
  };

  return (
    <div style={{
      minHeight:'100vh', background:BRAND.ink, fontFamily:BRAND_FONT.body,
      display:'flex', alignItems:'center', justifyContent:'center', padding:24, boxSizing:'border-box',
    }}>
      <style>{`
        .login-input:focus { outline: 2px solid ${BRAND.blue}; outline-offset: 1px; border-color: ${BRAND.blue} !important; }
        .login-btn { background: ${BRAND.blue}; }
        .login-btn:hover:not([disabled]) { background: ${BRAND.blueDeep}; }
        .login-btn:focus-visible { outline: 2px solid ${BRAND.blue}; outline-offset: 3px; }
        .login-btn:disabled { opacity: .6; cursor: not-allowed; }
        .login-back { color: ${BRAND.blue}; }
        .login-back:hover { color: ${BRAND.ink}; }
      `}</style>

      <div style={{
        background:BRAND.white, borderRadius:14, padding:'40px 36px', width:'100%', maxWidth:400,
        boxSizing:'border-box',
      }}>
        <div style={{ display:'flex', alignItems:'center', gap:12, marginBottom:28 }}>
          <ShieldMark size={40} />
          <div>
            <div style={{ fontFamily:BRAND_FONT.heading, fontSize:18, fontWeight:600, color:BRAND.ink }}>MDD</div>
            <div style={{ fontSize:12, color:BRAND.muted }}>Merchant Due Diligence</div>
          </div>
        </div>

        <h1 style={{ margin:'0 0 6px', fontFamily:BRAND_FONT.heading, fontSize:26, fontWeight:600, color:BRAND.ink }}>Log in</h1>
        <div style={{ fontSize:14, color:BRAND.muted, marginBottom:24 }}>Accounts are set up by your administrator.</div>

        {error && (
          <div role="alert" style={{ background:THEME.redBg, border:'1px solid #EBA9A7', borderRadius:8, padding:'10px 14px', marginBottom:18, fontSize:13, color:THEME.redText }}>
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit}>
          <div style={{ marginBottom:16 }}>
            <label htmlFor="login-email" style={label}>Email</label>
            <input
              id="login-email" className="login-input" type="email" value={email}
              onChange={e => setEmail(e.target.value)} placeholder="name@company.com"
              autoComplete="email" style={input}
            />
          </div>

          <div style={{ marginBottom:24 }}>
            <label htmlFor="login-password" style={label}>Password</label>
            <input
              id="login-password" className="login-input" type="password" value={password}
              onChange={e => setPassword(e.target.value)} placeholder="Your password"
              autoComplete="current-password" style={input}
            />
          </div>

          <button
            type="submit" disabled={loading} className="login-btn"
            style={{
              width:'100%', padding:'14px', color:BRAND.white, border:'none', borderRadius:8, cursor:'pointer',
              fontSize:15, fontWeight:600, fontFamily:'inherit', transition:'background .15s',
            }}
          >
            {loading ? 'Logging in…' : 'Log in'}
          </button>
        </form>

        <div style={{ marginTop:24, textAlign:'center', fontSize:14 }}>
          <Link className="login-back" to="/">← Back to home</Link>
        </div>
      </div>
    </div>
  );
}
