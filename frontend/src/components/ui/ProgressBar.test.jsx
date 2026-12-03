import React from 'react';
import { render, screen } from '@testing-library/react';
import ProgressBar, { stageLabel } from './ProgressBar';

test('shows the percentage and an accessible progress bar', () => {
  render(<ProgressBar value={52} status="processing" />);
  const bar = screen.getByRole('progressbar');
  expect(bar.getAttribute('aria-valuenow')).toBe('52');
  expect(screen.getByText('52%')).toBeTruthy();
  expect(screen.getByText('Running the independent assessors')).toBeTruthy();
});

test('clamps nonsense values to 0 to 100', () => {
  const { rerender } = render(<ProgressBar value={140} />);
  expect(screen.getByText('100%')).toBeTruthy();
  rerender(<ProgressBar value={undefined} />);
  expect(screen.getByText('0%')).toBeTruthy();
});

test('labels the stages', () => {
  expect(stageLabel(0, 'pending')).toBe('Queued for analysis');
  expect(stageLabel(5, 'processing')).toBe('Starting');
  expect(stageLabel(20, 'processing')).toBe("Reading the merchant's website");
  expect(stageLabel(60, 'processing')).toBe('Running the independent assessors');
  expect(stageLabel(95, 'processing')).toBe('Finishing the report');
});
