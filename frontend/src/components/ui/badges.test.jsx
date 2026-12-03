import React from 'react';
import { render, screen } from '@testing-library/react';
import StatusBadge from './StatusBadge';
import RiskChip from './RiskChip';
import CaseStatus from './CaseStatus';
import DecisionLabel from './DecisionLabel';
import { CHECK_STATUS, RISK_LEVEL } from '../../constants/theme';

describe('StatusBadge', () => {
  test.each(Object.entries(CHECK_STATUS))('renders the sentence-case label for %s', (key, def) => {
    const { container } = render(<StatusBadge status={key} />);
    expect(container.textContent).toBe(def.label);
    expect(container.textContent).not.toMatch(/[✓✕!]/);
  });

  test('an unknown status shows its raw value in neutral grey', () => {
    const { container } = render(<StatusBadge status="WEIRD" />);
    expect(container.textContent).toBe('WEIRD');
    expect(container.firstChild.style.color).toBe('rgb(74, 90, 120)');
  });

  test('an INFO check whose finding starts with "Not assessed" shows Not assessed', () => {
    const { container } = render(<StatusBadge check={{ status: 'INFO', finding: 'Not assessed: no data source' }} />);
    expect(container.textContent).toBe('Not assessed');
  });
});

describe('RiskChip', () => {
  test.each(Object.entries(RISK_LEVEL))('renders %s', (key, def) => {
    const { container } = render(<RiskChip risk={key} />);
    expect(container.textContent).toBe(def.label);
  });

  test('falls back for an unknown or missing value', () => {
    expect(render(<RiskChip risk="ODD" />).container.textContent).toBe('ODD');
    expect(render(<RiskChip risk={null} />).container.textContent).toBe('Not available');
  });
});

describe('CaseStatus and DecisionLabel', () => {
  test('case statuses use their words', () => {
    render(<><CaseStatus status="completed" /><CaseStatus status="failed" /></>);
    expect(screen.getByText('Completed')).toBeTruthy();
    expect(screen.getByText('Failed')).toBeTruthy();
  });

  test('decisions are spelled out and an empty one shows a dash', () => {
    const { container } = render(<><DecisionLabel value="APPROVE_WITH_CONDITIONS" /><DecisionLabel value="" /></>);
    expect(container.textContent).toContain('Approve with conditions');
    expect(container.textContent).toContain('—');
  });
});
