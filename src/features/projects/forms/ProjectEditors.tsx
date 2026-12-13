import { useState } from 'react';
import type { Entity, EntityFields } from '@/domain/types';
import {
  PROJECT_KIND_LABELS,
  PROJECT_STATUS_LABELS,
} from '@/domain/selectors/projects';
import {
  addOutcome,
  saveOutcome,
  createEntity,
  saveMilestone,
  updateEntity,
  useStore,
  useToday,
} from '@/store';
import { RecordEditor, type EditorField } from '@/ui/RecordEditor';
import { Button } from '@/ui/primitives';
import { useWorkspace } from '@/ui/workspace';

export function ProjectEditor({
  project,
  onClose,
}: {
  project?: Entity<'projects'>;
  onClose: () => void;
}) {
  return (
    <RecordEditor
      title={project ? '编辑项目' : '添加项目'}
      onClose={onClose}
      message={project ? '已更新项目。' : '已添加项目。'}
      fields={[
        {
          name: 'name',
          label: '项目名称',
          value: project?.name,
          required: true,
        },
        {
          name: 'summary',
          label: '项目简介',
          type: 'textarea',
          value: project?.summary,
        },
        {
          name: 'kind',
          label: '项目类型',
          type: 'select',
          value: project?.kind ?? 'portfolio',
          options: Object.entries(PROJECT_KIND_LABELS).map(
            ([value, label]) => ({ value, label }),
          ),
        },
        {
          name: 'status',
          label: '项目状态',
          type: 'select',
          value: project?.status ?? 'active',
          options: Object.entries(PROJECT_STATUS_LABELS).map(
            ([value, label]) => ({ value, label }),
          ),
        },
        {
          name: 'stack',
          label: '技术栈',
          value: project?.stack.join(', '),
          hint: '用英文逗号分隔标签，例如 Python, FastAPI。',
        },
        {
          name: 'repoUrl',
          label: 'GitHub 仓库链接',
          type: 'url',
          value: project?.repoUrl,
          hint: '选填，仅支持 http 或 https 链接。应用不会请求仓库数据。',
        },
        {
          name: 'startedOn',
          label: '开始日期',
          type: 'date',
          value: project?.startedOn,
        },
        {
          name: 'nextAction',
          label: '下一步动作',
          type: 'textarea',
          value: project?.nextAction,
        },
      ]}
      command={(v) => {
        const fields: EntityFields<'projects'> = {
          name: v.name!,
          summary: v.summary || undefined,
          kind: v.kind as Entity<'projects'>['kind'],
          status: v.status as Entity<'projects'>['status'],
          stack: [
            ...new Set(
              v
                .stack!.split(',')
                .map((t) => t.trim())
                .filter(Boolean),
            ),
          ],
          repoUrl: v.repoUrl || undefined,
          startedOn: v.startedOn || undefined,
          nextAction: v.nextAction || undefined,
          directionId: project?.directionId,
        };
        return project
          ? updateEntity('projects', project.id, fields)
          : createEntity('projects', fields);
      }}
    />
  );
}

export function MilestoneEditor({
  projectId,
  milestone,
  onClose,
}: {
  projectId: string;
  milestone?: Entity<'milestones'>;
  onClose: () => void;
}) {
  return (
    <RecordEditor
      title={milestone ? '编辑里程碑' : '添加里程碑'}
      onClose={onClose}
      message="已更新里程碑。"
      fields={[
        {
          name: 'title',
          label: '里程碑标题',
          value: milestone?.title,
          required: true,
        },
        {
          name: 'dueDate',
          label: '目标日期',
          type: 'date',
          value: milestone?.dueDate,
        },
        {
          name: 'status',
          label: '里程碑状态',
          type: 'select',
          value: milestone?.status ?? 'todo',
          options: [
            { value: 'todo', label: '待完成' },
            { value: 'done', label: '已完成' },
          ],
        },
      ]}
      command={(v) =>
        saveMilestone(
          {
            projectId,
            title: v.title!,
            dueDate: v.dueDate || undefined,
            status: v.status as Entity<'milestones'>['status'],
          },
          milestone?.id,
        )
      }
    />
  );
}

export const OUTCOME_KIND_LABELS = {
  feature: '功能交付',
  exam: '考试成果',
  certificate: '证书',
  writing: '文章',
  income: '收入相关成果',
  other: '其他',
} as const;
export function OutcomeEditor({
  skillId,
  projectId,
  outcome,
  onClose,
}: {
  skillId?: string;
  projectId?: string;
  outcome?: Entity<'outcomes'>;
  onClose: () => void;
}) {
  const { store } = useWorkspace();
  const data = useStore(store, (s) => s.data);
  const today = useToday(data.settings.timezone);
  const [rows, setRows] = useState(
    outcome?.skillClaims.length ?? (skillId ? 1 : 0),
  );
  const fields: EditorField[] = [
    { name: 'title', label: '成果标题', value: outcome?.title, required: true },
    {
      name: 'kind',
      label: '成果类型',
      type: 'select',
      value: outcome?.kind ?? 'feature',
      options: Object.entries(OUTCOME_KIND_LABELS).map(([value, label]) => ({
        value,
        label,
      })),
    },
    {
      name: 'date',
      label: '成果日期',
      type: 'date',
      value: outcome?.date ?? today,
      required: true,
    },
    { name: 'url', label: '成果链接', type: 'url', value: outcome?.url },
    {
      name: 'description',
      label: '成果说明',
      type: 'textarea',
      value: outcome?.description,
      hint: '记录已完成、可展示的产出；技能等级是这条成果的声明，不是自评。',
    },
    {
      name: 'projectId',
      label: '关联项目',
      type: 'select',
      value: outcome?.projectId ?? projectId,
      options: [
        { value: '', label: '不关联' },
        ...data.projects.map((p) => ({ value: p.id, label: p.name })),
      ],
    },
    {
      name: 'courseId',
      label: '关联课程',
      type: 'select',
      value: outcome?.courseId,
      options: [
        { value: '', label: '不关联' },
        ...data.courses.map((c) => ({ value: c.id, label: c.name })),
      ],
    },
    {
      name: 'directionId',
      label: '关联副业方向',
      type: 'select',
      value: outcome?.directionId,
      options: [
        { value: '', label: '不关联' },
        ...data.incomeDirections.map((d) => ({ value: d.id, label: d.name })),
      ],
    },
    ...Array.from({ length: rows }, (_, i): EditorField[] => [
      {
        name: `claimSkill_${i}`,
        label: `技能声明 ${i + 1}：技能`,
        type: 'select',
        value:
          outcome?.skillClaims[i]?.skillId ?? (i === 0 ? skillId : undefined),
        required: true,
        options: [
          { value: '', label: '选择已有技能' },
          ...data.skills.map((s) => ({ value: s.id, label: s.name })),
        ],
      },
      {
        name: `claimLevel_${i}`,
        label: `技能声明 ${i + 1}：等级`,
        type: 'select',
        value: outcome?.skillClaims[i]?.level ?? 1,
        options: [
          { value: '1', label: '1 了解' },
          { value: '2', label: '2 能在参考资料下使用' },
          { value: '3', label: '3 能独立完成项目' },
          { value: '4', label: '4 能讲解并处理边界情况' },
        ],
      },
    ]).flat(),
  ];
  return (
    <RecordEditor
      title={outcome ? '编辑成果' : '添加成果'}
      onClose={onClose}
      fields={fields}
      structureKey={rows}
      extra={
        <div className="stack">
          <p className="small muted">
            证据等级取所有成果声明的最高值（BR-04），自评不会变成证据。无声明时为
            0。
          </p>
          <div className="actions">
            <Button
              variant="secondary"
              disabledReason={
                !data.skills.length
                  ? '暂无技能；可先保存不含技能声明的成果。'
                  : undefined
              }
              onClick={() => setRows((n) => n + 1)}
            >
              添加技能声明
            </Button>
            {rows > 0 && (
              <Button variant="text" onClick={() => setRows((n) => n - 1)}>
                移除最后一条声明
              </Button>
            )}
          </div>
        </div>
      }
      validate={(v) => {
        const errors: Record<string, string> = {};
        const seen = new Set<string>();
        for (let i = 0; i < rows; i++) {
          const skill = v[`claimSkill_${i}`]!;
          if (seen.has(skill))
            errors[`claimSkill_${i}`] = '同一成果的技能声明不得重复。';
          seen.add(skill);
        }
        return errors;
      }}
      command={(v) => {
        const fields: EntityFields<'outcomes'> = {
          title: v.title!,
          kind: v.kind as Entity<'outcomes'>['kind'],
          date: v.date!,
          url: v.url || undefined,
          description: v.description || undefined,
          projectId: v.projectId || null,
          courseId: v.courseId || null,
          directionId: v.directionId || null,
          skillClaims: Array.from({ length: rows }, (_, i) => ({
            skillId: v[`claimSkill_${i}`]!,
            level: Number(v[`claimLevel_${i}`]),
          })),
        };
        return outcome ? saveOutcome(fields, outcome.id) : addOutcome(fields);
      }}
      message={(result) => {
        const changes = result.evidenceChanges ?? [];
        return (
          (outcome ? '已更新成果。' : '已添加成果。') +
          changes
            .map(
              (c) =>
                `${data.skills.find((s) => s.id === c.skillId)?.name ?? '技能'} 的证据等级从 ${c.before} ${c.after > c.before ? '升到' : '变为'} ${c.after}。`,
            )
            .join('')
        );
      }}
    />
  );
}
