import React from 'react';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Outlet } from 'react-router-dom';

// The pages and layout are not under test here, only the routing, so they are stubs.
let mockAuth = { user: null, loading: false, isAdmin: false };
vi.mock('./context/AuthContext', () => ({
  useAuth: () => mockAuth,
  AuthProvider: ({ children }) => children,
}));
vi.mock('./components/Layout',         () => ({ default: () => <div data-testid="layout"><Outlet /></div> }));
vi.mock('./pages/LoginPage',           () => ({ default: () => <div>login page</div> }));
vi.mock('./pages/NewCheckPage',        () => ({ default: () => <div>new check page</div> }));
vi.mock('./pages/CasesPage',           () => ({ default: () => <div>cases page</div> }));
vi.mock('./pages/CaseDetailPage',      () => ({ default: () => <div>case detail page</div> }));
vi.mock('./pages/DashboardPage',       () => ({ default: () => <div>dashboard page</div> }));
vi.mock('./pages/AdminPage',           () => ({ default: () => <div>admin page</div> }));

import { AppRoutes } from './App';

function renderAt(path) {
  return render(<MemoryRouter initialEntries={[path]}><AppRoutes /></MemoryRouter>);
}

const LANDING_H1 = 'From a domain name to an onboarding decision.';

describe('routing around the landing page', () => {
  beforeEach(() => { mockAuth = { user: null, loading: false, isAdmin: false }; });

  test('a logged-out visitor at / sees the landing page', () => {
    renderAt('/');
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(LANDING_H1);
  });

  test('a logged-in user at / is redirected to /check', () => {
    mockAuth = { user: { id: 'u1', role: 'analyst' }, loading: false, isAdmin: false };
    renderAt('/');
    expect(screen.getByText('new check page')).toBeTruthy();
    expect(screen.queryByText(LANDING_H1)).toBeNull();
  });

  test('while auth is loading, / shows the loading state and does not flash the landing page', () => {
    mockAuth = { user: null, loading: true, isAdmin: false };
    renderAt('/');
    expect(screen.getByText('Loading…')).toBeTruthy();
    expect(screen.queryByText(LANDING_H1)).toBeNull();
  });

  test('a logged-out visitor on an app URL goes to /login, not the landing page', () => {
    renderAt('/cases');
    expect(screen.getByText('login page')).toBeTruthy();
    expect(screen.queryByText(LANDING_H1)).toBeNull();
  });

  test('/login shows the login page to a visitor', () => {
    renderAt('/login');
    expect(screen.getByText('login page')).toBeTruthy();
  });

  test('an unknown URL falls back to / (the landing page for a visitor)', () => {
    renderAt('/no-such-page');
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(LANDING_H1);
  });

  test('the app URLs still work for a logged-in user, inside the layout', () => {
    mockAuth = { user: { id: 'u1', role: 'analyst' }, loading: false, isAdmin: false };
    for (const [path, text] of [['/check', 'new check page'], ['/cases', 'cases page'], ['/dashboard', 'dashboard page'], ['/cases/abc', 'case detail page']]) {
      const { unmount } = renderAt(path);
      expect(screen.getByText(text)).toBeTruthy();
      expect(screen.getByTestId('layout')).toBeTruthy();
      unmount();
    }
  });

  test('/admin is for admins: a non-admin is sent home, an admin sees it', () => {
    mockAuth = { user: { id: 'u1', role: 'analyst' }, loading: false, isAdmin: false };
    const first = renderAt('/admin');
    expect(screen.queryByText('admin page')).toBeNull();
    first.unmount();

    mockAuth = { user: { id: 'a1', role: 'admin' }, loading: false, isAdmin: true };
    renderAt('/admin');
    expect(screen.getByText('admin page')).toBeTruthy();
  });

  test('a logged-in user visiting /login is sent on to the app', () => {
    mockAuth = { user: { id: 'u1', role: 'analyst' }, loading: false, isAdmin: false };
    renderAt('/login');
    expect(screen.getByText('new check page')).toBeTruthy();
  });
});
