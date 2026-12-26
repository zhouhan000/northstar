import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, it, vi } from 'vitest';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import App from '@/App';
import { createDemo } from '@/data/seed/demo';
import { createEmpty } from '@/data/seed/empty';
import { createLocalStorageAdapter, currentEnvelope } from '@/data/storage';
import { storageKeys } from '@/data/storage/keys';
import { STORAGE_BUDGET } from '@/data/storage/usage';
import { AppShell } from '@/ui/layout/AppShell';
import { WorkspaceProvider } from '@/ui/workspace';
import { createStore, type Store } from '@/store';
import { createAppRouter, RouteFallback } from '@/routes';

const date = new Date('2026-12-02T04:00:00Z');
const stores: Store[] = [];
const routers: ReturnType<typeof createAppRouter>[] = [];
function renderApp(store: Store) {
  const router = createAppRouter();
  routers.push(router);
  return render(<App store={store} router={router} />);
}

function fixture({
  path = '/settings',
  corrupt = false,
  unavailable = false,
  nearLimit = false,
}: {
  path?: string;
  corrupt?: boolean;
  unavailable?: boolean;
  nearLimit?: boolean;
} = {}) {
  window.location.hash = `#${path}`;
  const values = new Map<string, string>();
  const failures = new Set<string>();
  const adapter = createLocalStorageAdapter(() => {
    if (unavailable) throw new DOMException('denied', 'SecurityError');
    return {
      getItem: (key) => values.get(key) ?? null,
      setItem: (key, value) => {
        if (failures.has(key))
          throw new DOMException('full', 'QuotaExceededError');
        values.set(key, value);
      },
      removeItem: (key) => {
        values.delete(key);
      },
    };
  });
  if (nearLimit)
    values.set(
      storageKeys.corrupt,
      'x'.repeat(Math.round(STORAGE_BUDGET * 0.42)),
    );
  if (corrupt) {
    values.set(storageKeys.main, '{broken');
    values.set(
      storageKeys.backup,
      JSON.stringify({
        reason: 'import',
        at: date.toISOString(),
        envelope: currentEnvelope(
          createDemo(() => date),
          date.toISOString(),
        ),
      }),
    );
  }
  const store = createStore({ adapter, clock: () => date, lifecycle: null });
  stores.push(store);
  return { store, values, failures };
}

const main = () => within(screen.getByRole('main'));
async function settings() {
  await main().findByRole('heading', { name: '设置与数据', level: 1 });
}

function upload(text: string, name = 'northstar-backup.json') {
  fireEvent.change(screen.getByLabelText('选择 JSON 文件'), {
    target: { files: [new File([text], name, { type: 'application/json' })] },
  });
}

function mockDownload() {
  const object = vi
    .fn<(blob: Blob) => string>()
    .mockReturnValue('blob:northstar-test');
  vi.stubGlobal(
    'URL',
    Object.assign(class extends URL {}, {
      createObjectURL: object,
      revokeObjectURL: vi.fn(),
    }),
  );
  const files: string[] = [];
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
    this: HTMLAnchorElement,
  ) {
    files.push(this.download);
  });
  return { files, object };
}

afterEach(() => {
  routers.splice(0).forEach((router) => router.dispose());
  stores.splice(0).forEach((store) => store.dispose());
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it('AT-BOOT-02/03: reloads saved data and returns from 404 to Overview', async () => {
  const { store, values } = fixture({ path: '/nope' });
  renderApp(store);
  await main().findByRole('heading', { name: '页面不存在', level: 1 });
  const saved = values.get(storageKeys.main);
  expect(JSON.parse(saved!).data.projects).toHaveLength(3);
  await userEvent.click(main().getByRole('link', { name: '返回 Overview' }));
  expect(
    await main().findByRole('heading', { name: 'Overview', level: 1 }),
  ).toBeVisible();
  expect(document.title).toBe('Overview - NORTHSTAR');
  expect(values.get(storageKeys.main)).toBe(saved);
});

it('AT-NAV and shortcuts: active route, skip link, Q, ? and no interference with text input', async () => {
  const { store } = fixture();
  renderApp(store);
  await settings();
  expect(
    screen
      .getAllByRole('link', { name: '设置与数据' })
      .some((link) => link.getAttribute('aria-current') === 'page'),
  ).toBe(true);
  await userEvent.click(screen.getByRole('link', { name: '跳到主要内容' }));
  expect(screen.getByRole('main')).toHaveFocus();
  fireEvent.keyDown(screen.getByRole('main'), { key: 'q' });
  const quick = screen.getByRole('dialog', { name: '添加任务' });
  expect(
    within(quick).getByRole('textbox', { name: '任务标题' }),
  ).toBeVisible();
  fireEvent(quick, new Event('cancel', { cancelable: true }));
  fireEvent.keyDown(screen.getByRole('main'), { key: '?' });
  const keyboard = screen.getByRole('dialog', { name: '键盘快捷键' });
  fireEvent(keyboard, new Event('cancel', { cancelable: true }));
  const field = main().getByRole('textbox', { name: '时区' });
  fireEvent.keyDown(field, { key: 'q' });
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
});

it('AT-SET-01/02 preference portion: validates, stores, and reads back real preferences', async () => {
  const { store, values } = fixture();
  renderApp(store);
  await settings();
  const user = userEvent.setup();
  const lead = main().getByRole('spinbutton', { name: '考试期阈值（天）' });
  await user.clear(lead);
  await user.type(lead, '0');
  await user.click(main().getByRole('button', { name: '保存偏好' }));
  expect(await main().findByRole('alert')).toHaveTextContent('偏好有误');
  expect(lead).toHaveAttribute('aria-invalid', 'true');
  expect(store.getState().data.settings.examLeadDays).toBe(14);
  await user.clear(lead);
  await user.type(lead, '5');
  await user.click(main().getByRole('radio', { name: '关' }));
  await user.selectOptions(
    main().getByRole('combobox', { name: '周起始日' }),
    '0',
  );
  const min = main().getByRole('spinbutton', { name: '月收入下限（元）' });
  const max = main().getByRole('spinbutton', { name: '月收入上限（元）' });
  await user.clear(min);
  await user.type(min, '500');
  await user.clear(max);
  await user.type(max, '2000');
  await user.click(main().getByRole('button', { name: '保存偏好' }));
  expect(
    await screen.findByText('已保存偏好。', { selector: '.toast span' }),
  ).toBeVisible();
  expect(JSON.parse(values.get(storageKeys.main)!).data.settings).toMatchObject(
    {
      examLeadDays: 5,
      examMode: 'off',
      weekStartsOn: 0,
      sideMonthlyIncome: { min: 500, max: 2000 },
    },
  );
});

it('AT-DATA-01: starts a Blob download and explains exports beyond the import cap', async () => {
  const { store } = fixture();
  const downloads = mockDownload();
  renderApp(store);
  await settings();
  await userEvent.click(main().getByRole('button', { name: '导出数据' }));
  expect(downloads.files[0]).toMatch(/^northstar-export-\d{8}-\d{4}\.json$/);
  expect(downloads.object.mock.calls[0]?.[0].type).toBe('application/json');
  vi.spyOn(store, 'exportSnapshot').mockReturnValue({
    filename: 'large.json',
    mediaType: 'application/json',
    text: 'a'.repeat(5 * 1024 * 1024 + 1),
  });
  await userEvent.click(main().getByRole('button', { name: '导出数据' }));
  expect(
    await screen.findByText(/超过 5 MiB，当前无法直接重新导入/, {
      selector: '.toast span',
    }),
  ).toBeVisible();
  expect(downloads.files[1]).toBe('large.json');
});

it.each([
  '{broken',
  JSON.stringify({ app: 'northstar', data: {} }),
  JSON.stringify({
    ...currentEnvelope(
      createDemo(() => date),
      date.toISOString(),
    ),
    data: {
      ...createDemo(() => date),
      tasks: [{ ...createDemo(() => date).tasks[0], dueDate: '12/05' }],
    },
  }),
])(
  'AT-DATA-03 rejects invalid upload while preserving storage',
  async (file) => {
    const { store, values } = fixture();
    renderApp(store);
    await settings();
    const previous = values.get(storageKeys.main);
    upload(file);
    const alert = await main().findByRole('alert');
    expect(alert).toHaveTextContent('导入失败');
    expect(alert).toHaveTextContent('现有数据没有改动');
    expect(values.get(storageKeys.main)).toBe(previous);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  },
);

it('AT-DATA-02: previews counts and repair paths, cancels, then replaces with a backup', async () => {
  const { store, values } = fixture();
  renderApp(store);
  await settings();
  const demo = createDemo(() => date);
  demo.tasks[0]!.projectId = 'not-present';
  const file = JSON.stringify(currentEnvelope(demo, date.toISOString()));
  const previous = values.get(storageKeys.main);
  upload(file);
  let dialog = await screen.findByRole('dialog', { name: '导入预览' });
  expect(
    within(dialog).getByRole('table', { name: '待导入记录' }),
  ).toBeVisible();
  expect(within(dialog).getByText('将修复 1 处可选关联')).toBeVisible();
  await userEvent.click(within(dialog).getByRole('button', { name: '取消' }));
  expect(values.get(storageKeys.main)).toBe(previous);
  expect(values.has(storageKeys.backup)).toBe(false);
  expect(main().getByRole('button', { name: '导入文件' })).toHaveFocus();

  upload(file);
  dialog = await screen.findByRole('dialog', { name: '导入预览' });
  await userEvent.click(
    within(dialog).getByRole('button', { name: '确认替换' }),
  );
  expect(
    await screen.findByText('已导入数据。', { selector: '.toast span' }),
  ).toBeVisible();
  expect(JSON.parse(values.get(storageKeys.backup)!).envelope.data).toEqual(
    JSON.parse(previous!).data,
  );
  expect(store.getState().data.tasks[0]?.projectId).toBeNull();
  expect(store.getState().data.tasks).toHaveLength(12);
});

it('AT-DATA-04: requires RESET, supports cancellation and runs all three real resets', async () => {
  const { store, values } = fixture();
  renderApp(store);
  await settings();
  const user = userEvent.setup();
  const before = values.get(storageKeys.main);
  await user.click(main().getByRole('button', { name: '清空全部数据' }));
  const opening = screen.getByRole('dialog', { name: '清空全部数据' });
  expect(
    within(opening).getByRole('textbox', { name: /输入 RESET/ }),
  ).toHaveFocus();
  await user.click(within(opening).getByRole('button', { name: '确认重置' }));
  expect(await within(opening).findByRole('alert')).toHaveTextContent(
    '请输入大写 RESET',
  );
  await user.click(within(opening).getByRole('button', { name: '取消' }));
  expect(values.get(storageKeys.main)).toBe(before);

  for (const [title, tasks, projects] of [
    ['载入演示数据', 12, 1],
    ['清空全部数据', 0, 0],
    ['恢复初始配置', 0, 3],
  ] as const) {
    await user.click(main().getByRole('button', { name: title }));
    const dialog = screen.getByRole('dialog', { name: title });
    await user.type(
      within(dialog).getByRole('textbox', { name: /输入 RESET/ }),
      'RESET',
    );
    await user.click(within(dialog).getByRole('button', { name: '确认重置' }));
    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
    );
    expect(store.getState().data.tasks).toHaveLength(tasks);
    expect(store.getState().data.projects).toHaveLength(projects);
    if (title === '载入演示数据') {
      expect(values.get(storageKeys.main)).toBe(before);
      await user.click(screen.getByRole('button', { name: '退出演示' }));
      continue;
    }
    expect(values.has(storageKeys.backup)).toBe(true);
  }
});

it('AT-DATA-05: capacity shows an export and a cancellable additional confirmation', async () => {
  const { store, values } = fixture({ nearLimit: true });
  renderApp(store);
  await settings();
  expect(await main().findByText('接近存储上限')).toBeVisible();
  const previous = values.get(storageKeys.main);
  upload(JSON.stringify(currentEnvelope(createEmpty(), date.toISOString())));
  const dialog = await screen.findByRole('dialog', { name: '导入预览' });
  await userEvent.click(
    within(dialog).getByRole('button', { name: '确认替换' }),
  );
  expect(
    await within(dialog).findByRole('button', { name: '下载当前数据' }),
  ).toBeVisible();
  await userEvent.click(within(dialog).getByRole('button', { name: '取消' }));
  expect(values.get(storageKeys.main)).toBe(previous);
  expect(values.has(storageKeys.backup)).toBe(false);
});

it('R-02: failed backup blocks import and shows the failure in the dialog', async () => {
  const { store, values, failures } = fixture();
  renderApp(store);
  await settings();
  const previous = values.get(storageKeys.main);
  failures.add(storageKeys.backup);
  upload(JSON.stringify(currentEnvelope(createEmpty(), date.toISOString())));
  const dialog = await screen.findByRole('dialog', { name: '导入预览' });
  await userEvent.click(
    within(dialog).getByRole('button', { name: '确认替换' }),
  );
  expect(await within(dialog).findByRole('alert')).toHaveTextContent(
    '无法写入备份',
  );
  expect(values.get(storageKeys.main)).toBe(previous);
  expect(screen.queryByText('已导入数据。')).not.toBeInTheDocument();
});

it('AT-ERR-01: failed save retains preferences in memory and does not announce success', async () => {
  const { store, values, failures } = fixture();
  renderApp(store);
  await settings();
  const previous = values.get(storageKeys.main);
  failures.add(storageKeys.main);
  const lead = main().getByRole('spinbutton', { name: '考试期阈值（天）' });
  const user = userEvent.setup();
  await user.clear(lead);
  await user.type(lead, '5');
  await user.click(main().getByRole('button', { name: '保存偏好' }));
  expect(await main().findByRole('alert')).toHaveTextContent('保存失败');
  expect(
    main().getByRole('spinbutton', { name: '考试期阈值（天）' }),
  ).toHaveValue(5);
  expect(values.get(storageKeys.main)).toBe(previous);
  expect(screen.queryByText('已保存偏好。')).not.toBeInTheDocument();
});

it('AT-ERR-05: memory mode remains usable and never reports durable save', async () => {
  const { store } = fixture({ unavailable: true });
  renderApp(store);
  await settings();
  expect(main().getByText(/改动不会保存/)).toBeVisible();
  await userEvent.click(main().getByRole('button', { name: '保存偏好' }));
  expect(
    await screen.findByText(/本次改动仅保留在内存中/, {
      selector: '.toast span',
    }),
  ).toBeVisible();
  expect(screen.queryByText(/^已保存/)).not.toBeInTheDocument();
});

it('AT-ERR-02: routes corrupt boot to recovery, downloads raw input and restores from backup', async () => {
  const { store, values } = fixture({ corrupt: true });
  const downloads = mockDownload();
  renderApp(store);
  expect(
    await screen.findByRole('heading', { name: '恢复本地数据', level: 1 }),
  ).toBeVisible();
  expect(window.location.hash).toBe('#/recover');
  expect(values.get(storageKeys.corrupt)).toBe('{broken');
  await userEvent.click(main().getByRole('button', { name: '下载损坏原文' }));
  expect(downloads.files).toEqual(['northstar-corrupt.json']);
  expect(main().getByRole('button', { name: '导入文件' })).toBeEnabled();
  await userEvent.click(main().getByRole('button', { name: '从备份恢复' }));
  await userEvent.click(
    within(screen.getByRole('dialog', { name: '从上次备份恢复' })).getByRole(
      'button',
      { name: '确认恢复' },
    ),
  );
  await settings();
  expect(store.getState().data.tasks).toHaveLength(12);
  expect(values.get(storageKeys.corrupt)).toBe('{broken');
});

it('AT-ERR-03: a child route failure leaves navigation and export recovery available', async () => {
  const { store } = fixture();
  await store.start();
  const downloads = mockDownload();
  function Broken(): never {
    throw new Error('intentional test error');
  }
  const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
  const router = createMemoryRouter(
    [
      {
        element: <AppShell />,
        children: [
          {
            path: '/broken',
            element: <Broken />,
            errorElement: <RouteFallback />,
          },
          { path: '/', element: <h1>Overview</h1> },
        ],
      },
    ],
    { initialEntries: ['/broken'] },
  );
  render(
    <WorkspaceProvider store={store}>
      <RouterProvider router={router} />
    </WorkspaceProvider>,
  );
  expect(
    await main().findByRole('heading', { name: '页面载入失败' }),
  ).toBeVisible();
  expect(
    screen.getAllByRole('navigation', { name: '主导航' }).length,
  ).toBeGreaterThan(0);
  expect(
    consoleError.mock.calls
      .flat()
      .some((part) => String(part).includes('intentional test error')),
  ).toBe(true);
  await userEvent.click(main().getByRole('button', { name: '导出数据' }));
  expect(downloads.files).toHaveLength(1);
  await userEvent.click(main().getByRole('link', { name: '返回 Overview' }));
  expect(
    await main().findByRole('heading', { name: 'Overview' }),
  ).toBeVisible();
  router.dispose();
});
