import React from 'react';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { CHECKS } from '../constants/checks';
import { FRAMEWORK_CHECKS } from '../constants/frameworkChecks';

const mockList = vi.fn();
vi.mock('../services/api', () => ({
  casesAPI: { list: (...a) => mockList(...a), get: vi.fn(), pdfUrl: vi.fn() },
  checksAPI: { submit: vi.fn() },
}));

import CasesPage from './CasesPage';
import NewCheckPage from './NewCheckPage';

const row = (id, recommendation) => ({
  id, merchant_name: `Merchant ${id}`, domain: `m${id}.test`, status: 'completed', overall_risk: 'LOW',
  recommendation, user_name: 'Asha', created_at: '2026-01-05T10:00:00Z',
});

describe('case history', () => {
  test('spells out Approve with conditions and never uses "w/"', async () => {
    mockList.mockResolvedValue({ data: { items: [row(1, 'APPROVE WITH CONDITIONS'), row(2, 'APPROVE_WITH_CONDITIONS')], total: 2 } });
    render(<MemoryRouter><CasesPage /></MemoryRouter>);
    await waitFor(() => expect(screen.getAllByText('Approve with conditions')).toHaveLength(2));
    expect(document.body.textContent).not.toContain('w/');
    expect(screen.getByText('2 cases')).toBeTruthy();
  });

  test('has the new column names and a status filter with All', async () => {
    mockList.mockResolvedValue({ data: { items: [], total: 0 } });
    render(<MemoryRouter><CasesPage /></MemoryRouter>);
    await waitFor(() => expect(screen.getByText('No cases found')).toBeTruthy());
    expect(screen.getByText('Merchant')).toBeTruthy();
    expect(screen.getByText('Risk')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'All' })).toBeTruthy();
  });
});

describe('framework tags', () => {
  test('every check has exactly one framework entry, matched by id', () => {
    expect(FRAMEWORK_CHECKS.map(c => c.id).sort()).toEqual(CHECKS.map(c => c.id).sort());
  });

  test.each([
    ['Public reviews', 'Not assessed yet'],
    ['Domain age', 'Not assessed yet'],
    ['E-commerce compliance', 'Automated'],
    ['Indian address verification', 'Automated'],
    ['URL redirection', 'Automated'],
    ['Web traffic', 'Not assessed yet'],
  ])('%s is tagged %s on New check', (label, tag) => {
    render(<MemoryRouter><NewCheckPage /></MemoryRouter>);
    const row = screen.getAllByRole('button').find(b => b.textContent.includes(label));
    expect(row.querySelector('[role="img"]').getAttribute('aria-label')).toBe(tag);
  });
});

describe('new check', () => {
  test('a pasted full address does not double the https:// prefix', () => {
    render(<MemoryRouter><NewCheckPage /></MemoryRouter>);
    const input = screen.getByLabelText('Merchant website');
    fireEvent.change(input, { target: { value: 'https://hypefly.co.in/' } });
    expect(input.value).toBe('hypefly.co.in/');
  });

  test('lists 16 framework checks: 10 Automated and 6 Not assessed yet', () => {
    render(<MemoryRouter><NewCheckPage /></MemoryRouter>);
    expect(screen.getAllByRole('img', { name: 'Automated' })).toHaveLength(10);
    expect(screen.getAllByRole('img', { name: 'Not assessed yet' })).toHaveLength(6);
    expect(screen.getByText('10 of 16 automated')).toBeTruthy();
    expect(document.body.textContent).not.toMatch(/runs all 16/i);
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('New check');
  });
});
