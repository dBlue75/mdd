import React, { useState, useEffect } from 'react';
import { Outlet, NavLink, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { THEME, TYPE, SPACE, BREAKPOINTS } from '../constants/theme';
import PageContainer from './ui/PageContainer';

const ShieldIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.2">
    <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>
  </svg>
);

const MenuIcon = ({ open }) => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
    {open ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
  </svg>
);

export default function Layout() {
  const { user, logout, isManager, isAdmin } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);

  // Close the menu after navigating, and on Escape.
  useEffect(() => { setMenuOpen(false); }, [pathname]);
  useEffect(() => {
    if (!menuOpen) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') setMenuOpen(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [menuOpen]);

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
  const displayName = user?.name || user?.email;

  // Header and footer text is full white: even 70% white on teal is only 3.1:1.
  // The current page is a solid white pill with teal text (4.9:1) rather than
  // dimming every other link. Under 1024px the nav, user name and Logout move
  // into a menu so the bar never overflows a phone.
  return (
    <div style={{ minHeight:'100vh', background:THEME.cream, display:'flex', flexDirection:'column' }}>
      <style>{`
        .nav-link { padding: 6px 14px; border-radius: 20px; font-size: ${TYPE.small}px; font-weight: 600;
          color: #fff; text-decoration: none; transition: background .2s; white-space: nowrap; }
        .nav-link:hover { background: rgba(255,255,255,0.18); }
        .nav-link.active { color: ${THEME.tealText}; background: #fff; font-weight: 700; }

        .mdd-menu-btn { display: none; margin-left: auto; width: 44px; height: 44px; align-items: center; justify-content: center;
          background: transparent; border: 1px solid rgba(255,255,255,.6); border-radius: 8px; cursor: pointer; }
        .mdd-menu-panel { display: none; }
        .mdd-menu-link { display: block; padding: 14px 12px; color: #fff; text-decoration: none; font-size: ${TYPE.body}px;
          font-weight: 600; border-radius: 8px; }
        .mdd-menu-link.active { background: #fff; color: ${THEME.tealText}; font-weight: 700; }

        @media (max-width: ${BREAKPOINTS.desktop}px) {
          .mdd-nav-desktop, .mdd-user-desktop { display: none !important; }
          .mdd-menu-btn { display: inline-flex; }
          .mdd-menu-panel { display: block; position: absolute; left: 0; right: 0; top: 58px; background: ${THEME.teal};
            padding: 8px 16px 16px; box-shadow: 0 12px 24px rgba(2,128,144,.35); border-top: 1px solid rgba(255,255,255,.25); }
        }
        @media (max-width: ${BREAKPOINTS.mobile}px) {
          .mdd-brand-sub { display: none; }
          .mdd-footer-inner { flex-direction: column; align-items: flex-start !important; }
        }
      `}</style>

      {/* Top bar */}
      <header style={{
        background: THEME.teal, height: 58, position: 'sticky', top: 0, zIndex: 100,
        boxShadow: '0 2px 16px rgba(2,128,144,.3)',
      }}>
        <PageContainer style={{ height: '100%', display: 'flex', alignItems: 'center' }}>
          {/* Brand */}
          <div style={{ display:'flex', alignItems:'center', gap:SPACE.md }}>
            <div style={{ width:36, height:36, borderRadius:'50%', background:'rgba(255,255,255,.14)', display:'flex', alignItems:'center', justifyContent:'center', flexShrink:0 }}>
              <ShieldIcon />
            </div>
            <div>
              <div style={{ fontSize:TYPE.h3, fontWeight:700, color:'#fff', lineHeight:1 }}>MDD</div>
              <div className="mdd-brand-sub" style={{ fontSize:TYPE.micro, color:'#fff', letterSpacing:'.16em', textTransform:'uppercase', marginTop:2, whiteSpace:'nowrap' }}>Merchant Intelligence Platform</div>
            </div>
          </div>

          {/* Nav (desktop) */}
          <nav className="mdd-nav-desktop" style={{ marginLeft:36, display:'flex', gap:SPACE.xs }}>
            {navItems.map(n => (
              <NavLink key={n.to} to={n.to} className="nav-link">{n.label}</NavLink>
            ))}
          </nav>

          {/* User menu (desktop) */}
          <div className="mdd-user-desktop" style={{ marginLeft:'auto', display:'flex', alignItems:'center', gap:SPACE.md }}>
            <div style={{ display:'flex', alignItems:'center', gap:6, padding:'4px 12px', background:'rgba(0,0,0,.14)', borderRadius:20 }}>
              <div style={{ width:6, height:6, borderRadius:'50%', background:'#fff', boxShadow:'0 0 8px #fff' }}/>
              <span style={{ fontSize:TYPE.micro, color:'#fff', letterSpacing:'.12em', textTransform:'uppercase', whiteSpace:'nowrap' }}>Live · India BFSI</span>
            </div>
            <div style={{ fontSize:TYPE.small, color:'#fff' }}>{displayName}</div>
            <button onClick={handleLogout} style={{
              padding:'5px 12px', background:'rgba(0,0,0,.14)', border:'1px solid rgba(255,255,255,.6)',
              borderRadius:4, fontSize:TYPE.micro, color:'#fff', cursor:'pointer',
              letterSpacing:'.08em', textTransform:'uppercase',
            }}>
              Logout
            </button>
          </div>

          {/* Menu button (phone and tablet) */}
          <button className="mdd-menu-btn" onClick={() => setMenuOpen(o => !o)}
            aria-label={menuOpen ? 'Close menu' : 'Open menu'} aria-expanded={menuOpen} aria-controls="mdd-menu">
            <MenuIcon open={menuOpen} />
          </button>
        </PageContainer>

        {menuOpen && (
          <div id="mdd-menu" className="mdd-menu-panel">
            <nav>
              {navItems.map(n => (
                <NavLink key={n.to} to={n.to} className="mdd-menu-link">{n.label}</NavLink>
              ))}
            </nav>
            <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', gap:SPACE.md, padding:'12px 12px 0', marginTop:SPACE.sm, borderTop:'1px solid rgba(255,255,255,.25)' }}>
              <div style={{ fontSize:TYPE.small, color:'#fff', overflowWrap:'anywhere' }}>{displayName}</div>
              <button onClick={handleLogout} style={{
                padding:'10px 16px', background:'rgba(0,0,0,.14)', border:'1px solid rgba(255,255,255,.6)',
                borderRadius:6, fontSize:TYPE.micro, color:'#fff', cursor:'pointer',
                letterSpacing:'.08em', textTransform:'uppercase', flexShrink:0,
              }}>
                Logout
              </button>
            </div>
          </div>
        )}
      </header>

      {/* Page content */}
      <main style={{ flex:1 }}>
        <Outlet />
      </main>

      {/* Footer */}
      <footer style={{ background:THEME.teal, padding:'14px 0' }}>
        <PageContainer className="mdd-footer-inner" style={{ display:'flex', justifyContent:'space-between', alignItems:'center', gap:SPACE.md, flexWrap:'wrap' }}>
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
