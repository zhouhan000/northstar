import { render, screen, within } from '@testing-library/react';
import { expect, test } from 'vitest';
import App from '@/App';

test('renders NORTHSTAR in the main landmark', () => {
  render(<App />);

  expect(
    within(screen.getByRole('main')).getByRole('heading', {
      name: 'NORTHSTAR',
      level: 1,
    }),
  ).toBeVisible();
});
