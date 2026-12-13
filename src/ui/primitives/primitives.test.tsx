import { act, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { afterEach, expect, it, vi } from 'vitest';
import {
  Banner,
  Button,
  Checkbox,
  DateInput,
  Dialog,
  EmptyState,
  Field,
  Ledger,
  LiveRegion,
  Numeral,
  Segmented,
  Select,
  Sheet,
  Tag,
  Textarea,
  TextInput,
  Toast,
} from '.';

afterEach(() => vi.useRealTimers());

it('Button exposes a disabled reason and activates with Enter', async () => {
  const user = userEvent.setup();
  const action = vi.fn();
  render(
    <>
      <Button onClick={action}>导出</Button>
      <Button disabledReason="缺少备份">恢复</Button>
    </>,
  );
  const disabled = screen.getByRole('button', { name: '恢复' });
  expect(disabled).toBeDisabled();
  expect(disabled).toHaveAccessibleDescription('缺少备份');
  await user.tab();
  expect(screen.getByRole('button', { name: '导出' })).toHaveFocus();
  await user.keyboard('{Enter}');
  expect(action).toHaveBeenCalledTimes(1);
});

it('Field, text, select, textarea and date share labels and error descriptions', async () => {
  const user = userEvent.setup();
  render(
    <>
      <Field label="时区" hint="IANA 名称" error="时区无效">
        {(attrs) => <TextInput {...attrs} />}
      </Field>
      <Field label="周起始日">
        {(attrs) => (
          <Select {...attrs}>
            <option value="1">周一</option>
            <option value="2">周二</option>
          </Select>
        )}
      </Field>
      <Field label="备注">{(attrs) => <Textarea {...attrs} />}</Field>
      <Field label="开始日期">
        {(attrs) => <DateInput {...attrs} defaultValue="2027-06-01" />}
      </Field>
    </>,
  );
  const input = screen.getByRole('textbox', { name: '时区' });
  expect(input).toHaveAttribute('aria-invalid', 'true');
  expect(input).toHaveAccessibleDescription('IANA 名称 时区无效');
  await user.type(input, 'Asia/Shanghai');
  expect(input).toHaveValue('Asia/Shanghai');
  await user.selectOptions(screen.getByRole('combobox'), '2');
  expect(screen.getByRole('combobox')).toHaveValue('2');
  await user.type(screen.getByRole('textbox', { name: '备注' }), '一行记录');
  expect(screen.getByLabelText('开始日期')).toHaveAttribute('type', 'date');
  expect(screen.getByLabelText('开始日期')).toHaveValue('2027-06-01');
});

it('Checkbox and Segmented support native keyboard selection and disabled reasons', async () => {
  const user = userEvent.setup();
  function Sample() {
    const [selected, setSelected] = useState('auto');
    return (
      <>
        <Checkbox>记住偏好</Checkbox>
        <Checkbox disabledReason="暂不可编辑">离线同步</Checkbox>
        <Segmented
          label="考试期模式"
          name="exam"
          value={selected}
          onChange={setSelected}
          options={[
            { value: 'auto', label: '自动' },
            { value: 'on', label: '开' },
            { value: 'off', label: '关' },
          ]}
        />
      </>
    );
  }
  render(<Sample />);
  await user.tab();
  await user.keyboard(' ');
  expect(screen.getByRole('checkbox', { name: '记住偏好' })).toBeChecked();
  expect(
    screen.getByRole('checkbox', { name: '离线同步' }),
  ).toHaveAccessibleDescription('暂不可编辑');
  expect(screen.getByRole('checkbox', { name: '离线同步' })).toBeDisabled();
  await user.tab();
  expect(screen.getByRole('radio', { name: '自动' })).toHaveFocus();
  await user.keyboard('{ArrowRight}');
  expect(
    within(screen.getByRole('radiogroup', { name: '考试期模式' })).getByRole(
      'radio',
      { name: '开' },
    ),
  ).toBeChecked();
});

it.each([Dialog, Sheet])(
  'dialog surface focuses a field, loops Tab, guards dirty dismissal and restores focus',
  async (Surface) => {
    const user = userEvent.setup();
    function Sample() {
      const [open, setOpen] = useState(false);
      return (
        <>
          <Button onClick={() => setOpen(true)}>打开</Button>
          {open && (
            <Surface title="确认替换" dirty onClose={() => setOpen(false)}>
              <Field label="确认文本">
                {(attrs) => <TextInput {...attrs} data-autofocus />}
              </Field>
              <Button>提交</Button>
            </Surface>
          )}
        </>
      );
    }
    render(<Sample />);
    const opener = screen.getByRole('button', { name: '打开' });
    await user.click(opener);
    const dialog = screen.getByRole('dialog', { name: '确认替换' });
    expect(within(dialog).getByRole('textbox')).toHaveFocus();
    within(dialog).getByRole('button', { name: '提交' }).focus();
    await user.tab();
    expect(within(dialog).getByRole('button', { name: '关闭' })).toHaveFocus();
    fireEvent(dialog, new Event('cancel', { cancelable: true }));
    expect(screen.getByText('放弃未提交的修改？')).toBeVisible();
    await user.click(within(dialog).getByRole('button', { name: '放弃修改' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(opener).toHaveFocus();
  },
);

it('Banner and LiveRegion expose different urgency, and Toast follows the specified duration', () => {
  vi.useFakeTimers();
  const dismiss = vi.fn();
  const { rerender } = render(
    <>
      <Banner title="保存失败" tone="error">
        空间已满
      </Banner>
      <LiveRegion hidden>数据已导入</LiveRegion>
      <Toast message="已保存" onDismiss={dismiss} />
    </>,
  );
  expect(screen.getByRole('alert')).toHaveTextContent('保存失败');
  expect(screen.getByText('数据已导入')).toHaveAttribute('aria-live', 'polite');
  expect(screen.getByText('已保存')).toHaveAttribute('role', 'status');
  act(() => vi.advanceTimersByTime(3999));
  expect(dismiss).not.toHaveBeenCalled();
  act(() => vi.advanceTimersByTime(1));
  expect(dismiss).toHaveBeenCalledOnce();
  dismiss.mockClear();
  rerender(
    <Toast message="已删除" onDismiss={dismiss} undo={<Button>撤销</Button>} />,
  );
  act(() => vi.advanceTimersByTime(7999));
  expect(dismiss).not.toHaveBeenCalled();
  act(() => vi.advanceTimersByTime(1));
  expect(dismiss).toHaveBeenCalledOnce();
});

it('Tag, EmptyState, Ledger and Numeral retain text, headers and actionable empty states', async () => {
  const action = vi.fn();
  render(
    <>
      <Tag tone="blocked">已阻塞</Tag>
      <EmptyState action={<Button onClick={action}>查看设置</Button>}>
        没有可导入记录。
      </EmptyState>
      <Ledger
        label="记录条数"
        columns={[{ title: '集合' }, { title: '条数', numeric: true }]}
        rows={[{ key: 'courses', cells: ['课程', 2] }]}
      />
      <Numeral value={1000} unit="条" description="共导入" />
    </>,
  );
  expect(screen.getByText('已阻塞')).toHaveTextContent('已阻塞');
  expect(
    within(screen.getByRole('table', { name: '记录条数' })).getByRole(
      'columnheader',
      { name: '条数' },
    ),
  ).toHaveAttribute('scope', 'col');
  expect(
    within(screen.getByRole('table')).getByRole('cell', { name: '2' }),
  ).toHaveClass('numeric');
  expect(screen.getByText('1,000')).toBeVisible();
  expect(screen.getByText('共导入')).toBeVisible();
  const user = userEvent.setup();
  await user.click(screen.getByRole('button', { name: '查看设置' }));
  expect(action).toHaveBeenCalledOnce();
});

it('AT-A11Y-04 FR-CA-09: child cancel preserves both dialogs and the interview draft', () => {
  const outer = vi.fn(),
    inner = vi.fn();
  render(
    <Sheet title="投递详情" onClose={outer}>
      <Dialog title="编辑面试" dirty onClose={inner}>
        <input aria-label="轮次" defaultValue="初试" />
      </Dialog>
    </Sheet>,
  );
  fireEvent(
    screen.getByRole('dialog', { name: '编辑面试' }),
    new Event('cancel', { cancelable: true, bubbles: true }),
  );
  expect(outer).not.toHaveBeenCalled();
  expect(inner).not.toHaveBeenCalled();
  fireEvent.click(screen.getByText('继续编辑'));
  expect(screen.getByLabelText('轮次')).toHaveValue('初试');
});
