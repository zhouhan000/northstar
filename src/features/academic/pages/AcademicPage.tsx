import { useState } from 'react';
import {
  Link,
  useNavigate,
  useParams,
  useSearchParams,
} from 'react-router-dom';
import type { Entity, Task } from '@/domain/types';
import {
  academicModel,
  courseProgress,
  MASTERY_LABELS,
} from '@/domain/selectors/academic';
import { formatCountdown } from '@/domain/dates';
import { TaskForm, taskPath, useTaskActions } from '@/features/tasks';
import {
  addReviewTasks,
  reviewMistake,
  updateEntity,
  useStore,
  useToday,
} from '@/store';
import { PageHeader } from '@/ui/layout/PageHeader';
import {
  Banner,
  Button,
  Checkbox,
  EmptyState,
  Field,
  Ledger,
  Select,
  Segmented,
  Textarea,
} from '@/ui/primitives';
import { RemovalDialog, useRecordActions } from '@/ui/recordActions';
import { useWorkspace } from '@/ui/workspace';
import {
  CourseEditor,
  KnowledgeEditor,
  MistakeEditor,
  CAUSE_LABELS,
} from '../forms/AcademicEditors';

export function AcademicPage() {
  const { store, notify } = useWorkspace();
  const data = useStore(store, (s) => s.data);
  const today = useToday(data.settings.timezone);
  const auto = academicModel(data, today, false).exam.active;
  const [view, setView] = useState<{ auto: boolean; value: boolean }>();
  const examView = view?.auto === auto ? view.value : auto;
  const model = academicModel(data, today, examView);
  const [editing, setEditing] = useState<Entity<'courses'> | true>();
  const [removing, setRemoving] = useState<Entity<'courses'>>();
  return (
    <>
      <PageHeader
        title="Academic"
        summary={`${data.courses.length} 门课程；${model.exam.next ? `下一场考试${model.exam.next.days === 0 ? '今天' : `${model.exam.next.days} 天后`}` : '尚未设置未来考试日期'}`}
        action={<Button onClick={() => setEditing(true)}>添加课程</Button>}
      />
      <div className="stack module-content">
        <Segmented
          label="课程视图"
          name="academic-view"
          value={examView ? 'exam' : 'all'}
          options={[
            { value: 'exam', label: '考试期视图' },
            { value: 'all', label: '全部课程' },
          ]}
          onChange={(v) => setView({ auto, value: v === 'exam' })}
        />
        {examView && (
          <Banner
            tone="exam"
            title={
              model.exam.reason === 'manual'
                ? '考试期（手动开启）'
                : '考试期视图'
            }
          >
            {model.exam.next
              ? '集中复习最近一门考试。知识点按掌握度从低到高排列。'
              : '尚无未来考试，保留全部课程。添加考试日期后会集中显示最近一门。'}
          </Banner>
        )}
        {model.courses.length ? (
          <Ledger
            label="课程台账"
            columns={[
              { title: '课程' },
              { title: '考试' },
              { title: '复习任务', numeric: true },
              { title: '未掌握错题', numeric: true },
              { title: '操作' },
            ]}
            rows={model.courses.map((row) => ({
              key: row.course.id,
              cells: [
                <Link to={`/academic/${encodeURIComponent(row.course.id)}`}>
                  {row.course.name}
                </Link>,
                <div>
                  {row.course.examDate ?? '尚未设置'}
                  <p className="small muted">
                    {row.countdown}
                    {row.course.examTime ? ` ${row.course.examTime}` : ''}
                  </p>
                </div>,
                `${row.review.done} / ${row.review.total}`,
                row.openMistakes,
                <div className="actions">
                  <Button variant="text" onClick={() => setEditing(row.course)}>
                    编辑
                  </Button>
                  <Button
                    variant="text"
                    onClick={() => setRemoving(row.course)}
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
                添加课程
              </Button>
            }
          >
            还没有课程。添加课程并填写考试日期，倒计时和复习排序才会生效。
          </EmptyState>
        )}
        {examView &&
          model.courses.map((row) => (
            <section
              key={row.course.id}
              className="stack"
              aria-label={`${row.course.name}待复习知识点`}
            >
              <h2>{row.course.name}：从薄弱处开始</h2>
              {row.points.length ? (
                <ol className="record-list">
                  {row.points.map((p) => (
                    <li key={p.id}>
                      <Link
                        to={`/academic/${encodeURIComponent(row.course.id)}?tab=knowledge`}
                      >
                        {p.title}
                      </Link>
                      <Select
                        aria-label={p.title + '掌握度'}
                        value={p.mastery ?? ''}
                        onChange={(e) => {
                          const value = e.target.value;
                          if (
                            store.dispatch(
                              updateEntity('knowledgePoints', p.id, {
                                mastery: value === '' ? null : Number(value),
                              }),
                            ).kind !== 'ok'
                          )
                            notify('未能更新掌握度');
                        }}
                      >
                        {MASTERY_LABELS.map((label, i) => (
                          <option key={label} value={i === 0 ? '' : i - 1}>
                            {i === 0 ? label : i - 1 + ' · ' + label}
                          </option>
                        ))}
                      </Select>
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="muted">
                  还没有知识点。
                  <Link
                    to={`/academic/${encodeURIComponent(row.course.id)}?tab=knowledge`}
                  >
                    添加知识点
                  </Link>
                  。
                </p>
              )}
            </section>
          ))}
      </div>
      {editing && (
        <CourseEditor
          course={editing === true ? undefined : editing}
          onClose={() => setEditing(undefined)}
        />
      )}
      {removing && (
        <RemovalDialog
          collection="courses"
          id={removing.id}
          label={removing.name}
          onClose={() => setRemoving(undefined)}
          onRemoved={() => {}}
        />
      )}
    </>
  );
}

export function CoursePage() {
  const { courseId } = useParams();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const { store, notify } = useWorkspace();
  const data = useStore(store, (s) => s.data);
  const today = useToday(data.settings.timezone);
  const course = data.courses.find((c) => c.id === courseId);
  const progress = courseProgress(data, courseId ?? '');
  const [courseEdit, setCourseEdit] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [task, setTask] = useState<Task | true>();
  const [point, setPoint] = useState<Entity<'knowledgePoints'> | true>();
  const [mistake, setMistake] = useState<Entity<'mistakes'> | true>();
  const [batch, setBatch] = useState('');
  const [batchError, setBatchError] = useState('');
  const actions = useRecordActions();
  const taskActions = useTaskActions();
  const tab =
    params.get('tab') === 'knowledge'
      ? 'knowledge'
      : params.get('tab') === 'mistakes'
        ? 'mistakes'
        : 'tasks';
  function change(command: Parameters<typeof store.dispatch>[0]) {
    const result = store.dispatch(command);
    notify(
      result.kind === 'ok' ? '已更新记录。' : '无法更新记录，请检查关联数据。',
    );
  }
  if (!course)
    return (
      <>
        <PageHeader title="课程不存在" summary="课程可能已被删除。" />
        <Link to="/academic">返回课程列表</Link>
      </>
    );
  return (
    <>
      <Link className="record-back" to="/academic">
        返回课程列表
      </Link>
      <PageHeader
        title={course.name}
        summary={
          course.examDate
            ? `${course.examDate} ${course.examTime ?? ''}；${formatCountdown(course.examDate, today)}`
            : '尚未设置考试日期'
        }
        action={<Button onClick={() => setCourseEdit(true)}>编辑课程</Button>}
      />
      <div className="stack module-content">
        <div className="record-summary">
          <p>
            {course.location
              ? `考试地点：${course.location}`
              : '尚未设置考试地点'}
          </p>
          <p>
            {course.credits === undefined
              ? '尚未设置学分'
              : `${course.credits} 学分`}
          </p>
          <p>
            复习任务 {progress.review.done} / {progress.review.total}
            ；未掌握错题 {progress.openMistakes}
          </p>
        </div>
        {course.notes && <p className="prose preserve-lines">{course.notes}</p>}
        <Segmented
          label="课程记录"
          name="course-tabs"
          value={tab}
          options={[
            { value: 'tasks', label: '复习任务' },
            { value: 'knowledge', label: '知识点' },
            { value: 'mistakes', label: '错题' },
          ]}
          onChange={(value) => setParams({ tab: value })}
        />
        {tab === 'tasks' && (
          <section className="stack" aria-label="复习任务">
            <div className="section-heading">
              <h2>复习任务</h2>
              <Button variant="secondary" onClick={() => setTask(true)}>
                添加复习任务
              </Button>
            </div>
            <form
              className="stack"
              onSubmit={(event) => {
                event.preventDefault();
                const result = store.dispatch(addReviewTasks(course.id, batch));
                if (result.kind === 'ok') {
                  setBatch('');
                  setBatchError('');
                  notify('已批量添加复习任务。');
                } else setBatchError('请输入至少一条复习任务，每行一条。');
              }}
            >
              <Field
                label="批量添加复习任务"
                hint="每行一条，空行会忽略。"
                error={batchError}
              >
                {(attrs) => (
                  <Textarea
                    {...attrs}
                    value={batch}
                    onChange={(e) => setBatch(e.target.value)}
                  />
                )}
              </Field>
              <div>
                <Button variant="secondary" type="submit">
                  批量添加
                </Button>
              </div>
            </form>
            {progress.tasks.length ? (
              <ul className="record-list">
                {progress.tasks.map((t) => (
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
                        onClick={() => actions.remove('tasks', t.id, t.title)}
                      >
                        删除
                      </Button>
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="muted">还没有复习任务。从一章或一组题目开始。</p>
            )}
          </section>
        )}
        {tab === 'knowledge' && (
          <section className="stack" aria-label="知识点">
            <div className="section-heading">
              <h2>知识点</h2>
              <Button variant="secondary" onClick={() => setPoint(true)}>
                添加知识点
              </Button>
            </div>
            <p className="small muted">
              {progress.mastery.map((m) => `${m.label} ${m.count}`).join(' / ')}
              。掌握度来自你的记录，不合成为学习百分比。
            </p>
            {progress.points.length ? (
              <div className="stack">
                {progress.chapters.map((chapter) => (
                  <section
                    className="stack"
                    key={chapter.title}
                    aria-label={chapter.title}
                  >
                    <h3>{chapter.title}</h3>
                    <ul className="record-list knowledge-list">
                      {chapter.points.map((p) => (
                        <li key={p.id} className="stack">
                          <div className="section-heading">
                            <div>
                              <h4>{p.title}</h4>
                              <p className="small muted">
                                上次复习：{p.lastReviewedOn ?? '尚无记录'}
                              </p>
                            </div>
                            <div className="actions">
                              <Button
                                variant="text"
                                onClick={() => setPoint(p)}
                              >
                                编辑
                              </Button>
                              <Button
                                variant="text"
                                onClick={() =>
                                  actions.remove(
                                    'knowledgePoints',
                                    p.id,
                                    p.title,
                                  )
                                }
                              >
                                删除
                              </Button>
                            </div>
                          </div>
                          <Segmented
                            label={`${p.title}掌握度`}
                            name={`mastery-${p.id}`}
                            value={
                              p.mastery === null ? 'unset' : String(p.mastery)
                            }
                            options={MASTERY_LABELS.map((label, i) => ({
                              label,
                              value: i === 0 ? 'unset' : String(i - 1),
                            }))}
                            onChange={(v) =>
                              change(
                                updateEntity('knowledgePoints', p.id, {
                                  mastery: v === 'unset' ? null : Number(v),
                                }),
                              )
                            }
                          />
                          {p.notes && (
                            <p className="prose preserve-lines">{p.notes}</p>
                          )}
                        </li>
                      ))}
                    </ul>
                  </section>
                ))}
              </div>
            ) : (
              <p className="muted">
                还没有知识点。记录章节与掌握度，下一次复习从这里开始。
              </p>
            )}
          </section>
        )}
        {tab === 'mistakes' && (
          <section className="stack" aria-label="错题">
            <div className="section-heading">
              <h2>错题</h2>
              <Button variant="secondary" onClick={() => setMistake(true)}>
                添加错题
              </Button>
            </div>
            {progress.mistakes.length ? (
              <ul className="record-list">
                {progress.mistakes.map((m) => (
                  <li className="stack" key={m.id}>
                    <h3 className="preserve-lines">{m.question}</h3>
                    <p>我的答案：{m.myAnswer || '尚未填写'}</p>
                    <p>正确答案：{m.correctAnswer || '尚未填写'}</p>
                    <p className="small muted">
                      {CAUSE_LABELS[m.cause]}；
                      {m.status === 'open' ? '未掌握' : '已掌握'}；已复习{' '}
                      {m.reviewCount} 次；上次 {m.lastReviewedOn ?? '尚无记录'}
                    </p>
                    <p className="small muted">
                      知识点：
                      {progress.points.find((p) => p.id === m.knowledgePointId)
                        ?.title ?? '未关联'}
                    </p>
                    <div className="actions">
                      <Button
                        variant="secondary"
                        onClick={() => change(reviewMistake(m.id))}
                      >
                        标记已复习
                      </Button>
                      <Button
                        variant="text"
                        onClick={() =>
                          change(
                            updateEntity('mistakes', m.id, {
                              status: m.status === 'open' ? 'mastered' : 'open',
                            }),
                          )
                        }
                      >
                        {m.status === 'open' ? '标记已掌握' : '恢复未掌握'}
                      </Button>
                      <Button variant="text" onClick={() => setMistake(m)}>
                        编辑
                      </Button>
                      <Button
                        variant="text"
                        onClick={() =>
                          actions.remove('mistakes', m.id, m.question)
                        }
                      >
                        删除
                      </Button>
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="muted">
                还没有错题。记录错误原因与正确答案，复习时再回来核对。
              </p>
            )}
          </section>
        )}
        <div className="record-danger">
          <Button variant="danger" onClick={() => setRemoving(true)}>
            删除课程
          </Button>
        </div>
      </div>
      {courseEdit && (
        <CourseEditor course={course} onClose={() => setCourseEdit(false)} />
      )}
      {removing && (
        <RemovalDialog
          collection="courses"
          id={course.id}
          label={course.name}
          onClose={() => setRemoving(false)}
          onRemoved={() => navigate('/academic')}
        />
      )}
      {task && (
        <TaskForm
          task={task === true ? undefined : task}
          defaults={{ courseId: course.id, kind: 'review', area: 'academic' }}
          onClose={() => setTask(undefined)}
        />
      )}
      {point && (
        <KnowledgeEditor
          courseId={course.id}
          point={point === true ? undefined : point}
          onClose={() => setPoint(undefined)}
        />
      )}
      {mistake && (
        <MistakeEditor
          courseId={course.id}
          mistake={mistake === true ? undefined : mistake}
          points={progress.points}
          onClose={() => setMistake(undefined)}
        />
      )}
      {taskActions.timeDialog}
    </>
  );
}
