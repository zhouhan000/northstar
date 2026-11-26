import {
  fireEvent,
  render,
  screen,
  within,
  waitFor,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, test } from 'vitest';
import App from '@/App';
import { createAppRouter } from '@/routes';
import { createMemoryAdapter, currentEnvelope } from '@/data/storage';
import { createStore, removeEntity, completeTask, saveTask } from '@/store';
import { fixedWeek } from '@/test/fixtures';

async function renderTasks(path = '/tasks') {
  window.location.hash = `#${path}`;
  const adapter = createMemoryAdapter();
  await adapter.save(currentEnvelope(fixedWeek(), '2026-12-02T04:00:00Z'));
  const store = createStore({
    adapter,
    lifecycle: null,
    clock: () => new Date('2026-12-02T04:00:00Z'),
  });
  const router = createAppRouter();
  const result = render(<App store={store} router={router} />);
  const dispose = () => {
    result.unmount();
    router.dispose();
    store.dispose();
  };
  return { store, adapter, dispose };
}

test('quick add on another route validates title, Ctrl Enter saves, and View opens its record', async () => {
  const { store, dispose } = await renderTasks('/settings');
  try {
    await screen.findByRole('heading', { name: '设置与数据', level: 1 });
    fireEvent.keyDown(document.body, { key: 'q' });
    const dialog = await screen.findByRole('dialog', { name: '添加任务' });
    const title = within(dialog).getByRole('textbox', { name: '任务标题' });
    expect(title).toHaveFocus();
    await userEvent.click(
      within(dialog).getByRole('button', { name: '添加任务' }),
    );
    expect(within(dialog).getByText(/请输入标题/)).toBeVisible();
    expect(title).toHaveFocus();
    await userEvent.type(title, '记录行动');
    fireEvent.keyDown(title, { key: 'Enter', ctrlKey: true });
    expect(await screen.findByRole('link', { name: '查看' })).toBeVisible();
    expect(window.location.hash).toBe('#/settings');
    expect(store.getState().data.tasks.at(-1)?.title).toBe('记录行动');
    await userEvent.click(screen.getByRole('link', { name: '查看' }));
    expect(
      await screen.findByRole('heading', { name: '记录行动' }),
    ).toBeVisible();
  } finally {
    dispose();
  }
});

test('task ledger filters, edits an existing skill and preserves refresh data', async () => {
  const { store, adapter, dispose } = await renderTasks();
  try {
    await screen.findByRole('heading', { name: '全部任务', level: 1 });
    await userEvent.selectOptions(screen.getByLabelText('状态'), 'done');
    expect(
      screen
        .getAllByRole('heading', { level: 3 })
        .map((node) => node.textContent),
    ).toEqual(['完成笔记', '完成复盘']);
    await userEvent.selectOptions(screen.getByLabelText('状态'), '');
    await userEvent.selectOptions(screen.getByLabelText('领域'), 'academic');
    expect(
      screen
        .getAllByRole('heading', { level: 3 })
        .map((node) => node.textContent),
    ).toEqual(['交实验报告', '复习第 3 章']);
    await userEvent.selectOptions(screen.getByLabelText('领域'), 'income');
    expect(screen.getByText('没有符合筛选条件的任务。')).toBeVisible();
    await userEvent.click(screen.getByRole('button', { name: '清除筛选' }));
    const row = screen.getByRole('heading', { name: '写路由' }).closest('li')!;
    await userEvent.click(within(row).getByRole('button', { name: '编辑' }));
    const dialog = screen.getByRole('dialog', { name: '编辑任务' });
    const title = within(dialog).getByRole('textbox', { name: '任务标题' });
    fireEvent.change(title, { target: { value: '核对路由' } });
    await userEvent.selectOptions(within(dialog).getByLabelText('优先级'), '1');
    fireEvent.change(within(dialog).getByLabelText('截止日期'), {
      target: { value: '2026-12-08' },
    });
    await userEvent.click(
      within(dialog).getByRole('checkbox', { name: 'FastAPI' }),
    );
    await userEvent.click(
      within(dialog).getByRole('button', { name: '保存修改' }),
    );
    await store.flush();
    const loaded = await adapter.load();
    expect(
      loaded.kind === 'ok' &&
        loaded.envelope.data.tasks.find(({ id }) => id === 'T3'),
    ).toMatchObject({
      title: '核对路由',
      priority: 1,
      dueDate: '2026-12-08',
      skillIds: ['S1'],
    });
    expect(store.dispatch(removeEntity('projects', 'P1')).kind).toBe('ok');
    await waitFor(() =>
      expect(screen.getAllByText(/未关联项目/).length).toBeGreaterThan(0),
    );
  } finally {
    dispose();
  }
});

test('complete, record time, reopen, delete and undo work on real records', async () => {
  const { store, dispose } = await renderTasks();
  try {
    await screen.findByRole('heading', { name: '全部任务', level: 1 });
    await userEvent.click(
      screen.getByRole('checkbox', { name: '完成：整理资料' }),
    );
    const dialog = screen.getByRole('dialog', { name: '记录用时' });
    expect(
      store.getState().data.tasks.find(({ id }) => id === 'T6')?.completedAt,
    ).toBeTruthy();
    expect(within(dialog).getByLabelText('关联任务')).toHaveValue('T6');
    fireEvent.change(within(dialog).getByLabelText('分钟'), {
      target: { value: '1441' },
    });
    await userEvent.click(
      within(dialog).getByRole('button', { name: '保存用时' }),
    );
    expect(within(dialog).getByRole('alert')).toHaveTextContent('1–1440');
    fireEvent.change(within(dialog).getByLabelText('分钟'), {
      target: { value: '60' },
    });
    await userEvent.click(
      within(dialog).getByRole('button', { name: '保存用时' }),
    );
    expect(store.getState().data.timeLogs.at(-1)).toMatchObject({
      taskId: 'T6',
      minutes: 60,
    });
    await userEvent.click(
      screen.getByRole('checkbox', { name: '取消完成：整理资料' }),
    );
    expect(
      store.getState().data.tasks.find(({ id }) => id === 'T6'),
    ).toMatchObject({ status: 'todo', completedAt: undefined });
    const row = screen.getByRole('heading', { name: '写路由' }).closest('li')!;
    await userEvent.click(within(row).getByRole('button', { name: '删除' }));
    expect(
      screen.queryByRole('heading', { name: '写路由' }),
    ).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: '撤销' }));
    expect(screen.getByRole('heading', { name: '写路由' })).toBeVisible();
    expect(
      store.getState().data.tasks.find(({ id }) => id === 'T3')?.projectId,
    ).toBe('P1');
  } finally {
    dispose();
  }
});

test('task commands preserve original completion time across edits and clear on reopen', async () => {
  const { store, dispose } = await renderTasks();
  try {
    await screen.findByRole('heading', { name: '全部任务', level: 1 });
    const task = store.getState().data.tasks.find(({ id }) => id === 'T5')!;
    expect(
      store.dispatch(saveTask({ ...task, title: '扩展笔记' }, task.id)).kind,
    ).toBe('ok');
    expect(
      store.getState().data.tasks.find(({ id }) => id === 'T5')?.completedAt,
    ).toBe(task.completedAt);
    expect(store.dispatch(completeTask(task.id, false)).kind).toBe('ok');
    expect(
      store.getState().data.tasks.find(({ id }) => id === 'T5')?.completedAt,
    ).toBeUndefined();
  } finally {
    dispose();
  }
});
