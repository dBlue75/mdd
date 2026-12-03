import React from 'react';
import { Outlet, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { BRAND, BRAND_FONT, BREAKPOINTS } from '../constants/theme';
import PageContainer from './ui/PageContainer';
import ShieldMark from './landing/ShieldMark';

// Shared shell, from design/app/appHeader.dc.html: an ink header, the page on paper, a white footer.
export default function Layout() {
  const { user, logout, isManager, isAdmin } = useAuth();
  const navigate = useNavigate();

  function handleLogout() {
    logout();
    navigate('/login');
  }

  const navItems = [
    { to: '/check',     label: 'New check' },
    { to: '/cases',     label: 'Case history' },
    ...(isManager ? [{ to: '/dashboard', label: 'Dashboard' }] : []),
    ...(isAdmin   ? [{ to: '/admin',     label: 'Admin' }]     : []),
  ];
  const displayName = user?.name || user?.email;

  return (
    <div style={{ minHeight: '100vh', background: BRAND.paper, display: 'flex', flexDirection: 'column' }}>
      <style>{`
        .nav-link { padding: 22px 0 18px; border-bottom: 2px solid transparent; font-size: 14px; font-weight: 500;
          color: ${BRAND.onInkMuted}; text-decoration: none; white-space: nowrap; }
        .nav-link:focus-visible, .mdd-logout:focus-visible { outline-color: ${BRAND.white}; }
        .nav-link:hover { color: ${BRAND.white}; }
        .nav-link.active { color: ${BRAND.white}; border-bottom-color: ${BRAND.onInkLabel}; }
        .mdd-logout { background: none; border: none; cursor: pointer; font-size: 14px; font-weight: 500; color: ${BRAND.onInkLabel}; padding: 8px 0; }
        .mdd-logout:hover { color: ${BRAND.white}; text-decoration: underline; }
        .mdd-header-inner { display: flex; align-items: center; gap: 40px; min-height: 64px; }
        @media (max-width: ${BREAKPOINTS.mobile}px) {
          .mdd-header-inner { flex-wrap: wrap; gap: 0 16px; padding-top: 10px; }
          .mdd-nav { order: 3; width: 100%; gap: 20px !important; overflow-x: auto; }
          .mdd-nav .nav-link { padding: 12px 0 10px; }
          .mdd-user-meta { display: none !important; }
          .mdd-user { margin-left: auto; }
          .mdd-footer-inner { flex-direction: column; align-items: flex-start !important; }
        }
      `}</style>

      <header style={{ background: BRAND.ink, position: 'sticky', top: 0, zIndex: 100 }}>
        <PageContainer className="mdd-header-inner">
          <NavLink to="/check" aria-label="MDD, Merchant Due Diligence, new check" style={{ display: 'flex', alignItems: 'center', gap: 12, textDecoration: 'none', color: BRAND.onInk }}>
            <ShieldMark size={32} />
            <span style={{ display: 'flex', flexDirection: 'column' }}>
              <b style={{ fontFamily: BRAND_FONT.heading, fontSize: 16, fontWeight: 600 }}>MDD</b>
              <span style={{ fontSize: 11, color: BRAND.onInkSoft }}>Merchant Due Diligence</span>
            </span>
          </NavLink>

          <nav className="mdd-nav" aria-label="Main" style={{ display: 'flex', gap: 28 }}>
            {navItems.map(n => <NavLink key={n.to} to={n.to} className="nav-link">{n.label}</NavLink>)}
          </nav>

          <div className="mdd-user" style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 14 }}>
            <span className="mdd-user-meta" style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <span style={{ fontSize: 14, color: BRAND.onInk }}>{displayName}</span>
              {user?.role && (
                <span style={{ background: BRAND.inkChip, color: BRAND.onInkMuted, fontSize: 12, padding: '4px 10px', borderRadius: 999, textTransform: 'capitalize' }}>{user.role}</span>
              )}
            </span>
            <button className="mdd-logout" onClick={handleLogout}>Log out</button>
          </div>
        </PageContainer>
      </header>

      <main style={{ flex: 1 }}>
        <Outlet />
      </main>

      <footer style={{ background: BRAND.white, borderTop: `1px solid ${BRAND.line}`, padding: '16px 0' }}>
        <PageContainer className="mdd-footer-inner" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
          <span style={{ fontSize: 13, color: BRAND.muted }}>MDD · Merchant Due Diligence</span>
          <span style={{ fontSize: 13, color: BRAND.muted }}>{new Date().getFullYear()}</span>
        </PageContainer>
      </footer>
    </div>
  );
}
