import React from 'react';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';

let mockAuth;
vi.mock('../context/AuthContext', () => ({ useAuth: () => mockAuth }));

import Layout from './Layout';

function renderAt(path) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route element={<Layout />}>
          <Route path="/check" element={<div>check page</div>} />
          <Route path="/cases" element={<div>cases page</div>} />
        </Route>
      </Routes>
    </MemoryRouter>
  );
}

beforeEach(() => {
  mockAuth = { user: { name: 'Asha', role: 'analyst' }, logout: vi.fn(), isManager: false, isAdmin: false };
});

describe('app header', () => {
  test('shows the new name and no Live badge or old footer line', () => {
    renderAt('/check');
    expect(screen.getAllByText(/Merchant Due Diligence/).length).toBeGreaterThan(0);
    const text = document.body.textContent;
    expect(text).not.toMatch(/Live/);
    expect(text).not.toMatch(/Merchant Intelligence Platform/);
    expect(text).not.toMatch(/TRUST SCORE/i);
    expect(screen.getByRole('button', { name: 'Log out' })).toBeTruthy();
  });

  test('marks the active route', () => {
    renderAt('/cases');
    expect(screen.getByRole('link', { name: 'Case history' }).className).toContain('active');
    expect(screen.getByRole('link', { name: 'New check' }).className).not.toContain('active');
  });

  test('shows Admin for admins only', () => {
    renderAt('/check');
    expect(screen.queryByRole('link', { name: 'Admin' })).toBeNull();
    mockAuth = { ...mockAuth, isAdmin: true };
    renderAt('/check');
    expect(screen.getByRole('link', { name: 'Admin' })).toBeTruthy();
  });

  test('shows Dashboard for managers only', () => {
    renderAt('/check');
    expect(screen.queryByRole('link', { name: 'Dashboard' })).toBeNull();
  });
});
