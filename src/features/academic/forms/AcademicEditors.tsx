import type { Entity, EntityFields } from '@/domain/types';
import { createEntity, updateEntity } from '@/store';
import { RecordEditor, type EditorField } from '@/ui/RecordEditor';

export function CourseEditor({
  course,
  onClose,
}: {
  course?: Entity<'courses'>;
  onClose: () => void;
}) {
  return (
    <RecordEditor
      title={course ? '编辑课程' : '添加课程'}
      onClose={onClose}
      message={course ? '已更新课程。' : '已添加课程。'}
      fields={[
        {
          name: 'name',
          label: '课程名称',
          value: course?.name,
          required: true,
        },
        {
          name: 'credits',
          label: '学分',
          type: 'number',
          min: 0,
          step: 'any',
          value: course?.credits,
        },
        {
          name: 'examDate',
          label: '考试日期',
          type: 'date',
          value: course?.examDate,
        },
        {
          name: 'examTime',
          label: '考试时间',
          type: 'time',
          value: course?.examTime,
        },
        { name: 'location', label: '考试地点', value: course?.location },
        {
          name: 'notes',
          label: '课程备注',
          type: 'textarea',
          value: course?.notes,
        },
        {
          name: 'status',
          label: '课程状态',
          type: 'select',
          value: course?.status ?? 'active',
          options: [
            { value: 'active', label: '在读' },
            { value: 'archived', label: '归档' },
          ],
        },
      ]}
      command={(v) => {
        const fields: EntityFields<'courses'> = {
          name: v.name!,
          credits: v.credits ? Number(v.credits) : undefined,
          examDate: v.examDate || undefined,
          examTime: v.examTime || undefined,
          location: v.location || undefined,
          notes: v.notes || undefined,
          status: v.status as Entity<'courses'>['status'],
        };
        return course
          ? updateEntity('courses', course.id, fields)
          : createEntity('courses', fields);
      }}
    />
  );
}

export function KnowledgeEditor({
  courseId,
  point,
  onClose,
}: {
  courseId: string;
  point?: Entity<'knowledgePoints'>;
  onClose: () => void;
}) {
  return (
    <RecordEditor
      title={point ? '编辑知识点' : '添加知识点'}
      onClose={onClose}
      message="已保存知识点修改。"
      fields={[
        {
          name: 'title',
          label: '知识点标题',
          value: point?.title,
          required: true,
        },
        { name: 'chapter', label: '章节', value: point?.chapter },
        {
          name: 'mastery',
          label: '掌握度',
          type: 'select',
          value: point?.mastery,
          options: [
            { value: '', label: '未评估' },
            { value: '0', label: '不会' },
            { value: '1', label: '模糊' },
            { value: '2', label: '基本掌握' },
            { value: '3', label: '熟练' },
          ],
        },
        {
          name: 'lastReviewedOn',
          label: '上次复习日',
          type: 'date',
          value: point?.lastReviewedOn,
        },
        {
          name: 'notes',
          label: '知识点备注',
          type: 'textarea',
          value: point?.notes,
        },
      ]}
      command={(v) => {
        const fields: EntityFields<'knowledgePoints'> = {
          courseId,
          title: v.title!,
          chapter: v.chapter || undefined,
          mastery: v.mastery === '' ? null : Number(v.mastery),
          lastReviewedOn: v.lastReviewedOn || undefined,
          notes: v.notes || undefined,
        };
        return point
          ? updateEntity('knowledgePoints', point.id, fields)
          : createEntity('knowledgePoints', fields);
      }}
    />
  );
}

export const CAUSE_LABELS = {
  concept: '概念不清',
  calculation: '计算错误',
  careless: '粗心',
  memory: '记忆不牢',
  other: '其他',
} as const;
export function MistakeEditor({
  courseId,
  mistake,
  points,
  onClose,
}: {
  courseId: string;
  mistake?: Entity<'mistakes'>;
  points: Entity<'knowledgePoints'>[];
  onClose: () => void;
}) {
  const fields: EditorField[] = [
    {
      name: 'question',
      label: '题目',
      type: 'textarea',
      value: mistake?.question,
      required: true,
    },
    {
      name: 'myAnswer',
      label: '我的答案',
      type: 'textarea',
      value: mistake?.myAnswer,
    },
    {
      name: 'correctAnswer',
      label: '正确答案',
      type: 'textarea',
      value: mistake?.correctAnswer,
    },
    {
      name: 'cause',
      label: '错误原因',
      type: 'select',
      value: mistake?.cause ?? 'concept',
      options: Object.entries(CAUSE_LABELS).map(([value, label]) => ({
        value,
        label,
      })),
    },
    {
      name: 'knowledgePointId',
      label: '关联知识点',
      type: 'select',
      value: mistake?.knowledgePointId,
      options: [
        { value: '', label: '不关联' },
        ...points.map((k) => ({ value: k.id, label: k.title })),
      ],
    },
    {
      name: 'status',
      label: '错题状态',
      type: 'select',
      value: mistake?.status ?? 'open',
      options: [
        { value: 'open', label: '未掌握' },
        { value: 'mastered', label: '已掌握' },
      ],
    },
  ];
  return (
    <RecordEditor
      title={mistake ? '编辑错题' : '添加错题'}
      fields={fields}
      onClose={onClose}
      message="已保存错题修改。"
      command={(v) => {
        const fields: EntityFields<'mistakes'> = {
          courseId,
          question: v.question!,
          myAnswer: v.myAnswer || undefined,
          correctAnswer: v.correctAnswer || undefined,
          cause: v.cause as Entity<'mistakes'>['cause'],
          knowledgePointId: v.knowledgePointId || null,
          status: v.status as Entity<'mistakes'>['status'],
          reviewCount: mistake?.reviewCount ?? 0,
          lastReviewedOn: mistake?.lastReviewedOn,
        };
        return mistake
          ? updateEntity('mistakes', mistake.id, fields)
          : createEntity('mistakes', fields);
      }}
    />
  );
}
