import React from 'react';
import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import LandingPage from './LandingPage';
import { FRAMEWORK_CHECKS, FRAMEWORK_GROUPS } from '../constants/frameworkChecks';

function renderLanding() {
  return render(<MemoryRouter><LandingPage /></MemoryRouter>);
}

afterEach(() => vi.unstubAllEnvs());

describe('landing page content', () => {
  test('has exactly one h1, with the tagline', () => {
    renderLanding();
    const h1s = screen.getAllByRole('heading', { level: 1 });
    expect(h1s).toHaveLength(1);
    expect(h1s[0].textContent).toBe('From a domain name to an onboarding decision.');
  });

  test('every Log in button is a real link to /login', () => {
    renderLanding();
    const links = screen.getAllByRole('link', { name: 'Log in' });
    expect(links.length).toBeGreaterThanOrEqual(3); // nav, hero, closing call to action
    for (const a of links) expect(a.getAttribute('href')).toBe('/login');
  });

  test('the nav anchors point at sections that exist', () => {
    const { container } = renderLanding();
    for (const id of ['how', 'framework', 'trust']) {
      expect(container.querySelector(`a[href="#${id}"]`)).not.toBeNull();
      expect(container.querySelector(`#${id}`)).not.toBeNull();
    }
  });

  test('says accounts are set up by an administrator, and offers no sign-up', () => {
    renderLanding();
    expect(screen.getByText('Accounts are set up by your administrator.')).toBeTruthy();
  });

  test('decorative SVGs are hidden from assistive technology', () => {
    const { container } = renderLanding();
    const svgs = [...container.querySelectorAll('svg')];
    expect(svgs.length).toBeGreaterThan(5);
    for (const svg of svgs) expect(svg.getAttribute('aria-hidden')).toBe('true');
  });

  test('the footer year is computed, not hardcoded', () => {
    renderLanding();
    expect(screen.getByText(`© ${new Date().getFullYear()}`)).toBeTruthy();
  });
});

describe('button colours (regression: the base link rule once made the white button text white)', () => {
  test('the white hero Log in button has dark text, not white on white', () => {
    const { container } = renderLanding();
    const btn = container.querySelector('a.lp-btn-white');
    expect(getComputedStyle(btn).color).not.toBe('rgb(255, 255, 255)');
    expect(getComputedStyle(btn).color).toBe('rgb(10, 31, 68)');
  });

  test('the blue nav Log in button has white text', () => {
    const { container } = renderLanding();
    expect(getComputedStyle(container.querySelector('a.lp-btn-blue')).color).toBe('rgb(255, 255, 255)');
  });
});

describe('the 16-point framework section', () => {
  test('lists 16 items: 10 tagged Automated and 6 Coming soon', () => {
    renderLanding();
    const section = document.getElementById('framework');
    expect(within(section).getAllByText('Automated')).toHaveLength(10);
    expect(within(section).getAllByText('Coming soon')).toHaveLength(6);
    expect(FRAMEWORK_CHECKS).toHaveLength(16);
  });

  test('the groups are 8, 5 and 3 items', () => {
    expect(FRAMEWORK_GROUPS.map(g => g.items.length)).toEqual([8, 5, 3]);
  });

  test('the GST item says disclosure, so it does not imply a registry lookup', () => {
    renderLanding();
    expect(screen.getByText('Indian address and GST disclosure')).toBeTruthy();
  });
});

describe('claims the page must not make', () => {
  test('no banned phrases anywhere in the page text', () => {
    renderLanding();
    const text = document.body.textContent.toLowerCase();
    for (const banned of ['16 automated checks', 'instant', 'real-time', 'visa', 'mastercard', 'sign up', 'free trial', 'get started']) {
      expect(text).not.toContain(banned);
    }
  });

  test('says "16-point framework" and "about 30 seconds"', () => {
    renderLanding();
    const text = document.body.textContent;
    expect(text).toContain('16-point framework');
    expect(text).toContain('about 30 seconds');
  });

  test('says the rules tighten the AI verdict, not the other way round', () => {
    renderLanding();
    expect(document.body.textContent).toContain("Rules can only tighten the AI's verdict, never loosen it.");
    expect(document.body.textContent).not.toContain('The AI can make a verdict stricter');
  });

  test('the sample report uses the placeholder domain and says it is illustrative', () => {
    renderLanding();
    expect(screen.getAllByText('example-store.in').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Illustrative values').length).toBeGreaterThan(0);
  });
});

describe('Request access', () => {
  test('is not rendered when VITE_REQUEST_ACCESS_URL is empty', () => {
    vi.stubEnv('VITE_REQUEST_ACCESS_URL', '');
    renderLanding();
    expect(screen.queryAllByText('Request access')).toHaveLength(0);
  });

  test('renders in the nav, hero and closing section when set', () => {
    vi.stubEnv('VITE_REQUEST_ACCESS_URL', 'mailto:access@example.test');
    renderLanding();
    const links = screen.getAllByRole('link', { name: 'Request access' });
    expect(links).toHaveLength(3);
    for (const a of links) expect(a.getAttribute('href')).toBe('mailto:access@example.test');
  });

  test('an http(s) form URL opens in a new tab safely', () => {
    vi.stubEnv('VITE_REQUEST_ACCESS_URL', 'https://forms.example.test/mdd');
    renderLanding();
    for (const a of screen.getAllByRole('link', { name: 'Request access' })) {
      expect(a.getAttribute('target')).toBe('_blank');
      expect(a.getAttribute('rel')).toBe('noopener noreferrer');
    }
  });

  test('a mailto link stays in the same tab', () => {
    vi.stubEnv('VITE_REQUEST_ACCESS_URL', 'mailto:access@example.test');
    renderLanding();
    expect(screen.getAllByRole('link', { name: 'Request access' })[0].getAttribute('target')).toBeNull();
  });

  test('an unsafe scheme is never rendered as a link', () => {
    vi.stubEnv('VITE_REQUEST_ACCESS_URL', 'javascript:alert(1)');
    renderLanding();
    expect(screen.queryAllByText('Request access')).toHaveLength(0);
  });
});
