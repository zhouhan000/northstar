import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useWorkspace } from '@/ui/workspace';
import { useStore } from '@/store';
import { Button, Sheet } from '@/ui/primitives';
import { funnel, stages } from '@/domain/selectors/pathways';
import type { Entity } from '@/domain/types';
import { Edit, Delete, choose, text, refs } from './Editor';
const formats = {
  online: '线上',
  onsite: '现场',
  phone: '电话',
  other: '其他',
};
const results = {
  pending: '待反馈',
  pass: '通过',
  fail: '未通过',
  unknown: '未知',
};
function ApplicationForm({ row }: { row?: Entity<'applications'> }) {
  const { store } = useWorkspace(),
    roles = useStore(store, (s) => s.data.roles);
  return (
    <Edit
      collection="applications"
      label="投递"
      row={row}
      fields={[
        text('company', '公司', true),
        text('roleTitle', '岗位名称', true),
        choose('roleId', '关联岗位', refs(roles)),
        choose('status', '投递状态', stages, 'planned'),
        text('city', '城市'),
        text('channel', '渠道'),
        text('appliedOn', '投递日期', false, 'date'),
        text('deadline', '截止日期', false, 'date'),
        text('url', '投递链接', false, 'url'),
        text('notes', '备注', false, 'textarea'),
      ]}
    />
  );
}
function Interview({ row, id }: { row?: Entity<'interviews'>; id: string }) {
  const { store } = useWorkspace(),
    apps = useStore(store, (s) => s.data.applications);
  return (
    <Edit
      collection="interviews"
      label="面试"
      row={row}
      after={() => {
        if (
          row &&
          store.getState().data.interviews.find((x) => x.id === row.id)
            ?.applicationId !== id
        ) {
          requestAnimationFrame(() =>
            document.querySelector<HTMLElement>('dialog[open] h2')?.focus(),
          );
        }
      }}
      fields={[
        choose(
          'applicationId',
          '关联投递',
          Object.fromEntries(
            apps.map((a) => [a.id, a.company + ' · ' + a.roleTitle]),
          ),
          id,
        ),
        text('date', '面试日期', true, 'date'),
        text('round', '轮次', true),
        choose('format', '形式', formats, 'online'),
        text('questions', '被问问题', false, 'textarea'),
        text('reflection', '复盘', false, 'textarea'),
        choose('result', '结果', results, 'pending'),
      ]}
    />
  );
}
export function Applications() {
  const { store } = useWorkspace(),
    d = useStore(store, (s) => s.data);
  const [filter, set] = useState(''),
    [q, search] = useSearchParams();
  const app = d.applications.find((a) => a.id === q.get('application')),
    list = d.applications.filter((a) => !filter || a.status === filter),
    interviews = d.interviews.filter((i) => i.applicationId === app?.id);
  const close = () => search({}, { replace: true });
  return (
    <section className="stack">
      <div className="section-heading">
        <h2>投递台账</h2>
        <ApplicationForm />
      </div>
      <div className="actions">
        {[
          { label: '全部', status: '', count: d.applications.length },
          ...funnel(d),
        ].map((s) => (
          <Button
            key={s.status}
            aria-pressed={filter === s.status}
            variant={filter === s.status ? 'primary' : 'text'}
            onClick={() => set(s.status)}
          >
            {s.label} {s.count}
          </Button>
        ))}
      </div>
      {!list.length && (
        <p>
          {filter
            ? '该状态下还没有投递。'
            : '尚未登记投递。添加投递后可跟进面试与截止日期。'}
        </p>
      )}
      <ul className="record-list">
        {list.map((a) => (
          <li key={a.id}>
            <div>
              <Button
                variant="text"
                onClick={() => search({ application: a.id })}
              >
                {a.company} · {a.roleTitle}
              </Button>
              <p className="small muted">
                {stages[a.status]} ·{' '}
                {a.deadline ? a.deadline + ' 截止' : '未设置截止日'}
              </p>
            </div>
            <ApplicationForm row={a} />
          </li>
        ))}
      </ul>
      {app && (
        <Sheet title={app.company + ' · ' + app.roleTitle} onClose={close}>
          <div className="stack">
            <p>
              {[
                stages[app.status],
                app.city,
                app.channel,
                app.appliedOn && app.appliedOn + ' 投递',
                app.deadline && app.deadline + ' 截止',
              ]
                .filter(Boolean)
                .join(' · ')}
            </p>
            {app.url && (
              <a href={app.url} target="_blank" rel="noreferrer">
                打开投递链接
              </a>
            )}
            <p className="preserve-lines">{app.notes}</p>
            <div className="actions">
              <ApplicationForm row={app} />
              <Delete
                collection="applications"
                row={app}
                label={app.company}
                after={close}
              />
            </div>
            <div className="section-heading">
              <h3>面试记录</h3>
              <Interview id={app.id} />
            </div>
            {!interviews.length && <p>尚无面试记录。</p>}
            <ul className="record-list">
              {interviews.map((i) => (
                <li className="stack" key={i.id}>
                  <strong>
                    {i.date} · {i.round} · {formats[i.format]} ·{' '}
                    {results[i.result]}
                  </strong>
                  {i.questions && (
                    <p className="preserve-lines">问题：{i.questions}</p>
                  )}
                  {i.reflection && (
                    <p className="preserve-lines">复盘：{i.reflection}</p>
                  )}
                  <div className="actions">
                    <Interview row={i} id={app.id} />
                    <Delete
                      collection="interviews"
                      row={i}
                      label={i.round}
                      after={close}
                    />
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </Sheet>
      )}
    </section>
  );
}
