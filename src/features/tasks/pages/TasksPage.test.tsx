import {
  act,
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
import {
  createStore,
  removeEntity,
  completeTask,
  saveTask,
  updateEntity,
} from '@/store';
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
    act(() => {
      expect(store.dispatch(removeEntity('projects', 'P1')).kind).toBe('ok');
    });
    await waitFor(() =>
      expect(screen.getAllByText(/未关联项目/).length).toBeGreaterThan(0),
    );
    const detached = screen
      .getByRole('heading', { name: '核对路由' })
      .closest('li')!;
    await userEvent.click(
      within(detached).getByRole('button', { name: '编辑' }),
    );
    const edited = screen.getByRole('dialog', { name: '编辑任务' });
    fireEvent.change(
      within(edited).getByRole('textbox', { name: '任务标题' }),
      {
        target: { value: '项目解除后仍可编辑' },
      },
    );
    await userEvent.click(
      within(edited).getByRole('button', { name: '保存修改' }),
    );
    expect(
      store.getState().data.tasks.find(({ id }) => id === 'T3')?.projectId,
    ).toBeNull();
    act(() => {
      expect(store.undo().kind).toBe('ok');
    });
    expect(
      store.getState().data.tasks.find(({ id }) => id === 'T3'),
    ).toMatchObject({
      title: '项目解除后仍可编辑',
      projectId: 'P1',
    });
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
    act(() => {
      expect(
        store.dispatch(saveTask({ ...task, title: '扩展笔记' }, task.id)).kind,
      ).toBe('ok');
    });
    expect(
      store.getState().data.tasks.find(({ id }) => id === 'T5')?.completedAt,
    ).toBe(task.completedAt);
    act(() => {
      expect(store.dispatch(completeTask(task.id, false)).kind).toBe('ok');
    });
    expect(
      store.getState().data.tasks.find(({ id }) => id === 'T5')?.completedAt,
    ).toBeUndefined();
    act(() => {
      expect(
        store.dispatch(
          updateEntity('tasks', task.id, {
            completedAt: '2026-11-21T05:00:00Z',
          }),
        ).kind,
      ).toBe('ok');
      expect(store.dispatch(completeTask(task.id)).kind).toBe('ok');
    });
    expect(
      store.getState().data.tasks.find(({ id }) => id === task.id)?.completedAt,
    ).toBe('2026-12-02T04:00:00.000Z');
  } finally {
    dispose();
  }
});

test('a source route shows the new task through a conflicting prior filter and retains undo through another save', async () => {
  const { dispose } = await renderTasks();
  try {
    await screen.findByRole('heading', { name: '全部任务', level: 1 });
    await userEvent.selectOptions(screen.getByLabelText('状态'), 'done');
    const row = screen
      .getByRole('heading', { name: '完成笔记' })
      .closest('li')!;
    await userEvent.click(within(row).getByRole('button', { name: '删除' }));
    fireEvent.keyDown(document.body, { key: 'q' });
    const dialog = screen.getByRole('dialog', { name: '添加任务' });
    const title = within(dialog).getByRole('textbox', { name: '任务标题' });
    fireEvent.change(title, { target: { value: '下一项待办' } });
    fireEvent.keyDown(title, { key: 'Enter', metaKey: true });
    expect(screen.getByRole('button', { name: '撤销' })).toBeVisible();
    await userEvent.click(await screen.findByRole('link', { name: '查看' }));
    expect(
      await screen.findByRole('heading', { name: '下一项待办' }),
    ).toBeVisible();
    await userEvent.click(screen.getByRole('button', { name: '撤销' }));
    expect(
      screen.queryByRole('button', { name: '撤销' }),
    ).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: '查看全部任务' }));
    expect(screen.getByRole('heading', { name: '完成笔记' })).toBeVisible();
  } finally {
    dispose();
  }
});

test('dirty footer cancellation protects the draft and first status completion opens the optional time form', async () => {
  const { store, dispose } = await renderTasks();
  try {
    const row = (
      await screen.findByRole('heading', { name: '整理资料' })
    ).closest('li')!;
    const edit = within(row).getByRole('button', { name: '编辑' });
    await userEvent.click(edit);
    const dialog = screen.getByRole('dialog', { name: '编辑任务' });
    await userEvent.click(within(dialog).getByText('任务详情与关联'));
    await userEvent.selectOptions(
      within(dialog).getByLabelText('状态'),
      'done',
    );
    await userEvent.click(within(dialog).getByRole('button', { name: '取消' }));
    expect(within(dialog).getByText('放弃未提交的修改？')).toBeVisible();
    await userEvent.click(
      within(dialog).getByRole('button', { name: '继续编辑' }),
    );
    await userEvent.click(
      within(dialog).getByRole('button', { name: '保存修改' }),
    );
    const time = screen.getByRole('dialog', { name: '记录用时' });
    expect(within(time).getByText(/已完成任务/)).toBeVisible();
    await userEvent.click(within(time).getByRole('button', { name: '跳过' }));
    expect(
      store.getState().data.tasks.find(({ id }) => id === 'T6')?.completedAt,
    ).toBe('2026-12-02T04:00:00.000Z');
    expect(edit).toHaveFocus();
  } finally {
    dispose();
  }
});

test('manual logging on an unfinished task does not report a completion', async () => {
  const { store, dispose } = await renderTasks();
  try {
    const row = (
      await screen.findByRole('heading', { name: '整理资料' })
    ).closest('li')!;
    await userEvent.click(within(row).getByRole('button', { name: '记用时' }));
    const dialog = screen.getByRole('dialog', { name: '记录用时' });
    expect(within(dialog).queryByText(/已完成任务/)).not.toBeInTheDocument();
    expect(within(dialog).getByLabelText('关联任务')).toHaveValue('T6');
    await userEvent.click(within(dialog).getByRole('button', { name: '取消' }));
    expect(
      store.getState().data.tasks.find(({ id }) => id === 'T6')?.status,
    ).toBe('todo');
  } finally {
    dispose();
  }
});

test('quick add as completed still offers the source after skipping optional logging', async () => {
  const { dispose } = await renderTasks('/settings');
  try {
    await screen.findByRole('heading', { name: '设置与数据', level: 1 });
    fireEvent.keyDown(document.body, { key: 'q' });
    const dialog = screen.getByRole('dialog', { name: '添加任务' });
    const title = within(dialog).getByLabelText('任务标题');
    fireEvent.change(title, { target: { value: '补录最近完成的任务' } });
    await userEvent.click(within(dialog).getByText('任务详情与关联'));
    await userEvent.selectOptions(
      within(dialog).getByLabelText('状态'),
      'done',
    );
    fireEvent.keyDown(title, { key: 'Enter', ctrlKey: true });
    const followUp = screen.getByRole('dialog', { name: '记录用时' });
    await userEvent.click(
      within(followUp).getByRole('button', { name: '跳过' }),
    );
    expect(window.location.hash).toBe('#/settings');
    await userEvent.click(await screen.findByRole('link', { name: '查看' }));
    expect(
      await screen.findByRole('heading', { name: '补录最近完成的任务' }),
    ).toBeVisible();
  } finally {
    dispose();
  }
});
