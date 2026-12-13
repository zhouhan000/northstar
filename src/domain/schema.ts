import { z } from 'zod';

const title = z.string().refine((value) => value.trim().length > 0, '不能为空');
const id = title;
const link = z.url({ protocol: /^https?$/ }).optional();
const ref = id.nullish();
const text = z.string().optional();
export const dateSchema = z.iso.date('日期格式应为有效的 YYYY-MM-DD');
export const timestampSchema = z.iso.datetime({ offset: true });
const optionalDate = dateSchema.optional();
const optionalTimestamp = timestampSchema.optional();
const origin = z.enum(['seed', 'demo', 'user']);
const area = z.enum(['academic', 'tech', 'career', 'income', 'general']);
const category = z.enum(['academic', 'tech', 'career', 'income', 'other']);
const count = z.int().nonnegative();
const level = z.int().min(0).max(4);
const evidence = z.int().min(1).max(4);
const nonnegative = z.number().nonnegative();
const money = nonnegative.max(Number.MAX_SAFE_INTEGER / 100).multipleOf(0.01);
const record = {
  id,
  createdAt: timestampSchema,
  updatedAt: timestampSchema,
  origin,
};

function uniqueBy<T, K>(
  schema: z.ZodType<T>,
  key: (item: T) => K,
  field?: string,
) {
  return z.array(schema).superRefine((rows, ctx) => {
    const seen = new Set<K>();
    rows.forEach((row, index) => {
      const value = key(row);
      if (seen.has(value)) {
        ctx.addIssue({
          code: 'custom',
          path: field ? [index, field] : [index],
          message: '值不得重复',
        });
      }
      seen.add(value);
    });
  });
}

const entities = <T extends { id: string }>(schema: z.ZodType<T>) =>
  uniqueBy(schema, (item) => item.id, 'id');

function orderedBand(amount: z.ZodNumber) {
  return z
    .strictObject({ min: amount, max: amount })
    .refine(({ min, max }) => min <= max, {
      path: ['max'],
      message: '上限不得小于下限',
    });
}

export const settingsSchema = z.strictObject({
  weekStartsOn: z.int().min(0).max(6),
  timezone: title.refine((zone) => {
    try {
      new Intl.DateTimeFormat('en', { timeZone: zone });
      return true;
    } catch {
      return false;
    }
  }, '时区无效'),
  examMode: z.enum(['auto', 'on', 'off']),
  examLeadDays: z.int().positive(),
  sideWeeklyHours: orderedBand(nonnegative),
  sideMonthlyIncome: orderedBand(money),
  currency: z.literal('CNY'),
  internshipWindow: z
    .strictObject({ label: title, start: dateSchema, end: dateSchema })
    .refine(({ start, end }) => start <= end, {
      path: ['end'],
      message: '结束日期不得早于开始日期',
    }),
  cities: z.array(title),
  checklistDismissed: z.boolean(),
  lastExportedAt: optionalTimestamp,
});

const requirement = z.strictObject({
  id,
  skillId: id,
  requiredLevel: evidence,
  importance: z.enum(['must', 'important', 'bonus']),
  sourceNote: text,
  origin,
});

const priorityNote = z.strictObject({ id, text: title, taskId: ref });
const skillClaim = z.strictObject({ skillId: id, level: evidence });

const minutes = z.strictObject({
  academic: count,
  tech: count,
  career: count,
  income: count,
  other: count,
});
export const statsSchema = z.strictObject({
  start: dateSchema,
  end: dateSchema,
  completed: z.array(title),
  projects: z.array(
    z.strictObject({ name: title, tasks: count, milestones: count }),
  ),
  time: minutes,
  previous: minutes,
  changes: z.array(
    z.strictObject({
      name: title,
      date: dateSchema,
      from: level.nullable(),
      to: level,
      note: z.string(),
    }),
  ),
  outcomes: z.array(title),
  income: nonnegative.nullable(),
});
const snapshot = z
  .unknown()
  .superRefine((root, ctx) => {
    // The snapshot is JSON. Bound nesting before passing untrusted input to a recursive parser.
    const pending = [{ value: root, depth: 0 }];
    while (pending.length) {
      const current = pending.pop();
      if (
        !current ||
        current.value === null ||
        typeof current.value !== 'object'
      )
        continue;
      if (current.depth >= 64) {
        ctx.addIssue({ code: 'custom', message: '复盘快照的嵌套层数过多' });
        return;
      }
      for (const value of Object.values(current.value))
        pending.push({ value, depth: current.depth + 1 });
    }
  })
  .pipe(z.record(z.string(), z.json()));

export const appDataSchema = z.strictObject({
  settings: settingsSchema,
  goals: entities(
    z.strictObject({
      ...record,
      title,
      area,
      description: text,
      targetDate: optionalDate,
      status: z.enum(['active', 'done', 'paused', 'dropped']),
    }),
  ),
  tasks: entities(
    z.strictObject({
      ...record,
      title,
      notes: text,
      kind: z.enum(['general', 'review']),
      status: z.enum(['todo', 'doing', 'done', 'dropped']),
      priority: z.union([z.literal(1), z.literal(2), z.literal(3)]),
      dueDate: optionalDate,
      estimateMin: z.int().positive().optional(),
      completedAt: optionalTimestamp,
      area: area.optional(),
      goalId: ref,
      courseId: ref,
      projectId: ref,
      milestoneId: ref,
      skillIds: uniqueBy(id, (value) => value),
    }),
  ),
  timeLogs: entities(
    z.strictObject({
      ...record,
      date: dateSchema,
      minutes: z.int().min(1).max(1440),
      category,
      taskId: ref,
      projectId: ref,
      courseId: ref,
      orderId: ref,
      directionId: ref,
      note: text,
    }),
  ),
  courses: entities(
    z.strictObject({
      ...record,
      name: title,
      credits: nonnegative.optional(),
      examDate: optionalDate,
      examTime: z.iso.time().optional(),
      location: text,
      notes: text,
      status: z.enum(['active', 'archived']),
    }),
  ),
  knowledgePoints: entities(
    z.strictObject({
      ...record,
      courseId: id,
      chapter: text,
      title,
      mastery: z.int().min(0).max(3).nullable(),
      lastReviewedOn: optionalDate,
      notes: text,
    }),
  ),
  mistakes: entities(
    z.strictObject({
      ...record,
      courseId: id,
      knowledgePointId: ref,
      question: title,
      myAnswer: text,
      correctAnswer: text,
      cause: z.enum(['concept', 'calculation', 'careless', 'memory', 'other']),
      status: z.enum(['open', 'mastered']),
      reviewCount: count,
      lastReviewedOn: optionalDate,
    }),
  ),
  projects: entities(
    z.strictObject({
      ...record,
      name: title,
      summary: text,
      kind: z.enum(['portfolio', 'learning', 'tool']),
      status: z.enum(['idea', 'active', 'paused', 'shipped', 'archived']),
      stack: z.array(title),
      repoUrl: link,
      startedOn: optionalDate,
      nextAction: text,
      directionId: ref,
    }),
  ),
  milestones: entities(
    z.strictObject({
      ...record,
      projectId: id,
      title,
      dueDate: optionalDate,
      status: z.enum(['todo', 'done']),
      doneAt: optionalTimestamp,
    }),
  ),
  outcomes: entities(
    z.strictObject({
      ...record,
      title,
      kind: z.enum([
        'feature',
        'exam',
        'certificate',
        'writing',
        'income',
        'other',
      ]),
      date: dateSchema,
      url: link,
      description: text,
      projectId: ref,
      courseId: ref,
      directionId: ref,
      skillClaims: uniqueBy(skillClaim, (claim) => claim.skillId, 'skillId'),
    }),
  ),
  skills: entities(
    z.strictObject({
      ...record,
      name: title,
      category: z.enum([
        'language',
        'cs',
        'backend',
        'data',
        'tools',
        'ai',
        'other',
      ]),
      selfLevel: level.nullable(),
    }),
  ),
  skillChanges: entities(
    z.strictObject({
      ...record,
      skillId: id,
      date: dateSchema,
      from: level.nullable(),
      to: level,
      note: text,
    }),
  ),
  roles: entities(
    z.strictObject({
      ...record,
      name: title,
      description: text,
      status: z.enum(['watching', 'later']),
      requirements: entities(requirement).superRefine((rows, ctx) => {
        const skills = new Set<string>();
        rows.forEach(({ skillId }, index) => {
          if (skills.has(skillId))
            ctx.addIssue({
              code: 'custom',
              path: [index, 'skillId'],
              message: '同一岗位的技能要求不得重复',
            });
          skills.add(skillId);
        });
      }),
    }),
  ),
  applications: entities(
    z.strictObject({
      ...record,
      company: title,
      roleTitle: title,
      roleId: ref,
      city: text,
      channel: text,
      status: z.enum([
        'planned',
        'applied',
        'assessment',
        'interview',
        'offer',
        'rejected',
        'withdrawn',
      ]),
      appliedOn: optionalDate,
      deadline: optionalDate,
      url: link,
      notes: text,
    }),
  ),
  interviews: entities(
    z.strictObject({
      ...record,
      applicationId: id,
      date: dateSchema,
      round: title,
      format: z.enum(['online', 'onsite', 'phone', 'other']),
      questions: text,
      reflection: text,
      result: z.enum(['pending', 'pass', 'fail', 'unknown']),
    }),
  ),
  incomeDirections: entities(
    z.strictObject({
      ...record,
      name: title,
      description: text,
      status: z.enum(['idea', 'validating', 'building', 'selling', 'paused']),
      targetCustomer: text,
    }),
  ),
  incomeIdeas: entities(
    z.strictObject({
      ...record,
      directionId: ref,
      title,
      problem: text,
      hypothesis: text,
      validationSteps: text,
      status: z.enum([
        'new',
        'validating',
        'validated',
        'rejected',
        'building',
      ]),
    }),
  ),
  orders: entities(
    z.strictObject({
      ...record,
      title,
      clientLabel: text,
      source: text,
      directionId: ref,
      status: z.enum([
        'inquiry',
        'quoted',
        'in_progress',
        'delivered',
        'paid',
        'cancelled',
      ]),
      quotedAmount: money.optional(),
      receivedAmount: money.optional(),
      receivedOn: optionalDate,
    }),
  ),
  weeklyReviews: entities(
    z.strictObject({
      ...record,
      weekStart: dateSchema,
      wins: text,
      blockers: text,
      lessons: text,
      nextPriorities: entities(priorityNote).refine(
        (rows) => rows.length <= 3,
        '至多 3 条下周优先事项',
      ),
      status: z.enum(['draft', 'finalized']),
      finalizedAt: optionalTimestamp,
      snapshot: snapshot.optional(),
    }),
  ).superRefine((rows, ctx) => {
    const weeks = new Set<string>();
    rows.forEach(({ weekStart }, index) => {
      if (weeks.has(weekStart))
        ctx.addIssue({
          code: 'custom',
          path: [index, 'weekStart'],
          message: '每周只能有一份复盘',
        });
      weeks.add(weekStart);
    });
  }),
});
