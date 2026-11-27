import { useId, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { dateSchema } from '@/domain/schema';
import type { DataCommand, CommandResult } from '@/store/commands';
import {
  Button,
  Dialog,
  Field,
  Select,
  Textarea,
  TextInput,
} from './primitives';
import { useWorkspace } from './workspace';

export interface EditorField {
  name: string;
  label: string;
  type?: 'text' | 'textarea' | 'number' | 'date' | 'time' | 'url' | 'select';
  value?: string | number | null;
  required?: boolean;
  min?: number;
  step?: number | 'any';
  hint?: string;
  options?: readonly { value: string; label: string }[];
}

/** Shared dialog mechanics; domain validation and commands remain outside the view. */
export function RecordEditor({
  title,
  fields,
  command,
  onClose,
  onSaved,
  extra,
  validate,
  structureKey,
  message = '已更新记录。',
}: {
  title: string;
  fields: readonly EditorField[];
  command: (values: Record<string, string>) => DataCommand;
  onClose: () => void;
  onSaved?: () => void;
  message?:
    string | ((result: Extract<CommandResult, { kind: 'ok' }>) => string);
  extra?: ReactNode;
  structureKey?: string | number;
  validate?: (values: Record<string, string>) => Record<string, string>;
}) {
  const { store, notify } = useWorkspace();
  const id = useId();
  const [dirty, setDirty] = useState(false);
  const originalStructure = useRef(structureKey);
  const [errors, setErrors] = useState<Record<string, string>>({});
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = Object.fromEntries(new FormData(form).entries()) as Record<
      string,
      string
    >;
    const invalid: Record<string, string> = {};
    for (const field of fields) {
      const value = (values[field.name] ?? '').trim();
      values[field.name] = value;
      const control = form.elements.namedItem(field.name);
      if (field.required && !value)
        invalid[field.name] = `请输入${field.label}。`;
      else if (control instanceof HTMLInputElement && control.validity.badInput)
        invalid[field.name] =
          field.type === 'date'
            ? '请输入有效的日历日期。'
            : field.type === 'time'
              ? '请输入有效时间。'
              : '请输入有效数值。';
      else if (
        value &&
        field.type === 'url' &&
        (!URL.canParse(value) || !/^https?:\/\//i.test(value))
      )
        invalid[field.name] = '请输入完整的 http 或 https 链接。';
      else if (
        value &&
        field.type === 'date' &&
        !dateSchema.safeParse(value).success
      )
        invalid[field.name] = '请输入有效的日历日期。';
      else if (
        value &&
        field.type === 'number' &&
        (!Number.isFinite(Number(value)) ||
          (field.min !== undefined && Number(value) < field.min))
      )
        invalid[field.name] = `请输入${field.min ?? 0}或以上的有效数值。`;
    }
    if (!Object.keys(invalid).length && validate)
      Object.assign(invalid, validate(values));
    if (!Object.keys(invalid).length) {
      const result = store.dispatch(command(values));
      if (result.kind === 'ok') {
        notify(typeof message === 'function' ? message(result) : message);
        onSaved?.();
        onClose();
        return;
      }
      invalid.form =
        result.kind === 'invalid'
          ? '请检查输入及关联记录。'
          : '当前无法修改数据，请稍后重试。';
      if (result.kind === 'invalid')
        for (const issue of result.issues)
          invalid[issue.path.split('.').at(-1) ?? 'form'] = issue.message;
    }
    setErrors(invalid);
    const first = fields.find((field) => invalid[field.name]);
    const control = first && form.elements.namedItem(first.name);
    if (control instanceof HTMLElement) control.focus({ preventScroll: true });
    requestAnimationFrame(() => {
      if (!form.isConnected) return;
      if (control instanceof HTMLElement) {
        control.focus({ preventScroll: true });
        control
          .closest<HTMLElement>('.field')
          ?.scrollIntoView?.({ block: 'center' });
      } else {
        const summary = form.querySelector<HTMLElement>('[role="alert"]');
        summary?.focus({ preventScroll: true });
        summary?.scrollIntoView?.({ block: 'center' });
      }
    });
  }
  return (
    <Dialog
      title={title}
      dirty={dirty || originalStructure.current !== structureKey}
      onClose={onClose}
      submitFormId={id}
      footer={(close) => (
        <>
          <Button variant="secondary" onClick={close}>
            取消
          </Button>
          <Button type="submit" form={id}>
            {title}
          </Button>
        </>
      )}
    >
      <form
        id={id}
        className="stack"
        noValidate
        onSubmit={submit}
        onChange={() => setDirty(true)}
      >
        {Object.keys(errors).length > 0 && (
          <p role="alert" tabIndex={-1} className="error-text">
            {errors.form ?? '请修正下面的字段后重试。'}
          </p>
        )}
        {fields.map((field, index) => (
          <Field
            key={field.name}
            label={field.label}
            hint={field.hint}
            error={errors[field.name]}
          >
            {(attrs) => {
              const props = {
                ...attrs,
                name: field.name,
                defaultValue: field.value ?? '',
                required: field.required,
                'data-autofocus': index === 0 ? true : undefined,
              };
              return field.type === 'textarea' ? (
                <Textarea {...props} />
              ) : field.type === 'select' ? (
                <Select {...props}>
                  {field.options?.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </Select>
              ) : (
                <TextInput
                  {...props}
                  type={field.type ?? 'text'}
                  min={field.min}
                  step={field.step}
                />
              );
            }}
          </Field>
        ))}
        {extra}
      </form>
    </Dialog>
  );
}
