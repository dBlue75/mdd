import React from 'react';
import { Outlet, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { THEME, TYPE, SPACE } from '../constants/theme';
import PageContainer from './ui/PageContainer';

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

  // Header and footer text is full white: even 70% white on teal is only 3.1:1.
  // The current page is a solid white pill with teal text (4.9:1) rather than
  // dimming every other link.
  return (
    <div style={{ minHeight:'100vh', background:THEME.cream, display:'flex', flexDirection:'column' }}>
      <style>{`
        .nav-link { padding: 6px 14px; border-radius: 20px; font-size: ${TYPE.small}px; font-weight: 600;
          color: #fff; text-decoration: none; transition: background .2s; }
        .nav-link:hover { background: rgba(255,255,255,0.18); }
        .nav-link.active { color: ${THEME.tealText}; background: #fff; font-weight: 700; }
      `}</style>

      {/* Top bar */}
      <header style={{
        background: THEME.teal, height: 58, position: 'sticky', top: 0, zIndex: 100,
        boxShadow: '0 2px 16px rgba(2,128,144,.3)',
      }}>
        <PageContainer style={{ height: '100%', display: 'flex', alignItems: 'center' }}>
        {/* Brand */}
        <div style={{ display:'flex', alignItems:'center', gap:SPACE.md }}>
          <div style={{ width:36, height:36, borderRadius:'50%', background:'rgba(255,255,255,.14)', display:'flex', alignItems:'center', justifyContent:'center' }}>
            <ShieldIcon />
          </div>
          <div>
            <div style={{ fontSize:TYPE.h3, fontWeight:700, color:'#fff', lineHeight:1 }}>MDD</div>
            <div style={{ fontSize:TYPE.micro, color:'#fff', letterSpacing:'.16em', textTransform:'uppercase', marginTop:2 }}>Merchant Intelligence Platform</div>
          </div>
        </div>

        {/* Nav */}
        <nav style={{ marginLeft:36, display:'flex', gap:SPACE.xs }}>
          {navItems.map(n => (
            <NavLink key={n.to} to={n.to} className="nav-link">{n.label}</NavLink>
          ))}
        </nav>

        {/* User menu */}
        <div style={{ marginLeft:'auto', display:'flex', alignItems:'center', gap:SPACE.md }}>
          <div style={{ display:'flex', alignItems:'center', gap:6, padding:'4px 12px', background:'rgba(0,0,0,.14)', borderRadius:20 }}>
            <div style={{ width:6, height:6, borderRadius:'50%', background:'#fff', boxShadow:'0 0 8px #fff' }}/>
            <span style={{ fontSize:TYPE.micro, color:'#fff', letterSpacing:'.12em', textTransform:'uppercase' }}>Live · India BFSI</span>
          </div>
          <div style={{ fontSize:TYPE.small, color:'#fff' }}>
            {user?.name || user?.email}
          </div>
          <button onClick={handleLogout} style={{
            padding:'5px 12px', background:'rgba(0,0,0,.14)', border:'1px solid rgba(255,255,255,.6)',
            borderRadius:4, fontSize:TYPE.micro, color:'#fff', cursor:'pointer',
            letterSpacing:'.08em', textTransform:'uppercase',
          }}>
            Logout
          </button>
        </div>
        </PageContainer>
      </header>

      {/* Page content */}
      <main style={{ flex:1 }}>
        <Outlet />
      </main>

      {/* Footer */}
      <footer style={{ background:THEME.teal, padding:'14px 0' }}>
        <PageContainer style={{ display:'flex', justifyContent:'space-between', alignItems:'center', gap:SPACE.lg, flexWrap:'wrap' }}>
        <span style={{ fontSize:TYPE.micro, color:'#fff', letterSpacing:'.14em', textTransform:'uppercase' }}>
          MDD · Merchant Intelligence Platform · BFSI India
        </span>
        <span style={{ fontSize:TYPE.small, color:'#fff' }}>
          MDD TRUST SCORE · Smart Detection · Risk-Based Decisions
        </span>
        </PageContainer>
      </footer>
    </div>
  );
}
