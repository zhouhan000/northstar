import { useState, useId } from 'react';
import {
  Link,
  NavLink,
  useParams,
  useNavigate,
  useLocation,
} from 'react-router-dom';
import { useWorkspace } from '@/ui/workspace';
import { Button, Dialog, Numeral, Select, Segmented } from '@/ui/primitives';
import { PageHeader } from '@/ui/layout/PageHeader';
import { useStore } from '@/store';
import type { Entity } from '@/domain/types';
import { roleMatch, learningTask } from '@/domain/selectors/pathways';
import { filterSkills } from '@/domain/selectors/evidence';
import {
  changeRequirement,
  createTaskFromGap,
  saveSkill,
} from '@/store/commands/pathways';
import { RecordEditor } from '@/ui/RecordEditor';
import { OutcomeEditor } from '@/features/projects/forms/ProjectEditors';
import { taskPath } from '@/features/tasks';
import { Edit, Delete, text, choose } from './Editor';
import { Applications } from './Applications';
import './pathways.css';

const categories = {
  language: '编程语言',
  cs: '计算机基础',
  backend: '后端',
  data: '数据',
  tools: '工具',
  ai: '人工智能',
  other: '其他',
};
const importance = { must: '必需', important: '重要', bonus: '加分' };
const levels = {
  '1': '1 了解',
  '2': '2 能参考资料使用',
  '3': '3 能独立完成项目',
  '4': '4 能讲解并处理边界情况',
};
function SkillForm({ row }: { row?: Entity<'skills'> }) {
  const ratings: Record<string, string> = { '0': '0 不会', ...levels };
  const field = choose('selfLevel', '自评等级', ratings);
  if (row?.selfLevel == null)
    field.options = [{ value: '', label: '未评估' }, ...field.options!];
  return (
    <Edit
      collection="skills"
      label="技能"
      row={row}
      fields={[
        text('name', '技能名称', true),
        choose('category', '分类', categories, 'other'),
        field,
        text('note', '自评变更备注'),
      ]}
      command={(v) =>
        saveSkill(
          {
            name: v.name!,
            category: v.category as Entity<'skills'>['category'],
            selfLevel: v.selfLevel ? Number(v.selfLevel) : null,
          },
          row?.id,
          v.note,
        )
      }
    />
  );
}
function Scale({ value, level }: { value: number | null; level: number }) {
  const id = useId();
  return (
    <span className="skill-scale">
      <svg width="104" height="24" aria-hidden="true">
        <defs>
          <pattern id={id} width="4" height="4" patternUnits="userSpaceOnUse">
            <path d="M0 4L4 0" stroke="var(--ochre)" />
          </pattern>
        </defs>
        <path d="M8 12H96" stroke="var(--edge)" />
        <rect x="8" y="8" width={22 * level} height="8" fill="var(--forest)" />
        {value !== null && value > level && (
          <rect
            x={8 + 22 * level}
            y="8"
            width={22 * (value - level)}
            height="8"
            fill={'url(#' + id + ')'}
          />
        )}
        {[0, 1, 2, 3, 4].map((i) => (
          <path key={i} d={'M' + (8 + 22 * i) + ' 6v12'} stroke="var(--ink)" />
        ))}
        {value !== null && (
          <circle
            cx={8 + 22 * value}
            cy="12"
            r="5"
            stroke="var(--ink)"
            strokeWidth="2"
            fill="var(--paper)"
          />
        )}
      </svg>
    </span>
  );
}
function Skills() {
  const [category, setCategory] = useState('');
  const [status, setStatus] = useState('全部');

  const { store } = useWorkspace(),
    d = useStore(store, (s) => s.data);
  const rows = filterSkills(d, category, status);
  const [editor, set] = useState<{
    skillId: string;
    outcome?: Entity<'outcomes'>;
  }>();
  return (
    <section className="stack">
      <div className="section-heading">
        <h2>技能证据矩阵</h2>
        <SkillForm />
      </div>
      <p className="muted">
        自评由你填写。证据取佐证成果中最高的声明等级，展开技能可核对来源。
      </p>
      {!d.skills.length && <p>先添加一项技能，再用成果记录它的实际应用。</p>}
      <p className="small muted">
        实心条代表证据等级，空心圆代表自评等级，斜纹表示自评高于证据的部分。
      </p>
      <div className="actions">
        <Segmented
          label="证据状态"
          name="skill-evidence"
          value={status}
          onChange={setStatus}
          options={['全部', '仅自评待补证据', '已有证据', '未评估'].map(
            (value) => ({ value, label: value }),
          )}
        />
        <Select
          aria-label="技能分类"
          value={category}
          onChange={(e) => setCategory(e.target.value)}
        >
          <option value="">全部分类</option>
          {Object.entries(categories).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </Select>
      </div>
      {d.skills.length > 0 && !rows.length && <p>没有符合筛选条件的技能。</p>}
      {rows.map(({ s, e }) => {
        return (
          <details className="skill-row" key={s.id}>
            <summary>
              <span className="skill-title">
                {s.name} · {categories[s.category]}
              </span>
              <span>
                自评 {s.selfLevel ?? '未评估'} · 证据 {e.level}
              </span>
              {s.selfLevel === null && e.level === 0 ? (
                <span aria-hidden="true" />
              ) : (
                <Scale value={s.selfLevel} level={e.level} />
              )}
              <span>
                {e.outcomes.length} 条成果{' '}
                {e.onlySelf && <strong className="self-only">仅自评</strong>}
              </span>
            </summary>
            <div className="actions">
              <SkillForm row={s} />
              <Button
                variant="secondary"
                onClick={() => set({ skillId: s.id })}
              >
                添加成果
              </Button>
              <Delete collection="skills" row={s} label={s.name} />
            </div>
            <ul className="record-list">
              {e.outcomes.map((o) => (
                <li key={o.id}>
                  <div>
                    {o.title} · {o.date} · 等级{' '}
                    {o.skillClaims.find((x) => x.skillId === s.id)?.level}
                  </div>
                  <div className="actions">
                    <Button
                      variant="text"
                      onClick={() => set({ skillId: s.id, outcome: o })}
                    >
                      编辑成果
                    </Button>
                    <Delete collection="outcomes" row={o} label={o.title} />
                  </div>
                </li>
              ))}
            </ul>
            {d.skillChanges
              .filter((c) => c.skillId === s.id)
              .reverse()
              .map((c) => (
                <p className="small muted" key={c.id}>
                  {c.date} 自评 {c.from ?? '未评估'} → {c.to} {c.note}
                </p>
              ))}
          </details>
        );
      })}
      {editor && <OutcomeEditor {...editor} onClose={() => set(undefined)} />}
    </section>
  );
}
type Role = Entity<'roles'>;
type Req = Role['requirements'][number];
function RoleForm({ row }: { row?: Role }) {
  return (
    <Edit
      collection="roles"
      label="岗位"
      row={row}
      fields={[
        text('name', '岗位名称', true),
        text('description', '说明', false, 'textarea'),
        choose('status', '状态', { watching: '关注中', later: '暂缓' }),
      ]}
      command={(v) => (d, c) => {
        const fields = {
          name: v.name!,
          description: v.description,
          status: v.status as Role['status'],
        };
        return (
          row
            ? updateEntity('roles', row.id, fields)
            : createEntity('roles', { ...fields, requirements: [] })
        )(d, c);
      }}
    />
  );
}
import { createEntity, updateEntity } from '@/store/commands';
function Requirements({ role }: { role: Role }) {
  const { store, notify } = useWorkspace(),
    d = useStore(store, (s) => s.data);
  const [edit, set] = useState<Req | null>(),
    [del, remove] = useState<Req>();
  return (
    <section className="stack">
      <div className="section-heading">
        <h3>技能要求</h3>
        {d.skills.length ? (
          <Button variant="secondary" onClick={() => set(null)}>
            录入岗位要求
          </Button>
        ) : (
          <Link className="record-back" to="/career/skills">
            先添加技能
          </Link>
        )}
      </div>
      <ul className="record-list">
        {role.requirements.map((q) => (
          <li key={q.id}>
            <div>
              {d.skills.find((s) => s.id === q.skillId)?.name} · 等级{' '}
              {q.requiredLevel} · {importance[q.importance]}
              <p className="small muted">
                {q.origin === 'seed'
                  ? '通用起点，非实时数据。请用真实 JD 替换。'
                  : q.sourceNote}
              </p>
            </div>
            <div className="actions">
              <Button variant="text" onClick={() => set(q)}>
                编辑要求
              </Button>
              <Button variant="text" onClick={() => remove(q)}>
                删除要求
              </Button>
            </div>
          </li>
        ))}
      </ul>
      {edit !== undefined && (
        <RecordEditor
          title={edit ? '编辑要求' : '录入岗位要求'}
          onClose={() => set(undefined)}
          fields={[
            {
              name: 'skillId',
              label: '技能',
              type: 'select',
              required: true,
              value: edit?.skillId,
              options: d.skills.map((s) => ({ value: s.id, label: s.name })),
            },
            choose(
              'level',
              '要求等级',
              levels,
              String(edit?.requiredLevel ?? 1),
            ),
            choose(
              'importance',
              '重要性',
              importance,
              edit?.importance ?? 'must',
            ),
            { ...text('sourceNote', '来源备注'), value: edit?.sourceNote },
          ]}
          validate={(v) => {
            const errors: Record<string, string> = {};
            if (
              role.requirements.some(
                (q) => q.skillId === v.skillId && q.id !== edit?.id,
              )
            )
              errors.skillId = '该岗位已有此技能要求。';
            return errors;
          }}
          command={(v) =>
            changeRequirement(
              role.id,
              {
                skillId: v.skillId!,
                requiredLevel: Number(v.level),
                importance: v.importance as Req['importance'],
                sourceNote: v.sourceNote,
              },
              edit?.id,
            )
          }
        />
      )}
      {del && (
        <Dialog
          title="删除要求"
          onClose={() => remove(undefined)}
          footer={
            <>
              <Button
                variant="secondary"
                data-autofocus
                onClick={() => remove(undefined)}
              >
                取消
              </Button>
              <Button
                variant="confirm-danger"
                onClick={() => {
                  const result = store.dispatch(
                    changeRequirement(role.id, undefined, del.id),
                  );
                  if (result.kind === 'ok') {
                    const undo = store.getState().undo;
                    remove(undefined);
                    notify(
                      '已删除岗位要求。',
                      <Button
                        variant="text"
                        onClick={() =>
                          notify(
                            undo &&
                              store.getState().undo === undo &&
                              store.undo().kind === 'ok'
                              ? '已撤销删除。'
                              : '无法撤销，请检查当前岗位。',
                          )
                        }
                      >
                        撤销
                      </Button>,
                      true,
                    );
                  } else notify('删除未完成。');
                }}
              >
                确认删除
              </Button>
            </>
          }
        >
          该要求将从匹配计算中移除。技能与成果保留。
        </Dialog>
      )}
    </section>
  );
}
function Match({ role, detail }: { role: Role; detail: boolean }) {
  const { store, notify } = useWorkspace(),
    d = useStore(store, (s) => s.data),
    navigate = useNavigate();
  const m = roleMatch(d, role);
  function learn(id: string) {
    const prior = learningTask(d, id);
    const result = prior ? undefined : store.dispatch(createTaskFromGap(id));
    const task =
      prior ?? (result?.kind === 'ok' ? result.data.tasks.at(-1) : undefined);
    notify(
      prior
        ? '已有未完成的学习任务，已定位。'
        : task
          ? '已添加学习任务。'
          : '未能创建任务。',
    );
    if (task) navigate(taskPath(task.id));
  }
  return (
    <section className="stack path-section">
      <div className="section-heading">
        <h2>{role.name}</h2>
        <div className="actions">
          {role.status === 'later' && '暂缓'}
          <RoleForm row={role} />
          <Delete
            collection="roles"
            row={role}
            label={role.name}
            after={() => navigate('/career')}
          />
        </div>
      </div>
      {role.description && <p className="prose">{role.description}</p>}
      {(role.status === 'watching' || detail) &&
        (m.evidence === null ? (
          <p>要求不足，暂不计算。至少录入 3 条岗位要求。</p>
        ) : (
          <>
            <div className="record-summary">
              <Numeral value={m.evidence} unit="%" description="证据匹配" />
              <Numeral value={m.self!} unit="%" description="自评匹配" />
            </div>
            <p className="muted">
              基于 {m.items.length} 条要求、{m.count}{' '}
              条成果。必需、重要、加分的权重依次为 3、2、1。
            </p>
            <h3>技能缺口</h3>
            {!m.gaps.length && <p>目前的成果证据已覆盖全部要求。</p>}
            <ul className="record-list">
              {m.gaps.slice(0, detail ? undefined : 5).map((g) => (
                <li key={g.id}>
                  <div>
                    <strong>{g.name}</strong> · {importance[g.importance]}
                    <p className="small muted">
                      要求 {g.requiredLevel} · 证据 {g.level}
                    </p>
                  </div>
                  <Button variant="secondary" onClick={() => learn(g.skillId)}>
                    {learningTask(d, g.skillId)
                      ? '定位已有学习任务'
                      : '创建学习任务'}
                  </Button>
                </li>
              ))}
            </ul>
          </>
        ))}
      {detail ? (
        <Requirements role={role} />
      ) : (
        <Link
          className="record-back"
          to={'/career/roles/' + encodeURIComponent(role.id)}
        >
          {m.evidence === null ? '录入岗位要求' : '查看全部要求'}
        </Link>
      )}
    </section>
  );
}
export function Career() {
  const { store } = useWorkspace(),
    roles = useStore(store, (s) => s.data.roles);
  const { roleId } = useParams(),
    { pathname } = useLocation();
  const list = roleId ? roles.filter((r) => r.id === roleId) : roles;
  return (
    <>
      <PageHeader
        title="Career"
        titleLanguage="en"
        summary="按岗位要求核对已有成果，找出下一项学习任务。"
      />
      <nav className="actions path-nav" aria-label="实习准备">
        <NavLink end to="/career">
          岗位匹配
        </NavLink>
        <NavLink to="/career/skills">技能证据</NavLink>
        <NavLink to="/career/applications">投递与面试</NavLink>
      </nav>
      <div className="stack module-content">
        {pathname.endsWith('/skills') ? (
          <Skills />
        ) : pathname.endsWith('/applications') ? (
          <Applications />
        ) : (
          <>
            {!roleId && (
              <div className="section-heading">
                <h2>目标岗位</h2>
                <RoleForm />
              </div>
            )}
            {!list.length && (
              <p>
                {roleId
                  ? '岗位已不存在。'
                  : '还没有目标岗位。添加岗位后，按真实招聘说明录入要求。'}
              </p>
            )}
            {list.map((r) => (
              <Match role={r} key={r.id} detail={!!roleId} />
            ))}
          </>
        )}
      </div>
    </>
  );
}
