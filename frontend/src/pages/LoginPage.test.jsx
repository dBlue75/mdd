import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';

const mockLogin = vi.fn();
let loginBehaviour = async () => ({ id: 'u1' });
vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({ login: (...args) => { mockLogin(...args); return loginBehaviour(...args); } }),
}));

import LoginPage from './LoginPage';

function renderLogin() {
  return render(
    <MemoryRouter initialEntries={['/login']}>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/check" element={<div>new check page</div>} />
        <Route path="/" element={<div>landing page</div>} />
      </Routes>
    </MemoryRouter>
  );
}

beforeEach(() => { mockLogin.mockReset(); loginBehaviour = async () => ({ id: 'u1' }); });
afterEach(() => vi.unstubAllEnvs());

describe('login page', () => {
  test('has one h1, "Log in", and the administrator note', () => {
    renderLogin();
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Log in');
    expect(screen.getByText('Use the account your administrator set up for you.')).toBeTruthy();
  });

  test('labels are connected to their inputs', () => {
    renderLogin();
    expect(screen.getByLabelText('Work email').getAttribute('type')).toBe('email');
    expect(screen.getByLabelText('Password').getAttribute('type')).toBe('password');
  });

  test('the logo links back to the landing page', () => {
    renderLogin();
    expect(screen.getByRole('link', { name: /home/i }).getAttribute('href')).toBe('/');
  });

  test('does not name the card networks', () => {
    renderLogin();
    const text = document.body.textContent.toLowerCase();
    expect(text).not.toContain('visa');
    expect(text).not.toContain('mastercard');
  });

  test('empty fields show an error and never call the API', () => {
    renderLogin();
    fireEvent.click(screen.getByRole('button', { name: 'Log in' }));
    expect(screen.getByRole('alert').textContent).toBe('Email and password are required');
    expect(mockLogin).not.toHaveBeenCalled();
  });

  test('a successful login trims the email and goes to /check', async () => {
    renderLogin();
    fireEvent.change(screen.getByLabelText('Work email'), { target: { value: '  analyst@test.local ' } });
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'secret-pass' } });
    fireEvent.click(screen.getByRole('button', { name: 'Log in' }));
    await waitFor(() => expect(screen.getByText('new check page')).toBeTruthy());
    expect(mockLogin).toHaveBeenCalledWith('analyst@test.local', 'secret-pass');
  });

  test("a failed login shows the server's message and stays on the page", async () => {
    // axios rejects with an Error that carries the server response
    const failure = Object.assign(new Error('Request failed'), { response: { data: { error: 'Invalid email or password' } } });
    loginBehaviour = async () => { throw failure; };
    renderLogin();
    fireEvent.change(screen.getByLabelText('Work email'), { target: { value: 'a@b.test' } });
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'wrong' } });
    fireEvent.click(screen.getByRole('button', { name: 'Log in' }));
    await waitFor(() => expect(screen.getByRole('alert').textContent).toBe('Invalid email or password'));
    expect(screen.queryByText('new check page')).toBeNull();
  });
});

describe('Request access on the login page', () => {
  test('is hidden, with its "No account?" text, when no URL is set', () => {
    vi.stubEnv('VITE_REQUEST_ACCESS_URL', '');
    renderLogin();
    expect(screen.queryByText('Request access')).toBeNull();
    expect(screen.queryByText(/No account\?/)).toBeNull();
  });

  test('shows when a URL is set, with the sentence around it', () => {
    vi.stubEnv('VITE_REQUEST_ACCESS_URL', 'mailto:access@example.test');
    renderLogin();
    expect(screen.getByText(/No account\?/)).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Request access' }).getAttribute('href')).toBe('mailto:access@example.test');
  });
});
