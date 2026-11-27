import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, test } from 'vitest';
import App from '@/App';
import { createAppRouter } from '@/routes';
import { createMemoryAdapter, currentEnvelope } from '@/data/storage';
import { createStore } from '@/store';
import { skillEvidenceLevel } from '@/domain/selectors/evidence';
import { fixedWeek } from '@/test/fixtures';

async function start(path = '/projects/P1') {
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
  await screen.findByRole('heading', { level: 1 });
  return {
    store,
    dispose: () => {
      result.unmount();
      router.dispose();
      store.dispose();
    },
  };
}

test('FR-PR-01 AT-PRJ-01 unsafe repository URLs fail inline and valid links retain security attributes', async () => {
  const { store, dispose } = await start();
  try {
    await userEvent.click(screen.getByRole('button', { name: '编辑项目' }));
    const dialog = screen.getByRole('dialog', { name: '编辑项目' });
    const input = within(dialog).getByRole('textbox', {
      name: 'GitHub 仓库链接',
    });
    await userEvent.type(input, 'javascript:alert(1)');
    await userEvent.click(
      within(dialog).getByRole('button', { name: '编辑项目' }),
    );
    expect(input).toHaveFocus();
    expect(
      within(dialog).getByText('请输入完整的 http 或 https 链接。'),
    ).toBeVisible();
    expect(store.getState().data.projects[0]?.repoUrl).toBeUndefined();
    await userEvent.clear(input);
    await userEvent.type(input, 'https://github.com/x/y');
    await userEvent.click(
      within(dialog).getByRole('button', { name: '编辑项目' }),
    );
    expect(
      screen.getByRole('link', { name: '打开 GitHub 仓库' }),
    ).toHaveAttribute('rel', 'noopener noreferrer');
    expect(
      screen.getByRole('link', { name: '打开 GitHub 仓库' }),
    ).toHaveAttribute('target', '_blank');
  } finally {
    dispose();
  }
});

test('AT-PRJ-03/04 milestone completion timestamps and project task association share the real store', async () => {
  const { store, dispose } = await start();
  try {
    await userEvent.click(screen.getByRole('button', { name: '添加里程碑' }));
    const dialog = screen.getByRole('dialog', { name: '添加里程碑' });
    await userEvent.type(
      within(dialog).getByRole('textbox', { name: '里程碑标题' }),
      '交付API',
    );
    await userEvent.click(
      within(dialog).getByRole('button', { name: '添加里程碑' }),
    );
    await userEvent.click(screen.getByRole('checkbox', { name: '交付API' }));
    expect(store.getState().data.milestones.at(-1)?.doneAt).toBe(
      '2026-12-02T04:00:00.000Z',
    );
    expect(screen.getByText('里程碑 1 / 2；任务 0 / 2')).toBeVisible();
    await userEvent.click(screen.getByRole('radio', { name: '任务' }));
    await userEvent.click(screen.getByRole('button', { name: '添加项目任务' }));
    const taskDialog = screen.getByRole('dialog', { name: '添加任务' });
    expect(
      within(taskDialog).getByRole('combobox', { name: '关联项目' }),
    ).toHaveValue('P1');
    await userEvent.type(
      within(taskDialog).getByRole('textbox', { name: '任务标题' }),
      '实现去重',
    );
    await userEvent.selectOptions(
      within(taskDialog).getByRole('combobox', { name: '关联里程碑' }),
      'M1',
    );
    await userEvent.click(
      within(taskDialog).getByRole('button', { name: '添加任务' }),
    );
    expect(store.getState().data.tasks.at(-1)).toMatchObject({
      projectId: 'P1',
      milestoneId: 'M1',
      title: '实现去重',
    });
    expect(
      within(
        screen.getByRole('region', { name: '竞赛爬虫去重模块' }),
      ).getByText('实现去重'),
    ).toBeVisible();
  } finally {
    dispose();
  }
});

test('FR-PR-05 BR-04 skill claims really render, edits report evidence changes, and removed rows protect drafts', async () => {
  const { store, dispose } = await start('/projects/P1?tab=outcomes');
  try {
    await userEvent.click(
      screen.getAllByRole('button', { name: '添加成果' })[0]!,
    );
    let dialog = screen.getByRole('dialog', { name: '添加成果' });
    expect(
      within(dialog).getAllByRole('button', { name: '添加技能声明' }),
    ).toHaveLength(1);
    expect(
      within(dialog)
        .getByRole('button', { name: '添加技能声明' })
        .closest('select'),
    ).toBeNull();
    await userEvent.type(
      within(dialog).getByRole('textbox', { name: '成果标题' }),
      '接口交付',
    );
    await userEvent.click(
      within(dialog).getByRole('button', { name: '添加技能声明' }),
    );
    await userEvent.selectOptions(
      within(dialog).getByRole('combobox', { name: '技能声明 1：技能' }),
      'S1',
    );
    await userEvent.selectOptions(
      within(dialog).getByRole('combobox', { name: '技能声明 1：等级' }),
      '2',
    );
    await userEvent.click(
      within(dialog).getByRole('button', { name: '添加成果' }),
    );
    expect(skillEvidenceLevel(store.getState().data, 'S1')).toBe(2);
    expect(
      screen.getAllByText(/FastAPI 的证据等级从 0 升到 2/).length,
    ).toBeGreaterThan(0);
    await userEvent.click(screen.getByRole('button', { name: '编辑' }));
    dialog = screen.getByRole('dialog', { name: '编辑成果' });
    await userEvent.click(
      within(dialog).getByRole('button', { name: '移除最后一条声明' }),
    );
    await userEvent.click(within(dialog).getByRole('button', { name: '取消' }));
    expect(within(dialog).getByText('放弃未提交的修改？')).toBeVisible();
    await userEvent.click(
      within(dialog).getByRole('button', { name: '放弃修改' }),
    );
    expect(skillEvidenceLevel(store.getState().data, 'S1')).toBe(2);
    await userEvent.click(screen.getByRole('button', { name: '编辑' }));
    dialog = screen.getByRole('dialog', { name: '编辑成果' });
    await userEvent.selectOptions(
      within(dialog).getByRole('combobox', { name: '技能声明 1：等级' }),
      '4',
    );
    await userEvent.click(
      within(dialog).getByRole('button', { name: '编辑成果' }),
    );
    expect(skillEvidenceLevel(store.getState().data, 'S1')).toBe(4);
    expect(
      screen.getAllByText(/FastAPI 的证据等级从 2 升到 4/).length,
    ).toBeGreaterThan(0);
    await userEvent.click(screen.getByRole('button', { name: '删除' }));
    expect(skillEvidenceLevel(store.getState().data, 'S1')).toBe(0);
    await userEvent.click(screen.getByRole('button', { name: '撤销' }));
    expect(skillEvidenceLevel(store.getState().data, 'S1')).toBe(4);
    expect(store.getState().data.skills[0]?.selfLevel).toBe(3);
  } finally {
    dispose();
  }
});

test('BR-08 milestone impact confirmation can cancel, preserve tasks and undo complete references', async () => {
  const { store, dispose } = await start();
  try {
    const row = screen
      .getByRole('checkbox', { name: '竞赛爬虫去重模块' })
      .closest('li')!;
    await userEvent.click(within(row).getByRole('button', { name: '删除' }));
    let dialog = screen.getByRole('dialog', { name: '删除里程碑' });
    expect(within(dialog).getByRole('checkbox')).not.toBeChecked();
    await userEvent.click(within(dialog).getByRole('button', { name: '取消' }));
    expect(store.getState().data.milestones).toHaveLength(1);
    await userEvent.click(within(row).getByRole('button', { name: '删除' }));
    dialog = screen.getByRole('dialog', { name: '删除里程碑' });
    await userEvent.click(
      within(dialog).getByRole('button', { name: '确认删除' }),
    );
    expect(store.getState().data.tasks).toHaveLength(8);
    expect(store.getState().data.milestones).toHaveLength(0);
    await userEvent.click(screen.getByRole('button', { name: '撤销' }));
    expect(store.getState().data.milestones[0]?.id).toBe('M1');
  } finally {
    dispose();
  }
});
