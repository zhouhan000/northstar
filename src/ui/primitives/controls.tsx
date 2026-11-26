import {
  useId,
  type ComponentPropsWithRef,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from 'react';

type Variant = 'primary' | 'secondary' | 'text' | 'danger' | 'confirm-danger';

export function Button({
  variant = 'primary',
  disabledReason,
  className = '',
  type = 'button',
  ...props
}: ComponentPropsWithRef<'button'> & {
  variant?: Variant;
  disabledReason?: string;
}) {
  const hintId = useId();
  const describedBy =
    [props['aria-describedby'], disabledReason && hintId]
      .filter(Boolean)
      .join(' ') || undefined;
  const button = (
    <button
      {...props}
      type={type}
      className={`button button--${variant} ${className}`}
      aria-describedby={describedBy}
      disabled={props.disabled || !!disabledReason}
    />
  );
  return disabledReason ? (
    <span className="button-with-hint">
      {button}
      <span id={hintId} className="small muted">
        {disabledReason}
      </span>
    </span>
  ) : (
    button
  );
}

type FieldAttributes = {
  id: string;
  'aria-describedby'?: string;
  'aria-invalid'?: true;
};

export function Field({
  label,
  hint,
  error,
  announceError = false,
  children,
}: {
  label: ReactNode;
  hint?: ReactNode;
  error?: string;
  announceError?: boolean;
  children: (attrs: FieldAttributes) => ReactNode;
}) {
  const id = useId();
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {children({
        id,
        'aria-describedby':
          [hint && hintId, error && errorId].filter(Boolean).join(' ') ||
          undefined,
        'aria-invalid': error ? true : undefined,
      })}
      {hint && (
        <p id={hintId} className="small muted">
          {hint}
        </p>
      )}
      {error && (
        <p
          id={errorId}
          className="small error-text"
          role={announceError ? 'alert' : undefined}
        >
          <span aria-hidden="true">! </span>
          {error}
        </p>
      )}
    </div>
  );
}

export function TextInput({
  className = '',
  ...props
}: ComponentPropsWithRef<'input'>) {
  return <input {...props} className={`control ${className}`} />;
}

export function DateInput(
  props: Omit<InputHTMLAttributes<HTMLInputElement>, 'type'>,
) {
  return <TextInput {...props} type="date" />;
}

export function Select({
  className = '',
  ...props
}: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...props} className={`control ${className}`} />;
}

export function Textarea({
  className = '',
  rows = 3,
  ...props
}: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea {...props} rows={rows} className={`control ${className}`} />;
}

export function Checkbox({
  children,
  className = '',
  disabledReason,
  ...props
}: Omit<InputHTMLAttributes<HTMLInputElement>, 'type' | 'children'> & {
  children: ReactNode;
  disabledReason?: string;
}) {
  const reasonId = useId();
  return (
    <div>
      <label className={`checkbox ${className}`}>
        <input
          {...props}
          type="checkbox"
          disabled={props.disabled || !!disabledReason}
          aria-describedby={
            disabledReason ? reasonId : props['aria-describedby']
          }
        />
        <span>{children}</span>
      </label>
      {disabledReason && (
        <p id={reasonId} className="small muted">
          {disabledReason}
        </p>
      )}
    </div>
  );
}

export function Segmented<T extends string>({
  label,
  name,
  options,
  value,
  onChange,
  disabledReason,
}: {
  label: string;
  name: string;
  options: ReadonlyArray<{ value: T; label: string }>;
  value: T;
  onChange: (value: T) => void;
  disabledReason?: string;
}) {
  const labelId = useId();
  return (
    <fieldset
      role="radiogroup"
      aria-labelledby={labelId}
      aria-describedby={disabledReason ? `${labelId}-disabled` : undefined}
      disabled={!!disabledReason}
      className="segments"
    >
      <legend id={labelId}>{label}</legend>
      <div className="segments__options">
        {options.map((option) => (
          <label key={option.value}>
            <input
              className="sr-only"
              type="radio"
              name={name}
              value={option.value}
              checked={value === option.value}
              onChange={() => onChange(option.value)}
            />
            <span>{option.label}</span>
          </label>
        ))}
      </div>
      {disabledReason && (
        <p id={`${labelId}-disabled`} className="small muted">
          {disabledReason}
        </p>
      )}
    </fieldset>
  );
}
