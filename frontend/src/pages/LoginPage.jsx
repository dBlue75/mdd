import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const THEME = {
  teal:    '#028090',
  mint:    '#00A896',
  cream:   '#F5F5F5',
  charcoal:'#36454F',
  slate:   '#5C7A83',
  border:  '#D5E4E7',
  white:   '#FFFFFF',
  red:     '#D9534F',
  redBg:   '#FDF1F1',
};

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

  return (
    <div style={{
      minHeight:'100vh', background:`linear-gradient(150deg,${THEME.teal} 0%,${THEME.mint} 100%)`,
      display:'flex', alignItems:'center', justifyContent:'center', padding:24,
    }}>
      <style>{`
        * { box-sizing: border-box; }
        input:focus { outline: none; border-color: ${THEME.teal} !important; }
        .login-btn:hover:not([disabled]) { background: ${THEME.mint} !important; }
        .login-btn:disabled { opacity: .6; cursor: not-allowed; }
      `}</style>

      <div style={{
        background:THEME.white, borderRadius:14, padding:'44px 40px', width:'100%', maxWidth:400,
        boxShadow:'0 24px 64px rgba(0,0,0,.2)',
      }}>
        {/* Logo */}
        <div style={{ display:'flex', alignItems:'center', gap:12, marginBottom:32 }}>
          <div style={{ width:40, height:40, borderRadius:'50%', background:THEME.teal, display:'flex', alignItems:'center', justifyContent:'center' }}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.2">
              <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>
            </svg>
          </div>
          <div>
            <div style={{ fontFamily:"'Trebuchet MS','Arial Black',sans-serif", fontSize:18, fontWeight:700, color:THEME.teal }}>MDD</div>
            <div style={{ fontSize:9, color:THEME.slate, letterSpacing:'.18em', textTransform:'uppercase' }}>Merchant Intelligence Platform</div>
          </div>
        </div>

        <div style={{ fontFamily:"'Trebuchet MS',sans-serif", fontSize:22, fontWeight:700, color:THEME.charcoal, marginBottom:6 }}>Sign In</div>
        <div style={{ fontSize:13, color:THEME.slate, marginBottom:28 }}>Access the compliance dashboard</div>

        {error && (
          <div style={{ background:THEME.redBg, border:`1px solid #EBA9A7`, borderRadius:6, padding:'10px 14px', marginBottom:18, fontSize:12, color:THEME.red }}>
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit}>
          <div style={{ marginBottom:16 }}>
            <label style={{ display:'block', fontSize:10, fontWeight:700, color:THEME.slate, letterSpacing:'.12em', textTransform:'uppercase', marginBottom:6 }}>
              Email Address
            </label>
            <input
              type="email"
              value={email}
              onChange={e => setEmail(e.target.value)}
              placeholder="analyst@yourbank.com"
              autoComplete="email"
              style={{
                width:'100%', padding:'12px 14px', border:`1.5px solid ${THEME.border}`,
                borderRadius:8, fontSize:14, color:THEME.charcoal,
                fontFamily:'Calibri,Arial,sans-serif', background:THEME.cream,
                transition:'border-color .2s',
              }}
            />
          </div>

          <div style={{ marginBottom:28 }}>
            <label style={{ display:'block', fontSize:10, fontWeight:700, color:THEME.slate, letterSpacing:'.12em', textTransform:'uppercase', marginBottom:6 }}>
              Password
            </label>
            <input
              type="password"
              value={password}
              onChange={e => setPassword(e.target.value)}
              placeholder="••••••••"
              autoComplete="current-password"
              style={{
                width:'100%', padding:'12px 14px', border:`1.5px solid ${THEME.border}`,
                borderRadius:8, fontSize:14, color:THEME.charcoal,
                fontFamily:'Calibri,Arial,sans-serif', background:THEME.cream,
                transition:'border-color .2s',
              }}
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="login-btn"
            style={{
              width:'100%', padding:'14px', background:THEME.teal, color:'#fff',
              border:'none', borderRadius:8, cursor:'pointer',
              fontSize:11, fontFamily:"'Trebuchet MS',sans-serif", fontWeight:700,
              letterSpacing:'.14em', textTransform:'uppercase', transition:'background .2s',
            }}
          >
            {loading ? 'Signing in…' : 'Sign In →'}
          </button>
        </form>

        <div style={{ marginTop:24, textAlign:'center', fontSize:10, color:THEME.slate }}>
          MDD Trust Score · BFSI India · Visa/Mastercard Compliance
        </div>
      </div>
    </div>
  );
}
