import { useRef, useState } from 'react';
import { pickChoice } from '@/domain/selectors/choice';
import { Button } from '@/ui/primitives';

export function ChoicePicker() {
  const [options, setOptions] = useState(['', '']);
  const [result, setResult] = useState<string | null>();
  const form = useRef<HTMLFormElement>(null);

  function update(next: string[]) {
    setOptions(next);
    setResult(undefined);
  }

  return (
    <details className="task-details focus-break">
      <summary>帮我选 · 二选一 / 多选一</summary>
      <form
        className="stack"
        ref={form}
        onSubmit={(event) => {
          event.preventDefault();
          setResult(pickChoice(options));
        }}
      >
        <p className="small muted">每次随机选一个，空白和重复项不计入。</p>
        {options.map((value, index) => (
          <div className="choice-row" key={index}>
            <input
              className="control"
              aria-label={`选项 ${index + 1}`}
              placeholder={`选项 ${index + 1}`}
              value={value}
              onChange={(event) => {
                const next = [...options];
                next[index] = event.target.value;
                update(next);
              }}
            />
            {options.length > 2 && (
              <Button
                variant="text"
                aria-label={`移除选项 ${index + 1}`}
                onClick={() => update(options.filter((_, i) => i !== index))}
              >
                移除
              </Button>
            )}
          </div>
        ))}
        <div className="actions">
          <Button type="submit">{result ? '再选一次' : '帮我选'}</Button>
          <Button
            variant="secondary"
            onClick={() => {
              update([...options, '']);
              requestAnimationFrame(() =>
                form.current
                  ?.querySelectorAll('input')
                  [options.length]?.focus(),
              );
            }}
          >
            ＋ 添加选项
          </Button>
          <Button
            variant="text"
            onClick={() => {
              update(['', '']);
              form.current?.querySelector('input')?.focus();
            }}
          >
            清空
          </Button>
        </div>
        <output className="choice-result" aria-live="polite">
          {result === null
            ? '请填写至少两个不同的选项。'
            : result && (
                <>
                  就选 <strong>{result}</strong>
                </>
              )}
        </output>
      </form>
    </details>
  );
}
