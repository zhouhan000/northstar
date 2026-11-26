import { useState, type FormEvent } from 'react';
import type { Settings } from '@/domain';
import { updateSettings, useStore } from '@/store';
import {
  Button,
  DateInput,
  Field,
  Segmented,
  Select,
  TextInput,
} from '@/ui/primitives';
import { useWorkspace } from '@/ui/workspace';

const days = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
const examModes = [
  { value: 'auto', label: '自动' },
  { value: 'on', label: '开' },
  { value: 'off', label: '关' },
] as const;

export function Preferences({ settings }: { settings: Settings }) {
  const { store, notify } = useWorkspace();
  const saving = useStore(store, (state) => state.persistence.replacing);
  const [examMode, setExamMode] = useState(settings.examMode);
  const [dirty, setDirty] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const text = (field: string) => String(form.get(field) ?? '').trim();
    const number = (field: string) =>
      text(field) === '' ? NaN : Number(text(field));
    const result = store.dispatch(
      updateSettings({
        weekStartsOn: number('weekStartsOn'),
        timezone: text('timezone'),
        examMode,
        examLeadDays: number('examLeadDays'),
        sideWeeklyHours: {
          min: number('sideWeeklyHours.min'),
          max: number('sideWeeklyHours.max'),
        },
        sideMonthlyIncome: {
          min: number('sideMonthlyIncome.min'),
          max: number('sideMonthlyIncome.max'),
        },
        internshipWindow: {
          label: text('internshipWindow.label'),
          start: text('internshipWindow.start'),
          end: text('internshipWindow.end'),
        },
        cities: [
          ...new Set(
            text('cities')
              .split(/[、，,]/)
              .map((item) => item.trim())
              .filter(Boolean),
          ),
        ],
      }),
    );
    if (result.kind === 'invalid') {
      const issues = Object.fromEntries(
        result.issues.map((issue) => [
          issue.path.replace(/^settings\./, ''),
          issue.message.includes('number') ? '请输入有效数值。' : issue.message,
        ]),
      );
      setErrors(issues);
      const first = formElement.elements.namedItem(
        Object.keys(issues)[0] ?? '',
      );
      if (first instanceof HTMLElement) {
        // Wait for the error description to be attached before announcing the field.
        requestAnimationFrame(() => first.focus());
      }
      return;
    }
    if (result.kind !== 'ok') {
      setErrors({ form: '正在处理数据，请稍后再保存偏好。' });
      return;
    }
    setErrors({});
    setDirty(false);
    await store.flush();
    requestAnimationFrame(() =>
      document
        .getElementById('save-preferences')
        ?.focus({ preventScroll: true }),
    );
    const { persistence } = store.getState();
    if (persistence.mode === 'memory')
      notify('已更新偏好。本次改动仅保留在内存中。');
    else if (!persistence.error && !persistence.pending) notify('已保存偏好。');
  }

  return (
    <section
      className="stack preferences"
      aria-labelledby="preferences-heading"
    >
      <div className="section-heading">
        <h2 id="preferences-heading" tabIndex={-1}>
          偏好设置
        </h2>
        <p className="small muted prose">设置日历、考试提醒条件和个人目标。</p>
      </div>
      <form
        className="preference-form"
        noValidate
        onChange={() => setDirty(true)}
        onSubmit={(event) => {
          void save(event);
        }}
      >
        <div className="preference-actions">
          <Button
            id="save-preferences"
            type="submit"
            variant="secondary"
            disabledReason={saving ? '正在替换数据' : undefined}
          >
            保存偏好
          </Button>
          <p className="small muted" role="status">
            {dirty ? '有未提交的修改' : ''}
          </p>
        </div>
        <fieldset className="form-group">
          <legend>日历与考试</legend>
          <div className="field-pair">
            <Field
              label="时区"
              hint="使用 IANA 名称，例如 Asia/Shanghai。"
              error={errors.timezone}
            >
              {(attrs) => (
                <TextInput
                  {...attrs}
                  name="timezone"
                  defaultValue={settings.timezone}
                />
              )}
            </Field>
            <Field label="周起始日" error={errors.weekStartsOn}>
              {(attrs) => (
                <Select
                  {...attrs}
                  name="weekStartsOn"
                  defaultValue={settings.weekStartsOn}
                >
                  {days.map((day, index) => (
                    <option key={day} value={index}>
                      {day}
                    </option>
                  ))}
                </Select>
              )}
            </Field>
          </div>
          <div className="field-pair">
            <Segmented
              label="考试期模式"
              name="examMode"
              options={examModes}
              value={examMode}
              onChange={setExamMode}
            />
            <Field
              label="考试期阈值（天）"
              hint="至少 1 天。"
              error={errors.examLeadDays}
            >
              {(attrs) => (
                <TextInput
                  {...attrs}
                  name="examLeadDays"
                  type="number"
                  min="1"
                  step="1"
                  defaultValue={settings.examLeadDays}
                />
              )}
            </Field>
          </div>
        </fieldset>
        <fieldset className="form-group">
          <legend>实习目标</legend>
          <div className="field-pair">
            <Field
              label="目标窗口名称"
              error={errors['internshipWindow.label']}
            >
              {(attrs) => (
                <TextInput
                  {...attrs}
                  name="internshipWindow.label"
                  defaultValue={settings.internshipWindow.label}
                />
              )}
            </Field>
            <Field
              label="目标城市"
              hint="用逗号分隔多个城市。"
              error={errors.cities}
            >
              {(attrs) => (
                <TextInput
                  {...attrs}
                  name="cities"
                  defaultValue={settings.cities.join('、')}
                />
              )}
            </Field>
          </div>
          <div className="field-pair">
            <Field
              label="窗口开始日期"
              error={errors['internshipWindow.start']}
            >
              {(attrs) => (
                <DateInput
                  {...attrs}
                  name="internshipWindow.start"
                  defaultValue={settings.internshipWindow.start}
                />
              )}
            </Field>
            <Field label="窗口结束日期" error={errors['internshipWindow.end']}>
              {(attrs) => (
                <DateInput
                  {...attrs}
                  name="internshipWindow.end"
                  defaultValue={settings.internshipWindow.end}
                />
              )}
            </Field>
          </div>
        </fieldset>
        <fieldset className="form-group">
          <legend>副业预算</legend>
          <div className="field-pair">
            <Field
              label="每周工时下限（小时）"
              error={errors['sideWeeklyHours.min']}
            >
              {(attrs) => (
                <TextInput
                  {...attrs}
                  name="sideWeeklyHours.min"
                  type="number"
                  min="0"
                  step="any"
                  defaultValue={settings.sideWeeklyHours.min}
                />
              )}
            </Field>
            <Field
              label="每周工时上限（小时）"
              error={errors['sideWeeklyHours.max']}
            >
              {(attrs) => (
                <TextInput
                  {...attrs}
                  name="sideWeeklyHours.max"
                  type="number"
                  min="0"
                  step="any"
                  defaultValue={settings.sideWeeklyHours.max}
                />
              )}
            </Field>
            <Field
              label="月收入下限（元）"
              error={errors['sideMonthlyIncome.min']}
            >
              {(attrs) => (
                <TextInput
                  {...attrs}
                  name="sideMonthlyIncome.min"
                  type="number"
                  min="0"
                  step=".01"
                  defaultValue={settings.sideMonthlyIncome.min}
                />
              )}
            </Field>
            <Field
              label="月收入上限（元）"
              error={errors['sideMonthlyIncome.max']}
            >
              {(attrs) => (
                <TextInput
                  {...attrs}
                  name="sideMonthlyIncome.max"
                  type="number"
                  min="0"
                  step=".01"
                  defaultValue={settings.sideMonthlyIncome.max}
                />
              )}
            </Field>
          </div>
        </fieldset>
        {Object.keys(errors).length > 0 && (
          <p className="error-text" role="alert">
            {errors.form ?? '偏好有误，请检查标注的字段。'}
          </p>
        )}
      </form>
    </section>
  );
}
