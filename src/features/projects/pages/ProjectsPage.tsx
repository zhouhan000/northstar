import { useState } from 'react';
import {
  Link,
  useNavigate,
  useParams,
  useSearchParams,
} from 'react-router-dom';
import type { Entity, Task } from '@/domain/types';
import {
  projectProgress,
  projectsModel,
  PROJECT_KIND_LABELS,
  PROJECT_STATUS_LABELS,
} from '@/domain/selectors/projects';
import { skillEvidenceLevel } from '@/domain/selectors/evidence';
import { TaskForm, taskPath, useTaskActions } from '@/features/tasks';
import { saveMilestone, updateEntity, useStore } from '@/store';
import { PageHeader } from '@/ui/layout/PageHeader';
import {
  Button,
  Checkbox,
  EmptyState,
  Field,
  Ledger,
  Segmented,
  Select,
  Tag,
} from '@/ui/primitives';
import { RecordEditor } from '@/ui/RecordEditor';
import { RemovalDialog, useRecordActions } from '@/ui/recordActions';
import { useWorkspace } from '@/ui/workspace';
import {
  MilestoneEditor,
  OutcomeEditor,
  ProjectEditor,
  OUTCOME_KIND_LABELS,
} from '../forms/ProjectEditors';

export function ProjectsPage() {
  const { store } = useWorkspace();
  const data = useStore(store, (s) => s.data);
  const [status, setStatus] = useState<Entity<'projects'>['status'] | 'all'>(
    'all',
  );
  const [editing, setEditing] = useState<Entity<'projects'> | true>();
  const [removing, setRemoving] = useState<Entity<'projects'>>();
  const rows = projectsModel(data, status);
  return (
    <>
      <PageHeader
        title="Projects"
        summary={`${data.projects.length} 个项目；用里程碑、任务与成果记录推进。`}
        action={<Button onClick={() => setEditing(true)}>添加项目</Button>}
      />
      <div className="stack module-content">
        <div className="record-filter">
          <Field label="筛选项目状态">
            {(attrs) => (
              <Select
                {...attrs}
                value={status}
                onChange={(e) => setStatus(e.target.value as typeof status)}
              >
                <option value="all">全部状态</option>
                {Object.entries(PROJECT_STATUS_LABELS).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </Select>
            )}
          </Field>
        </div>
        {rows.length ? (
          <Ledger
            label="项目台账"
            columns={[
              { title: '项目' },
              { title: '状态与类型' },
              { title: '技术栈' },
              { title: '下一里程碑' },
              { title: '最近活动' },
              { title: '操作' },
            ]}
            rows={rows.map((row) => ({
              key: row.project.id,
              cells: [
                <Link to={`/projects/${encodeURIComponent(row.project.id)}`}>
                  {row.project.name}
                </Link>,
                <div>
                  <Tag
                    tone={
                      row.project.status === 'shipped'
                        ? 'completed'
                        : row.project.status === 'paused'
                          ? 'blocked'
                          : 'ongoing'
                    }
                  >
                    {PROJECT_STATUS_LABELS[row.project.status]}
                  </Tag>
                  <p className="small muted">
                    {PROJECT_KIND_LABELS[row.project.kind]}
                  </p>
                </div>,
                row.project.stack.join('、') || '尚未填写',
                row.nextMilestone ? (
                  <span>
                    {row.nextMilestone.title}
                    <br />
                    {row.nextMilestone.dueDate ?? '未设日期'}
                  </span>
                ) : (
                  '尚无里程碑'
                ),
                row.recentActivity ?? '暂无活动',
                <div className="actions">
                  {row.project.repoUrl && (
                    <a
                      href={row.project.repoUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      仓库
                    </a>
                  )}
                  <Button
                    variant="text"
                    onClick={() => setEditing(row.project)}
                  >
                    编辑
                  </Button>
                  <Button
                    variant="text"
                    onClick={() => setRemoving(row.project)}
                  >
                    删除
                  </Button>
                </div>,
              ],
            }))}
          />
        ) : (
          <EmptyState
            action={
              <Button variant="secondary" onClick={() => setEditing(true)}>
                添加项目
              </Button>
            }
          >
            {data.projects.length
              ? '没有符合此状态的项目，可切换筛选条件。'
              : '还没有项目。添加一个项目，写下下一步动作。'}
          </EmptyState>
        )}
      </div>
      {editing && (
        <ProjectEditor
          project={editing === true ? undefined : editing}
          onClose={() => setEditing(undefined)}
        />
      )}
      {removing && (
        <RemovalDialog
          collection="projects"
          id={removing.id}
          label={removing.name}
          onClose={() => setRemoving(undefined)}
          onRemoved={() => {}}
        />
      )}
    </>
  );
}

export function ProjectPage() {
  const { projectId } = useParams();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const { store, notify } = useWorkspace();
  const data = useStore(store, (s) => s.data);
  const project = data.projects.find((p) => p.id === projectId);
  const progress = projectProgress(data, projectId ?? '');
  const [edit, setEdit] = useState(false);
  const [nextEdit, setNextEdit] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [milestone, setMilestone] = useState<Entity<'milestones'> | true>();
  const [removingMilestone, setRemovingMilestone] =
    useState<Entity<'milestones'>>();
  const [task, setTask] = useState<Task | true>();
  const [outcome, setOutcome] = useState<Entity<'outcomes'> | true>();
  const actions = useRecordActions();
  const taskActions = useTaskActions();
  const tab =
    params.get('tab') === 'tasks'
      ? 'tasks'
      : params.get('tab') === 'outcomes'
        ? 'outcomes'
        : 'milestones';
  function change(command: Parameters<typeof store.dispatch>[0]) {
    const result = store.dispatch(command);
    notify(
      result.kind === 'ok'
        ? '已更新项目记录。'
        : '无法更新项目记录，请检查关联数据。',
    );
  }
  if (!project)
    return (
      <>
        <PageHeader title="项目不存在" summary="项目可能已被删除。" />
        <Link to="/projects">返回项目列表</Link>
      </>
    );
  return (
    <>
      <Link className="record-back" to="/projects">
        返回项目列表
      </Link>
      <PageHeader
        title={project.name}
        summary={project.summary || '把下一步动作变成可追溯的交付。'}
        action={<Button onClick={() => setEdit(true)}>编辑项目</Button>}
      />
      <div className="stack module-content">
        <div className="record-summary">
          <Field label="项目状态">
            {(attrs) => (
              <Select
                {...attrs}
                value={project.status}
                onChange={(e) =>
                  change(
                    updateEntity('projects', project.id, {
                      status: e.target.value as Entity<'projects'>['status'],
                    }),
                  )
                }
              >
                {Object.entries(PROJECT_STATUS_LABELS).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <div>
            <p>
              {PROJECT_KIND_LABELS[project.kind]}；
              {project.stack.join('、') || '尚未填写技术栈'}
            </p>
            <p className="small muted">
              开始日期：{project.startedOn ?? '尚未填写'}；最近活动：
              {progress.recentActivity ?? '暂无活动'}
            </p>
            {project.repoUrl && (
              <a
                className="record-back"
                href={project.repoUrl}
                target="_blank"
                rel="noopener noreferrer"
              >
                打开 GitHub 仓库
              </a>
            )}
          </div>
        </div>
        <div className="section-heading">
          <div>
            <h2>下一步动作</h2>
            <p className="prose preserve-lines">
              {project.nextAction ||
                '尚未记录下一步动作。写下一件可以完成的事。'}
            </p>
          </div>
          <Button variant="text" onClick={() => setNextEdit(true)}>
            编辑下一步动作
          </Button>
        </div>
        <p>
          里程碑 {progress.milestoneCount.done} /{' '}
          {progress.milestoneCount.total}；任务 {progress.taskCount.done} /{' '}
          {progress.taskCount.total}
        </p>
        <Segmented
          label="项目记录"
          name="project-tabs"
          value={tab}
          options={[
            { value: 'milestones', label: '里程碑' },
            { value: 'tasks', label: '任务' },
            { value: 'outcomes', label: '成果' },
          ]}
          onChange={(value) => setParams({ tab: value })}
        />
        {tab === 'milestones' && (
          <section className="stack" aria-label="里程碑">
            <div className="section-heading">
              <h2>里程碑</h2>
              <Button variant="secondary" onClick={() => setMilestone(true)}>
                添加里程碑
              </Button>
            </div>
            {progress.milestones.length ? (
              <ul className="record-list">
                {progress.milestones.map((m) => (
                  <li key={m.id}>
                    <div>
                      <Checkbox
                        checked={m.status === 'done'}
                        onChange={(e) =>
                          change(
                            saveMilestone(
                              {
                                projectId: project.id,
                                title: m.title,
                                dueDate: m.dueDate,
                                status: e.target.checked ? 'done' : 'todo',
                              },
                              m.id,
                            ),
                          )
                        }
                      >
                        {m.title}
                      </Checkbox>
                      <p className="small muted">
                        目标 {m.dueDate ?? '未设日期'}；
                        {m.status === 'done'
                          ? `已完成 ${m.doneAt ?? '未记录时间'}`
                          : '待完成'}
                      </p>
                    </div>
                    <div className="actions">
                      <Button variant="text" onClick={() => setMilestone(m)}>
                        编辑
                      </Button>
                      <Button
                        variant="text"
                        onClick={() => setRemovingMilestone(m)}
                      >
                        删除
                      </Button>
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="muted">尚无里程碑。先定义一个可验收的交付节点。</p>
            )}
          </section>
        )}
        {tab === 'tasks' && (
          <section className="stack" aria-label="项目任务">
            <div className="section-heading">
              <h2>项目任务</h2>
              <Button variant="secondary" onClick={() => setTask(true)}>
                添加项目任务
              </Button>
            </div>
            {progress.tasks.length ? (
              progress.taskGroups.map((group) => (
                <section
                  className="stack"
                  key={group.id}
                  aria-label={group.title}
                >
                  <h3>{group.title}</h3>
                  {group.tasks.length ? (
                    <ul className="record-list">
                      {group.tasks.map((t) => (
                        <li key={t.id}>
                          <Checkbox
                            checked={t.status === 'done'}
                            onChange={(e) =>
                              taskActions.complete(t, e.target.checked)
                            }
                          >
                            {t.title}
                          </Checkbox>
                          <div className="actions">
                            <Link to={taskPath(t.id)}>查看任务</Link>
                            <Button variant="text" onClick={() => setTask(t)}>
                              编辑
                            </Button>
                            <Button
                              variant="text"
                              onClick={() =>
                                actions.remove('tasks', t.id, t.title)
                              }
                            >
                              删除
                            </Button>
                          </div>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="small muted">此里程碑尚无任务。</p>
                  )}
                </section>
              ))
            ) : (
              <p className="muted">
                还没有项目任务。添加一项开发动作，可关联到里程碑。
              </p>
            )}
          </section>
        )}
        {tab === 'outcomes' && (
          <section className="stack" aria-label="项目成果">
            <div className="section-heading">
              <h2>项目成果</h2>
              <Button variant="secondary" onClick={() => setOutcome(true)}>
                添加成果
              </Button>
            </div>
            {progress.outcomes.length ? (
              <ul className="record-list">
                {progress.outcomes.map((o) => (
                  <li className="stack" key={o.id}>
                    <div className="section-heading">
                      <h3>{o.title}</h3>
                      <span className="small muted">
                        {o.date}；{OUTCOME_KIND_LABELS[o.kind]}
                      </span>
                    </div>
                    {o.description && (
                      <p className="prose preserve-lines">{o.description}</p>
                    )}
                    {o.url && (
                      <a href={o.url} target="_blank" rel="noopener noreferrer">
                        查看成果链接
                      </a>
                    )}
                    {o.skillClaims.length ? (
                      <ul>
                        {o.skillClaims.map((c) => (
                          <li key={c.skillId}>
                            {data.skills.find((s) => s.id === c.skillId)
                              ?.name ?? '未知技能'}
                            ：此成果声明等级 {c.level}；全部成果证据等级{' '}
                            {skillEvidenceLevel(data, c.skillId)}
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="small muted">
                        未声明技能；不会增加证据等级。
                      </p>
                    )}
                    <div className="actions">
                      <Button variant="text" onClick={() => setOutcome(o)}>
                        编辑
                      </Button>
                      <Button
                        variant="text"
                        onClick={() =>
                          actions.remove('outcomes', o.id, o.title)
                        }
                      >
                        删除
                      </Button>
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyState
                action={
                  <Button variant="text" onClick={() => setOutcome(true)}>
                    添加成果
                  </Button>
                }
              >
                还没有成果记录。完成一件可展示的事后在这里登记，它会成为技能的证据。
              </EmptyState>
            )}
            <p className="small muted">
              证据取成果声明的最高等级，不使用技能自评。删除项目会保留成果与证据。
            </p>
          </section>
        )}
        <div className="record-danger">
          <Button variant="danger" onClick={() => setRemoving(true)}>
            删除项目
          </Button>
        </div>
      </div>
      {edit && (
        <ProjectEditor project={project} onClose={() => setEdit(false)} />
      )}
      {nextEdit && (
        <RecordEditor
          title="编辑下一步动作"
          fields={[
            {
              name: 'nextAction',
              label: '下一步动作',
              type: 'textarea',
              value: project.nextAction,
            },
          ]}
          command={(v) =>
            updateEntity('projects', project.id, {
              nextAction: v.nextAction || undefined,
            })
          }
          onClose={() => setNextEdit(false)}
        />
      )}
      {removing && (
        <RemovalDialog
          collection="projects"
          id={project.id}
          label={project.name}
          onClose={() => setRemoving(false)}
          onRemoved={() => navigate('/projects')}
        />
      )}
      {milestone && (
        <MilestoneEditor
          projectId={project.id}
          milestone={milestone === true ? undefined : milestone}
          onClose={() => setMilestone(undefined)}
        />
      )}
      {removingMilestone && (
        <RemovalDialog
          collection="milestones"
          id={removingMilestone.id}
          label={removingMilestone.title}
          onClose={() => setRemovingMilestone(undefined)}
          onRemoved={() => {}}
        />
      )}
      {task && (
        <TaskForm
          task={task === true ? undefined : task}
          defaults={{ projectId: project.id }}
          onClose={() => setTask(undefined)}
        />
      )}
      {outcome && (
        <OutcomeEditor
          projectId={project.id}
          outcome={outcome === true ? undefined : outcome}
          onClose={() => setOutcome(undefined)}
        />
      )}
      {taskActions.timeDialog}
    </>
  );
}
