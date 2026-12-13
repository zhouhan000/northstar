import { useState, type ReactNode } from 'react';
import type { Collection, Entity, EntityFields } from '@/domain/types';
import { createEntity, updateEntity, type DataCommand } from '@/store/commands';
import { useStore } from '@/store';
import { useWorkspace } from '@/ui/workspace';
import { Button, Checkbox, Dialog } from '@/ui/primitives';
import { RecordEditor, type EditorField } from '@/ui/RecordEditor';
import { useRecordActions } from '@/ui/recordActions';
import { impactText } from '@/domain/selectors/pathways';

export const text = (
  name: string,
  label: string,
  required = false,
  type: EditorField['type'] = 'text',
): EditorField => ({ name, label, required, type });
export const choose = (
  name: string,
  label: string,
  labels: Record<string, string>,
  value?: string,
): EditorField => ({
  name,
  label,
  value,
  type: 'select',
  options: Object.entries(labels).map(([value, label]) => ({ value, label })),
});
export const refs = (items: { name: string; id: string }[]) =>
  Object.fromEntries([['', '不关联'], ...items.map((i) => [i.id, i.name])]);
export function Edit<K extends Collection>({
  collection,
  row,
  label,
  fields,
  command,
  validate,
  after,
  children,
}: {
  collection: K;
  row?: Entity<K>;
  label: string;
  fields: EditorField[];
  command?: (v: Record<string, string>) => DataCommand;
  validate?: (v: Record<string, string>) => Record<string, string>;
  after?: () => void;
  children?: ReactNode;
}) {
  const [open, set] = useState(false);
  const title = (row ? '编辑' : '添加') + label;
  return (
    <>
      <Button variant={row ? 'text' : 'secondary'} onClick={() => set(true)}>
        {children ?? title}
      </Button>
      {open && (
        <RecordEditor
          title={title}
          fields={fields.map((f) => ({
            ...f,
            value:
              row && f.name in row
                ? (row as Record<string, string | number | null>)[f.name]
                : f.value,
          }))}
          onClose={() => set(false)}
          onSaved={after}
          validate={validate}
          command={
            command ??
            ((values) => {
              // Only declared form fields enter the strict entity schema.
              const patch = Object.fromEntries(
                fields.map((f) => [
                  f.name,
                  !values[f.name]
                    ? undefined
                    : f.type === 'number'
                      ? Number(values[f.name])
                      : values[f.name],
                ]),
              ) as EntityFields<K>;
              return row
                ? updateEntity(collection, row.id, patch)
                : createEntity(collection, patch);
            })
          }
        />
      )}
    </>
  );
}
export function Delete({
  collection,
  row,
  label,
  after,
}: {
  collection: Collection;
  row: { id: string };
  label: string;
  after?: () => void;
}) {
  const { store } = useWorkspace(),
    d = useStore(store, (s) => s.data);
  const [open, set] = useState(false),
    [tasks, setTasks] = useState(false);
  const { remove } = useRecordActions();
  function close() {
    set(false);
    setTasks(false);
  }
  return (
    <>
      <Button variant="text" onClick={() => set(true)}>
        删除
      </Button>
      {open && (
        <Dialog
          title="确认删除"
          onClose={close}
          footer={
            <>
              <Button variant="secondary" data-autofocus onClick={close}>
                取消
              </Button>
              <Button
                variant="confirm-danger"
                onClick={() => {
                  if (
                    remove(
                      collection,
                      row.id,
                      label,
                      tasks,
                      collection === 'skills',
                    )
                  ) {
                    close();
                    after?.();
                  }
                }}
              >
                确认删除
              </Button>
            </>
          }
        >
          <p>
            删除《{label}》？{impactText(d, collection, row.id, tasks)}
          </p>
          {collection === 'skills' &&
            d.tasks.some((t) => t.skillIds.includes(row.id)) && (
              <Checkbox
                checked={tasks}
                onChange={(e) => setTasks(e.target.checked)}
              >
                同时删除关联任务
              </Checkbox>
            )}
        </Dialog>
      )}
    </>
  );
}
