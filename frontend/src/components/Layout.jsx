import React from 'react';
import { Outlet, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const DS = {
  teal:    '#028090',
  mint:    '#00A896',
  cream:   '#F5F5F5',
  charcoal:'#36454F',
  slate:   '#5C7A83',
  border:  '#D5E4E7',
  white:   '#FFFFFF',
};

const ShieldIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.2">
    <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>
  </svg>
);

export default function Layout() {
  const { user, logout, isManager, isAdmin } = useAuth();
  const navigate = useNavigate();

  function handleLogout() {
    logout();
    navigate('/login');
  }

  const navItems = [
    { to: '/check',     label: 'New Check' },
    { to: '/cases',     label: 'Case History' },
    ...(isManager ? [{ to: '/dashboard', label: 'Dashboard' }] : []),
    ...(isAdmin   ? [{ to: '/admin',     label: 'Admin' }]     : []),
  ];

  return (
    <div style={{ minHeight:'100vh', background:DS.cream, display:'flex', flexDirection:'column' }}>
      <style>{`
        * { box-sizing: border-box; }
        ::-webkit-scrollbar { width: 5px; }
        ::-webkit-scrollbar-thumb { background: ${DS.border}; border-radius: 3px; }
        .nav-link { padding: 5px 14px; border-radius: 20px; font-size: 11px;
          font-family: 'Trebuchet MS', sans-serif; font-weight: 400;
          color: rgba(255,255,255,0.55); text-decoration: none; transition: all .2s; }
        .nav-link:hover { color: #fff; background: rgba(255,255,255,0.12); }
        .nav-link.active { color: #fff; background: rgba(255,255,255,0.18); font-weight: 700; }
      `}</style>

      {/* Top bar */}
      <header style={{
        background: DS.teal, padding: '0 32px', height: 58,
        display: 'flex', alignItems: 'center', position: 'sticky', top: 0, zIndex: 100,
        boxShadow: '0 2px 16px rgba(2,128,144,.3)',
      }}>
        {/* Brand */}
        <div style={{ display:'flex', alignItems:'center', gap:12 }}>
          <div style={{ width:36, height:36, borderRadius:'50%', background:'rgba(255,255,255,.14)', display:'flex', alignItems:'center', justifyContent:'center' }}>
            <ShieldIcon />
          </div>
          <div>
            <div style={{ fontFamily:"'Trebuchet MS','Arial Black',sans-serif", fontSize:16, fontWeight:700, color:'#fff', lineHeight:1 }}>DS Authenticate</div>
            <div style={{ fontSize:9, color:'rgba(255,255,255,.5)', letterSpacing:'.2em', textTransform:'uppercase', marginTop:2 }}>Merchant Intelligence Platform</div>
          </div>
        </div>

        {/* Nav */}
        <nav style={{ marginLeft:36, display:'flex', gap:4 }}>
          {navItems.map(n => (
            <NavLink key={n.to} to={n.to} className="nav-link">{n.label}</NavLink>
          ))}
        </nav>

        {/* User menu */}
        <div style={{ marginLeft:'auto', display:'flex', alignItems:'center', gap:12 }}>
          <div style={{ display:'flex', alignItems:'center', gap:6, padding:'4px 12px', background:'rgba(255,255,255,.1)', borderRadius:20 }}>
            <div style={{ width:6, height:6, borderRadius:'50%', background:DS.mint, boxShadow:`0 0 8px ${DS.mint}` }}/>
            <span style={{ fontSize:9, color:'rgba(255,255,255,.6)', letterSpacing:'.14em', textTransform:'uppercase', fontFamily:"'Trebuchet MS',sans-serif" }}>Live · India BFSI</span>
          </div>
          <div style={{ fontSize:11, color:'rgba(255,255,255,.7)', fontFamily:"'Trebuchet MS',sans-serif" }}>
            {user?.name || user?.email}
          </div>
          <button onClick={handleLogout} style={{
            padding:'5px 12px', background:'rgba(255,255,255,.12)', border:'1px solid rgba(255,255,255,.2)',
            borderRadius:4, fontSize:10, color:'rgba(255,255,255,.75)', cursor:'pointer',
            fontFamily:"'Trebuchet MS',sans-serif", letterSpacing:'.08em', textTransform:'uppercase',
          }}>
            Logout
          </button>
        </div>
      </header>

      {/* Page content */}
      <main style={{ flex:1 }}>
        <Outlet />
      </main>

      {/* Footer */}
      <footer style={{ background:DS.teal, padding:'14px 32px', display:'flex', justifyContent:'space-between', alignItems:'center' }}>
        <span style={{ fontSize:10, color:'rgba(255,255,255,.5)', letterSpacing:'.14em', textTransform:'uppercase', fontFamily:"'Trebuchet MS',sans-serif" }}>
          DS Authenticate · Merchant Intelligence Platform · BFSI India
        </span>
        <span style={{ fontSize:9, color:'rgba(255,255,255,.3)', fontFamily:"'Trebuchet MS',sans-serif" }}>
          DS TRUST SCORE™ · Smart Detection · Risk-Based Decisions
        </span>
      </footer>
    </div>
  );
}
