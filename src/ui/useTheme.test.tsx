import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, it } from 'vitest';
import App from '@/App';
import {
  readThemePreference,
  THEME_META_COLOR,
  writeThemePreference,
} from '@/data/storage';
import { createAppRouter } from '@/routes';
import { createStore } from '@/store';

afterEach(() => {
  writeThemePreference('light');
  delete document.documentElement.dataset.theme;
  document.head.querySelector('meta[name="theme-color"]')?.remove();
});

it('toggles between light and dark theme and persists preference', async () => {
  const meta = document.createElement('meta');
  meta.name = 'theme-color';
  meta.content = THEME_META_COLOR.light;
  document.head.appendChild(meta);

  window.location.hash = '#/';
  const store = createStore({ lifecycle: null });
  const router = createAppRouter();
  const user = userEvent.setup();

  render(<App store={store} router={router} />);
  await screen.findByRole('heading', { name: 'Overview', level: 1 });

  expect(document.documentElement.dataset.theme).toBe('light');
  expect(meta.getAttribute('content')).toBe(THEME_META_COLOR.light);

  const [toggle] = screen.getAllByRole('button', { name: '切换到深色模式' });
  expect(toggle).toHaveAttribute('aria-pressed', 'false');

  await user.click(toggle!);
  expect(document.documentElement.dataset.theme).toBe('dark');
  expect(readThemePreference()).toBe('dark');
  expect(meta.getAttribute('content')).toBe(THEME_META_COLOR.dark);

  const [lightToggle] = screen.getAllByRole('button', {
    name: '切换到浅色模式',
  });
  expect(lightToggle).toHaveAttribute('aria-pressed', 'true');

  await user.click(lightToggle!);
  expect(document.documentElement.dataset.theme).toBe('light');
  expect(readThemePreference()).toBe('light');

  router.dispose();
  store.dispose();
});
