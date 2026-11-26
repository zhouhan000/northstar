import { render, screen, within } from '@testing-library/react';
import { expect, test } from 'vitest';
import App from '@/App';
import { createAppRouter } from '@/routes';
import { createStore } from '@/store';
import { createMemoryAdapter } from '@/data/storage';

test('renders the NORTHSTAR shell and the Overview placeholder', async () => {
  window.location.hash = '#/';
  const store = createStore({
    adapter: createMemoryAdapter(),
    lifecycle: null,
  });
  const router = createAppRouter();
  const app = render(<App store={store} router={router} />);
  expect(
    await within(screen.getByRole('main')).findByRole('heading', {
      name: 'Overview',
      level: 1,
    }),
  ).toBeVisible();
  expect(screen.getAllByText('NORTHSTAR').length).toBeGreaterThan(0);
  app.unmount();
  router.dispose();
  store.dispose();
});
