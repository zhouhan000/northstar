import {
  fireEvent,
  render,
  screen,
  within,
  waitFor,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, test, vi } from 'vitest';
import App from '@/App';
import { createAppRouter } from '@/routes';
import { createMemoryAdapter, currentEnvelope } from '@/data/storage';
import { createEmpty } from '@/data/seed/empty';
import { createStore } from '@/store';
import { fixedWeek, record } from '@/test/fixtures';
import type { AppData } from '@/domain/types';

async function start(path = '/academic', data: AppData = createEmpty()) {
  window.location.hash = `#${path}`;
  const adapter = createMemoryAdapter();
  await adapter.save(currentEnvelope(data, '2026-12-02T04:00:00Z'));
  const store = createStore({
    adapter,
    lifecycle: null,
    clock: () => new Date('2026-12-02T04:00:00Z'),
  });
  const router = createAppRouter();
  const result = render(<App store={store} router={router} />);
  await screen.findByRole('heading', { level: 1 });
  return {
    store,
    adapter,
    dispose: () => {
      result.unmount();
      router.dispose();
      store.dispose();
    },
  };
}

test('AT-ACA-01 course required name, create/edit, delete cancellation and undo preserve records', async () => {
  const { store, dispose } = await start();
  try {
    await userEvent.click(
      screen.getAllByRole('button', { name: '添加课程' })[0]!,
    );
    let dialog = screen.getByRole('dialog', { name: '添加课程' });
    await userEvent.click(
      within(dialog).getByRole('button', { name: '添加课程' }),
    );
    expect(
      within(dialog).getByRole('textbox', { name: '课程名称' }),
    ).toHaveFocus();
    expect(store.getState().data.courses).toHaveLength(0);
    await userEvent.type(
      within(dialog).getByRole('textbox', { name: '课程名称' }),
      '离散数学',
    );
    await userEvent.click(
      within(dialog).getByRole('button', { name: '添加课程' }),
    );
    expect(store.getState().data.courses).toHaveLength(1);
    await userEvent.click(screen.getByRole('button', { name: '编辑' }));
    dialog = screen.getByRole('dialog', { name: '编辑课程' });
    await userEvent.clear(
      within(dialog).getByRole('textbox', { name: '课程名称' }),
    );
    await userEvent.type(
      within(dialog).getByRole('textbox', { name: '课程名称' }),
      '线性代数',
    );
    await userEvent.click(
      within(dialog).getByRole('button', { name: '编辑课程' }),
    );
    expect(await screen.findByRole('link', { name: '线性代数' })).toBeVisible();
    await userEvent.click(screen.getByRole('button', { name: '删除' }));
    dialog = screen.getByRole('dialog', { name: '删除课程' });
    expect(within(dialog).getByRole('checkbox')).not.toBeChecked();
    await userEvent.click(within(dialog).getByRole('button', { name: '取消' }));
    expect(store.getState().data.courses).toHaveLength(1);
    await userEvent.click(screen.getByRole('button', { name: '删除' }));
    await userEvent.click(screen.getByRole('button', { name: '确认删除' }));
    expect(store.getState().data.courses).toHaveLength(0);
    await userEvent.click(screen.getByRole('button', { name: '撤销' }));
    expect(store.getState().data.courses[0]?.name).toBe('线性代数');
  } finally {
    dispose();
  }
});

test('AT-ACA-03/04/05/07 course tasks, mastery zero versus null, mistakes and progress use real records', async () => {
  const { store, dispose } = await start('/academic/C1', fixedWeek());
  try {
    await userEvent.type(
      screen.getByRole('textbox', { name: '批量添加复习任务' }),
      '第一章{Enter}第二章{Enter}{Enter}第三章{Enter}第四章',
    );
    await userEvent.click(screen.getByRole('button', { name: '批量添加' }));
    expect(
      store.getState().data.tasks.filter((t) => t.kind === 'review'),
    ).toHaveLength(5);
    await userEvent.click(screen.getByRole('radio', { name: '知识点' }));
    await userEvent.click(screen.getByRole('button', { name: '添加知识点' }));
    let dialog = screen.getByRole('dialog', { name: '添加知识点' });
    await userEvent.type(
      within(dialog).getByRole('textbox', { name: '知识点标题' }),
      '集合',
    );
    await userEvent.click(
      within(dialog).getByRole('button', { name: '添加知识点' }),
    );
    expect(store.getState().data.knowledgePoints[0]?.mastery).toBeNull();
    await userEvent.click(screen.getByRole('radio', { name: '不会' }));
    expect(store.getState().data.knowledgePoints[0]?.mastery).toBe(0);
    expect(screen.getByText(/未评估 0 \/ 不会 1/)).toBeVisible();
    await userEvent.click(screen.getByRole('radio', { name: '错题' }));
    await userEvent.click(screen.getByRole('button', { name: '添加错题' }));
    dialog = screen.getByRole('dialog', { name: '添加错题' });
    await userEvent.type(
      within(dialog).getByRole('textbox', { name: '题目' }),
      '集合运算',
    );
    await userEvent.type(
      within(dialog).getByRole('textbox', { name: '正确答案' }),
      '交集',
    );
    await userEvent.click(
      within(dialog).getByRole('button', { name: '添加错题' }),
    );
    await userEvent.click(screen.getByRole('button', { name: '标记已复习' }));
    expect(store.getState().data.mistakes[0]?.reviewCount).toBe(1);
    expect(store.getState().data.mistakes[0]?.lastReviewedOn).toBe(
      '2026-12-02',
    );
    await userEvent.click(screen.getByRole('button', { name: '标记已掌握' }));
    expect(store.getState().data.mistakes[0]?.status).toBe('mastered');
    expect(screen.getByText(/复习任务 0 \/ 5；未掌握错题 0/)).toBeVisible();
  } finally {
    dispose();
  }
});

test('BR-08 / AT-TASK-06 course delete impact and optional cascade are explicit and undo restores references', async () => {
  const data = fixedWeek();
  data.knowledgePoints = [
    { ...record('K1'), courseId: 'C1', title: '集合', mastery: null },
  ];
  data.mistakes = [
    {
      ...record('E1'),
      courseId: 'C1',
      knowledgePointId: 'K1',
      question: '题',
      cause: 'concept',
      status: 'open',
      reviewCount: 0,
    },
  ];
  const { store, dispose } = await start('/academic', data);
  try {
    await userEvent.click(screen.getByRole('button', { name: '删除' }));
    const dialog = screen.getByRole('dialog', { name: '删除课程' });
    expect(
      within(dialog).getByRole('table', { name: '删除影响' }),
    ).toHaveTextContent('知识点1');
    expect(within(dialog).getByRole('checkbox')).toHaveAccessibleName(
      /2 条，默认保留/,
    );
    await userEvent.click(
      within(dialog).getByRole('button', { name: '确认删除' }),
    );
    expect(store.getState().data.tasks).toHaveLength(8);
    expect(store.getState().data.tasks[0]?.courseId).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: '撤销' }));
    expect(store.getState().data).toEqual(data);
  } finally {
    dispose();
  }
});

test('R-02 / AT-ERR-01 course edits keep memory and failure banner when saving fails', async () => {
  const { store, adapter, dispose } = await start();
  try {
    await userEvent.click(
      screen.getAllByRole('button', { name: '添加课程' })[0]!,
    );
    const dialog = screen.getByRole('dialog', { name: '添加课程' });
    await userEvent.type(
      within(dialog).getByRole('textbox', { name: '课程名称' }),
      '真实课程',
    );
    vi.spyOn(adapter, 'saveSync').mockReturnValueOnce({
      kind: 'quota',
      reason: '已满',
    });
    await userEvent.click(
      within(dialog).getByRole('button', { name: '添加课程' }),
    );
    await store.flush();
    await waitFor(() =>
      expect(store.getState().persistence.error).toBeDefined(),
    );
    expect(store.getState().data.courses[0]?.name).toBe('真实课程');
    expect(await screen.findByText(/保存失败/)).toBeVisible();
    fireEvent.keyDown(document.body, { key: 'Escape' });
  } finally {
    dispose();
  }
});
