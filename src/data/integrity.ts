import type { AppData, Collection } from '../domain/types.ts';

export interface Issue {
  path: string;
  message: string;
}

export function inspectReferences(input: AppData, repairOptional: boolean) {
  const data = repairOptional ? structuredClone(input) : input;
  const warnings: Issue[] = [];
  const issues: Issue[] = [];
  const ids = (collection: Collection) =>
    new Set(data[collection].map(({ id }) => id));
  const goals = ids('goals');
  const tasks = ids('tasks');
  const courses = ids('courses');
  const projects = ids('projects');
  const directions = ids('incomeDirections');
  const skills = ids('skills');
  const orders = ids('orders');
  const roles = ids('roles');
  const applications = ids('applications');
  const milestones = new Map(
    data.milestones.map((row) => [row.id, row.projectId]),
  );
  const knowledgePoints = new Map(
    data.knowledgePoints.map((row) => [row.id, row.courseId]),
  );

  type References = { has(id: string): boolean };
  function required(value: string, targets: References, path: string) {
    if (!targets.has(value))
      issues.push({ path, message: `必填关联不存在：${value}` });
  }

  function optional(
    value: string | null | undefined,
    targets: References,
    path: string,
    clear: () => void,
  ) {
    if (value == null || targets.has(value)) return;
    const warning = { path, message: `可选关联无效：${value}` };
    if (repairOptional) {
      clear();
      warnings.push(warning);
    } else {
      issues.push(warning);
    }
  }

  data.tasks.forEach((row, i) => {
    const path = `tasks[${i}]`;
    optional(row.goalId, goals, `${path}.goalId`, () => {
      row.goalId = null;
    });
    optional(row.courseId, courses, `${path}.courseId`, () => {
      row.courseId = null;
    });
    optional(row.projectId, projects, `${path}.projectId`, () => {
      row.projectId = null;
    });
    optional(
      row.milestoneId,
      {
        has: (id) =>
          milestones.has(id) &&
          (row.projectId == null || milestones.get(id) === row.projectId),
      },
      `${path}.milestoneId`,
      () => {
        row.milestoneId = null;
      },
    );
    const retainedSkills: string[] = [];
    row.skillIds.forEach((id, j) => {
      optional(id, skills, `${path}.skillIds[${j}]`, () => {});
      if (skills.has(id)) retainedSkills.push(id);
    });
    if (repairOptional) row.skillIds = retainedSkills;
  });

  data.timeLogs.forEach((row, i) => {
    const path = `timeLogs[${i}]`;
    optional(row.taskId, tasks, `${path}.taskId`, () => {
      row.taskId = null;
    });
    optional(row.projectId, projects, `${path}.projectId`, () => {
      row.projectId = null;
    });
    optional(row.courseId, courses, `${path}.courseId`, () => {
      row.courseId = null;
    });
    optional(row.orderId, orders, `${path}.orderId`, () => {
      row.orderId = null;
    });
    optional(row.directionId, directions, `${path}.directionId`, () => {
      row.directionId = null;
    });
  });

  data.knowledgePoints.forEach((row, i) =>
    required(row.courseId, courses, `knowledgePoints[${i}].courseId`),
  );
  data.mistakes.forEach((row, i) => {
    required(row.courseId, courses, `mistakes[${i}].courseId`);
    optional(
      row.knowledgePointId,
      {
        has: (id) => knowledgePoints.get(id) === row.courseId,
      },
      `mistakes[${i}].knowledgePointId`,
      () => {
        row.knowledgePointId = null;
      },
    );
  });
  data.projects.forEach((row, i) =>
    optional(row.directionId, directions, `projects[${i}].directionId`, () => {
      row.directionId = null;
    }),
  );
  data.milestones.forEach((row, i) =>
    required(row.projectId, projects, `milestones[${i}].projectId`),
  );
  data.outcomes.forEach((row, i) => {
    const path = `outcomes[${i}]`;
    optional(row.projectId, projects, `${path}.projectId`, () => {
      row.projectId = null;
    });
    optional(row.courseId, courses, `${path}.courseId`, () => {
      row.courseId = null;
    });
    optional(row.directionId, directions, `${path}.directionId`, () => {
      row.directionId = null;
    });
    row.skillClaims.forEach((claim, j) =>
      required(claim.skillId, skills, `${path}.skillClaims[${j}].skillId`),
    );
  });
  data.skillChanges.forEach((row, i) =>
    required(row.skillId, skills, `skillChanges[${i}].skillId`),
  );
  data.roles.forEach((row, i) =>
    row.requirements.forEach((requirement, j) =>
      required(
        requirement.skillId,
        skills,
        `roles[${i}].requirements[${j}].skillId`,
      ),
    ),
  );
  data.applications.forEach((row, i) =>
    optional(row.roleId, roles, `applications[${i}].roleId`, () => {
      row.roleId = null;
    }),
  );
  data.interviews.forEach((row, i) =>
    required(row.applicationId, applications, `interviews[${i}].applicationId`),
  );
  data.incomeIdeas.forEach((row, i) =>
    optional(
      row.directionId,
      directions,
      `incomeIdeas[${i}].directionId`,
      () => {
        row.directionId = null;
      },
    ),
  );
  data.orders.forEach((row, i) =>
    optional(row.directionId, directions, `orders[${i}].directionId`, () => {
      row.directionId = null;
    }),
  );
  data.weeklyReviews.forEach((row, i) =>
    row.nextPriorities.forEach((priority, j) =>
      optional(
        priority.taskId,
        tasks,
        `weeklyReviews[${i}].nextPriorities[${j}].taskId`,
        () => {
          priority.taskId = null;
        },
      ),
    ),
  );

  return { data, issues, warnings };
}
