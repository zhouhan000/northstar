import { act, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, test, vi } from 'vitest';
import App from '@/App';
import { createMemoryAdapter, currentEnvelope } from '@/data/storage';
import { createEmpty } from '@/data/seed/empty';
import type { AppData } from '@/domain/types';
import { createAppRouter } from '@/routes';
import { createStore, updateSettings } from '@/store';
import { fixedWeek, record } from '@/test/fixtures';

async function renderOverview(data: AppData) {
  vi.setSystemTime(new Date('2026-12-02T04:00:00Z'));
  window.location.hash = '#/';
  const adapter = createMemoryAdapter();
  await adapter.save(currentEnvelope(data, new Date().toISOString()));
  const store = createStore({ adapter, lifecycle: null });
  const router = createAppRouter();
  const result = render(<App store={store} router={router} />);
  const dispose = () => {
    result.unmount();
    router.dispose();
    store.dispose();
    vi.useRealTimers();
  };
  return { store, adapter, dispose };
}

test('AT-OV-04/05/06/10 real sources, exam-first DOM and manual overrides remain linked', async () => {
  const data = fixedWeek();
  data.outcomes = [
    {
      ...record('O1'),
      projectId: 'P1',
      title: '成果甲',
      kind: 'feature',
      date: '2026-11-20',
      skillClaims: [],
    },
    {
      ...record('O2'),
      projectId: 'P1',
      title: '成果乙',
      kind: 'feature',
      date: '2026-11-25',
      skillClaims: [],
    },
  ];
  const { store, dispose } = await renderOverview(data);
  try {
    const next = await screen.findByRole('region', { name: '下一场考试' });
    expect(next).toHaveTextContent('离散数学');
    expect(next).toHaveTextContent('复习任务 0 / 1');
    expect(within(next).getByRole('figure')).toHaveTextContent('10 天');
    const focus = screen.getByRole('region', { name: '今日焦点' });
    expect(
      next.compareDocumentPosition(focus) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    const status = screen.getByRole('table', { name: '各领域状态' });
    expect(status).toHaveTextContent('最近活动：2026-11-25');
    await userEvent.click(
      within(status).getByRole('button', { name: '本周技术工时 1 小时' }),
    );
    let dialog = screen.getByRole('dialog', { name: '本周技术工时来源' });
    expect(dialog).toHaveTextContent('2026-11-30：60 分钟');
    await userEvent.click(
      within(dialog).getByRole('button', { name: '关闭来源' }),
    );
    await userEvent.click(
      within(status).getByRole('button', { name: '近 30 天新增成果 2 条' }),
    );
    dialog = screen.getByRole('dialog', { name: '近 30 天成果来源' });
    expect(dialog).toHaveTextContent('成果甲');
    expect(dialog).toHaveTextContent('成果乙');
    await userEvent.click(
      within(dialog).getByRole('button', { name: '关闭来源' }),
    );
    await act(async () => {
      store.dispatch(updateSettings({ examMode: 'off' }));
    });
    expect(
      screen.queryByRole('link', { name: '调整考试期设置' }),
    ).not.toBeInTheDocument();
    await act(async () => {
      store.dispatch(updateSettings({ examMode: 'on', examLeadDays: 1 }));
    });
    expect(screen.getByRole('link', { name: '调整考试期设置' })).toBeVisible();
  } finally {
    dispose();
  }
});

test('AT-OV-09 exam and milestone axis links open actual source records', async () => {
  const { dispose } = await renderOverview(fixedWeek());
  try {
    const axis = await screen.findByRole('region', { name: '北轴' });
    await userEvent.click(
      within(axis).getByRole('button', { name: '以列表查看' }),
    );
    const exam = within(axis).getByRole('link', {
      name: /2026-12-12 考试：离散数学/,
    });
    expect(exam).toHaveAttribute('href', '#/academic/C1');
    const milestone = within(axis).getByRole('link', {
      name: /里程碑：竞赛爬虫去重模块/,
    });
    expect(milestone).toHaveAttribute(
      'href',
      '#/projects/P1?tab=milestones&milestone=M1',
    );
    await userEvent.click(milestone);
    expect(
      await screen.findByRole('heading', { name: 'competition-hub', level: 1 }),
    ).toBeVisible();
    expect(
      screen.getByRole('checkbox', { name: '竞赛爬虫去重模块' }),
    ).toBeVisible();
  } finally {
    dispose();
  }
});

test('FX-A renders the fixed focus, ranked candidates, score explanations and the matching week filter', async () => {
  const { dispose } = await renderOverview(fixedWeek());
  try {
    const focus = await screen.findByRole('region', { name: '今日焦点' });
    expect(
      within(focus).getByRole('heading', { name: '交实验报告' }),
    ).toBeVisible();
    const candidates = screen.getByRole('region', { name: '候选任务' });
    expect(
      within(within(candidates).getAllByRole('list')[0]!)
        .getAllByRole('link')
        .map((link) => link.textContent),
    ).toEqual(['复习第 3 章', '给爬虫加去重', '整理资料']);
    expect(within(candidates).getByText('101 分')).toBeVisible();
    await userEvent.click(within(candidates).getAllByText('查看推荐理由')[0]!);
    expect(
      within(candidates).getByText(/考试在 10 天后（考试期）/),
    ).toBeVisible();
    const week = screen.getByRole('region', { name: '本周完成情况' });
    expect(within(week).getByRole('figure')).toHaveTextContent('2 / 6');
    const days = within(week).getByRole('list', { name: '每日完成任务数' });
    expect(
      within(days)
        .getAllByRole('listitem')
        .map((item) => item.textContent?.[0]),
    ).toEqual(['1', '1', '0', '0', '0', '0', '0']);
    await userEvent.click(
      within(week).getByRole('link', { name: '查看本周任务' }),
    );
    expect(
      await screen.findByRole('heading', { name: '本周任务' }),
    ).toBeVisible();
    expect(
      screen.getByText('2026-11-30 至 2026-12-06 · 6 条记录'),
    ).toBeVisible();
  } finally {
    dispose();
  }
});

test('empty focus offers real quick entry and missing metrics do not produce invented data', async () => {
  const { dispose } = await renderOverview(createEmpty());
  try {
    expect(await screen.findByText(/还没有待办任务/)).toBeVisible();
    expect(screen.getByText('本周尚无任务。')).toBeVisible();
    expect(screen.getByText(/时间内暂无节点/)).toBeVisible();
    const status = screen.getByRole('table', { name: '各领域状态' });
    expect(within(status).getAllByRole('row')).toHaveLength(6);
    expect(status).not.toHaveTextContent('%');
    await userEvent.click(screen.getByRole('button', { name: '添加任务' }));
    expect(screen.getByRole('textbox', { name: '任务标题' })).toHaveFocus();
  } finally {
    dispose();
  }
});

test('axis switches to 90 days, opens a source and exposes equivalent ordered event links', async () => {
  const { dispose } = await renderOverview(fixedWeek());
  try {
    const axis = await screen.findByRole('region', { name: '北轴' });
    expect(within(axis).getByText('12 周')).toBeVisible();
    await userEvent.click(within(axis).getByRole('radio', { name: '90 天' }));
    expect(within(axis).getByRole('radio', { name: '90 天' })).toBeChecked();
    const cluster = within(axis).getAllByRole('button', {
      name: /个聚合节点/,
    })[0]!;
    fireEvent.focus(cluster);
    fireEvent.keyDown(cluster, { key: 'Tab' });
    expect(axis.querySelector('.axis-group__source')).toHaveFocus();
    expect(cluster).toHaveAttribute('aria-expanded', 'true');
    expect(
      within(axis).getByRole('heading', { name: /个相邻节点/ }),
    ).toBeVisible();
    await userEvent.click(
      within(axis).getByRole('button', { name: '以列表查看' }),
    );
    const list = within(axis).getByRole('list');
    const dates = within(list)
      .getAllByRole('listitem')
      .map((row) => row.querySelector('time')?.dateTime);
    expect(dates).toEqual([...dates].sort());
    await userEvent.click(
      within(list).getByRole('button', { name: /2027-03-01.*暑期实习/ }),
    );
    const goal = screen.getByRole('dialog', { name: '目标记录' });
    expect(within(goal).getByText('2027 暑期实习投递准备')).toBeVisible();
    await userEvent.click(within(goal).getByRole('button', { name: '关闭' }));
    await userEvent.click(within(list).getByRole('link', { name: /写路由/ }));
    expect(
      await screen.findByRole('heading', { name: '来源任务' }),
    ).toBeVisible();
    expect(screen.getByRole('heading', { name: '写路由' })).toBeVisible();
  } finally {
    dispose();
  }
});

test('demo purge backs up first and retains personal records', async () => {
  const data = fixedWeek();
  data.tasks.push({
    ...data.tasks[2]!,
    ...record('demo1'),
    title: '演示任务',
    origin: 'demo',
  });
  const { adapter, store, dispose } = await renderOverview(data);
  try {
    const clear = await screen.findByRole('button', { name: '清除演示数据' });
    await userEvent.click(clear);
    const dialog = screen.getByRole('dialog', { name: '清除演示数据' });
    await userEvent.click(
      within(dialog).getByRole('button', { name: '确认清除' }),
    );
    expect(
      await screen.findByText(/^已清除演示记录。/, {
        selector: '[role=status]',
      }),
    ).toBeInTheDocument();
    expect(store.getState().data.tasks.map(({ id }) => id)).toEqual(
      data.tasks.slice(0, -1).map(({ id }) => id),
    );
    const backup = await adapter.readBackup();
    expect(
      backup.kind === 'ok' &&
        backup.envelope.data.tasks.some(({ id }) => id === 'demo1'),
    ).toBe(true);
  } finally {
    dispose();
  }
});

test('starting the focus and skipping optional time after completing it keep focus in the updated section', async () => {
  const data = createEmpty();
  data.tasks = [{ ...fixedWeek().tasks[5]!, estimateMin: 25 }];
  const { dispose, store } = await renderOverview(data);
  try {
    const focus = await screen.findByRole('region', { name: '今日焦点' });
    const heading = within(focus).getByRole('heading', { name: '今日焦点' });
    await userEvent.click(within(focus).getByRole('button', { name: '开始' }));
    expect(heading).toHaveFocus();
    expect(within(focus).getByText(/截止 · 进行中$/)).toBeVisible();
    await userEvent.click(within(focus).getByRole('button', { name: '完成' }));
    const prompt = screen.getByRole('dialog', { name: '记录用时' });
    expect(within(prompt).getByLabelText('分钟')).toHaveValue(25);
    await userEvent.click(within(prompt).getByRole('button', { name: '跳过' }));
    expect(heading).toHaveFocus();
    expect(store.getState().data.tasks[0]?.status).toBe('done');
    expect(store.getState().data.timeLogs).toHaveLength(0);
  } finally {
    dispose();
  }
});
