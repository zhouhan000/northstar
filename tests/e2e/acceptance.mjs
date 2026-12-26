import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';

const local = (p) => import(pathToFileURL(path.resolve(p)));
const { chromium, webkit } = await local('node_modules/playwright/index.mjs');
const { preview } = await local('node_modules/vite/dist/node/index.js');
const { fixedWeek, record } = await local('src/test/fixtures.ts');
const { createDemo } = await local('src/data/seed/demo.ts');
const fixed = '2026-12-02T04:00:00Z';
const d = fixedWeek();
for (const [i, name] of ['Python', 'SQL', 'Docker'].entries()) {
  const id = 'S' + (i + 2);
  d.skills.push({
    ...record(id),
    name,
    category: 'other',
    selfLevel: [3, 2, null][i],
  });
  d.roles[0].requirements.push({
    id,
    skillId: id,
    origin: 'user',
    requiredLevel: i ? 2 : 3,
    importance: i === 0 ? 'must' : i === 1 ? 'important' : 'bonus',
  });
}
for (const [id, level] of [
  ['S1', 2],
  ['S2', 3],
])
  d.outcomes.push({
    ...record(id),
    projectId: 'P1',
    kind: 'feature',
    date: id === 'S2' ? '2026-11-20' : '2026-11-25',
    title: id === 'S2' ? '成果甲' : '成果乙',
    skillClaims: [{ skillId: id, level }],
  });
d.orders = [
  {
    ...record('A'),
    title: 'A',
    status: 'paid',
    receivedOn: '2026-12-01',
    receivedAmount: 300,
  },
  {
    ...record('B'),
    title: 'B',
    status: 'paid',
    receivedOn: '2026-11-28',
    receivedAmount: 500,
  },
  { ...record('C'), title: 'C', status: 'in_progress', quotedAmount: 400 },
];
const svc = await preview({
  configFile: false,
  preview: { host: '127.0.0.1', port: 0, open: false },
});
const base = svc.resolvedUrls.local[0];
const suite = process.argv[2] || 'layout';
const out = path.join(
  process.env.OUT || 'test-results',
  suite + (process.argv[3] ?? '') + '-' + Date.now(),
);
fs.mkdirSync(out, { recursive: true });
const r = { start: new Date(), checks: [], issues: [], shots: [] };
let b, c, p;
function check(name, v) {
  r.checks.push({ name, v });
  assert.ok(v, name);
}
async function shot(name) {
  await p.screenshot({ path: path.join(out, name + '.png'), fullPage: true });
  r.shots.push(name);
}
async function go(route) {
  await p.goto(base + '#/' + route);
  await p.locator('main h1').waitFor();
  await p.waitForTimeout(140);
}
async function fresh(width, fixture = d, route = 'career') {
  await c?.close();
  c = await b.newContext({
    viewport: { width, height: width < 500 ? 812 : width === 768 ? 1024 : 900 },
    locale: 'zh-CN',
    timezoneId: 'Asia/Shanghai',
    reducedMotion: 'reduce',
  });
  await c.route('**/*', (a) =>
    a.request().url().startsWith(base) ? a.continue() : a.abort(),
  );
  p = await c.newPage();
  p.setDefaultTimeout(4000);
  p.on('console', (m) => {
    if (['warning', 'error'].includes(m.type()))
      r.issues.push([m.type(), m.text()]);
  });
  p.on('pageerror', (e) => r.issues.push([p.url(), e.stack]));
  p.on('requestfailed', (q) => r.issues.push([q.url(), q.failure()]));
  p.on('response', (q) => {
    if (q.status() >= 400) r.issues.push([q.status(), q.url()]);
  });
  await p.clock.setFixedTime(new Date(fixed));
  if (fixture)
    await p.addInitScript(
      ({ base, fixed, fixture }) => {
        if (
          location.origin === new URL(base).origin &&
          !sessionStorage.seeded
        ) {
          localStorage.setItem(
            'northstar:v1:data',
            JSON.stringify({
              app: 'northstar',
              schemaVersion: 1,
              savedAt: fixed,
              data: fixture,
            }),
          );
          sessionStorage.seeded = 'yes';
        }
      },
      { base, fixed, fixture },
    );
  await go(route);
}
const demo = createDemo(() => new Date(fixed));
const routes = [
  '',
  'academic',
  'academic/' + demo.courses[0].id,
  'projects',
  'projects/' + demo.projects[0].id,
  'career',
  'career/skills',
  'career/applications',
  'income',
  'review',
  'review/2026-11-23',
  'tasks',
  'settings',
  'nope',
];
const content = async () =>
  (await p.locator('main').innerText()).replace(/\s/g, '');
const btn = (name, scope = p) =>
  scope.getByRole('button', { name, exact: true }).first();
const click = async (name, scope) => btn(name, scope).click();
const data = async () => {
  await p.waitForTimeout(580);
  return p.evaluate(
    () => JSON.parse(localStorage.getItem('northstar:v1:data')).data,
  );
};
const field = (n) => p.locator('dialog[open] [name="' + n + '"]').last();
const send = async (name, values) => {
  for (const [k, v] of Object.entries(values)) {
    const f = field(k);
    if ((await f.evaluate((e) => e.tagName)) === 'SELECT')
      await f.selectOption(v);
    else await f.fill(v);
  }
  await click(name, p.locator('dialog[open]').last());
  await p.waitForTimeout(180);
};
try {
  b = await chromium.launch({ headless: true });
  r.version = b.version();
  switch (suite) {
    case 'webkit': {
      await b.close();
      b = await webkit.launch({ headless: true });
      r.version = b.version();
      await fresh(1280, demo, '');
      for (const route of routes) {
        await go(route);
        check(
          route + ' WebKit',
          !(await content()).includes('页面载入失败') &&
            (await p.evaluate(
              () => document.documentElement.scrollWidth <= innerWidth,
            )),
        );
      }
      await go('review');
      await p.getByLabel('做得好的', { exact: true }).fill('WebKit 编辑');
      await data();
      await p.reload();
      check(
        'WebKit persistence',
        (await p.getByLabel('做得好的', { exact: true }).inputValue()) ===
          'WebKit 编辑',
      );
      await shot('WebKit');

      break;
    }
    case 'data': {
      await fresh(1440, d, '');
      const other = await c.newPage();
      await other.goto(base + '#/');
      await other.locator('main h1').waitFor();
      const R = { keyboardSteps: [] },
        f = d;
      function ck(name, x, y) {
        check(name, x === y);
      }
      async function tabTo(css, txt) {
        for (let i = 0; i < 250; i++) {
          await p.keyboard.press('Tab');
          const ok = await p.evaluate(
            ({ css, txt }) => {
              const e = document.activeElement;
              return (
                e.matches(css) &&
                (txt === undefined || e.textContent.trim() === txt)
              );
            },
            { css, txt },
          );
          if (ok) {
            R.keyboardSteps.push({
              operation: 'Tab until target',
              css,
              text: txt,
              tabs: i + 1,
            });
            return;
          }
        }
        throw Error('Cannot keyboard reach ' + css + ' ' + txt);
      }
      await p.keyboard.press('q');
      await p.getByRole('dialog').waitFor();
      ck(
        'Q-opens-task-title-focus',
        await p.evaluate(() => document.activeElement.getAttribute('name')),
        'title',
      );
      await p.keyboard.insertText('测试键盘任务');
      await p.keyboard.press('Control+Enter');
      await p.getByRole('dialog').waitFor({ state: 'detached' });
      ck(
        'keyboard-created-task',
        (await data()).tasks.some((t) => t.title === '测试键盘任务'),
        true,
      );
      await other.getByText('另一标签页已更新数据').waitFor({ timeout: 4000 });
      const draftDownload = other.waitForEvent('download');
      await other.getByRole('button', { name: '导出本页草稿' }).click();
      check(
        'draft export',
        (await draftDownload).suggestedFilename().endsWith('-draft.json'),
      );
      await other.keyboard.press('q');
      await other.getByRole('dialog').waitFor();
      await other.keyboard.insertText('冲突任务');
      await other.keyboard.press('Control+Enter');
      await other.waitForTimeout(400);
      await other.close();
      const persisted = await data();
      check(
        'stale edits and export preserve newer task',
        persisted.tasks.some((t) => t.title === '测试键盘任务') &&
          !persisted.tasks.some((t) => t.title === '冲突任务'),
      );
      await tabTo('a[href="#/tasks"]');
      await p.keyboard.press('Enter');
      await p.locator('main h1').waitFor();
      await tabTo('input[type="checkbox"][aria-label="完成：测试键盘任务"]');
      await p.keyboard.press('Space');
      ck(
        'keyboard-completed-task',
        (await data()).tasks.find((t) => t.title === '测试键盘任务').status,
        'done',
      );
      await tabTo('button', '跳过');
      await p.keyboard.press('Enter');
      await p.getByRole('dialog').waitFor({ state: 'detached' });
      await tabTo('a[href="#/academic"]');
      await p.keyboard.press('Enter');
      await p.locator('main h1').waitFor();
      await tabTo('button', '添加课程');
      await p.keyboard.press('Enter');
      await p.getByRole('dialog').waitFor();
      ck(
        'keyboard-course-title-focus',
        await p.evaluate(() => document.activeElement.getAttribute('name')),
        'name',
      );
      await p.keyboard.insertText('测试键盘课程');
      await p.keyboard.press('Control+Enter');
      await p.getByRole('dialog').waitFor({ state: 'detached' });
      ck(
        'keyboard-created-course',
        (await data()).courses.some((c) => c.name === '测试键盘课程'),
        true,
      );
      await tabTo('a[href="#/projects"]');
      await p.keyboard.press('Enter');
      await p.locator('main h1').waitFor();
      await tabTo('a[href="#/projects/' + f.projects[0].id + '"]');
      await p.keyboard.press('Enter');
      await p.locator('main h1').waitFor();
      await tabTo('input[type="radio"][value="milestones"]');
      await p.keyboard.press('ArrowRight');
      await p.waitForFunction(
        () => document.querySelector('input[value=tasks]').checked,
      );
      await p.keyboard.press('ArrowRight');
      await p.waitForFunction(
        () => document.querySelector('input[value=outcomes]').checked,
      );
      ck(
        'keyboard-tab-radio-outcomes',
        await p.getByRole('radio', { name: '成果', exact: true }).isChecked(),
        true,
      );
      await tabTo('button', '添加成果');
      await p.keyboard.press('Enter');
      await p.getByRole('dialog').waitFor();
      await p.keyboard.insertText('测试键盘成果');
      await p.keyboard.press('Control+Enter');
      await p.getByRole('dialog').waitFor({ state: 'detached' });
      ck(
        'keyboard-created-outcome',
        (await data()).outcomes.some((o) => o.title === '测试键盘成果'),
        true,
      );
      await tabTo('a[href="#/settings"]');
      await p.keyboard.press('Enter');
      await p.locator('main h1').waitFor();
      await tabTo('button', '导出数据');
      const ev = p.waitForEvent('download');
      await p.keyboard.press('Enter');
      const download = await ev;
      const file = path.join(out, 'keyboard-export.json');
      await download.saveAs(file);
      const exported = JSON.parse(fs.readFileSync(file, 'utf8'));
      ck(
        'keyboard-export-contains-new-course-and-outcome',
        exported.data.courses.some((c) => c.name === '测试键盘课程') &&
          exported.data.outcomes.some((o) => o.title === '测试键盘成果'),
        true,
      );
      await p.screenshot({
        path: path.join(out, 'keyboard-export-complete.png'),
        fullPage: true,
      });

      r.keyboardSteps = R.keyboardSteps;
      check(
        'DATA01',
        /^northstar-export-\d{8}-\d{4}\.json$/.test(
          download.suggestedFilename(),
        ) &&
          exported.app === 'northstar' &&
          exported.schemaVersion === 1 &&
          !!exported.exportedAt,
      );
      const upload = async (raw) =>
        p.locator('input[type=file]').setInputFiles({
          name: 'test.json',
          mimeType: 'application/json',
          buffer: Buffer.from(raw),
        });
      const initial = await data();
      for (const raw of [
        'bad json',
        '{"app":"northstar"}',
        JSON.stringify({
          ...exported,
          data: {
            ...exported.data,
            tasks: [{ ...exported.data.tasks[0], dueDate: '12/05' }],
          },
        }),
        JSON.stringify({ ...exported, schemaVersion: 2 }),
      ]) {
        await upload(raw);
        await p.getByText('导入失败', { exact: true }).first().waitFor();
        assert.deepEqual(await data(), initial);
        check(
          'DATA03/06 unchanged',
          (await p.getByRole('dialog').count()) === 0,
        );
      }
      await click('清空全部数据');
      await p.getByRole('dialog').getByRole('textbox').fill('RESET');
      await click('确认重置');
      await p.getByRole('dialog').waitFor({ state: 'detached' });
      check('DATA02 clear', (await data()).tasks.length === 0);
      await upload(JSON.stringify(exported));
      await p.getByRole('dialog', { name: '导入预览' }).waitFor();
      await shot('import-preview');
      await click('确认替换');
      await p.getByRole('dialog').waitFor({ state: 'detached' });
      assert.deepEqual(await data(), exported.data);
      check('DATA02 round trip', true);
      await click('清空全部数据');
      await p.getByRole('dialog').getByRole('textbox').fill('RESET');
      await click('确认重置');
      await p.getByRole('dialog').waitFor({ state: 'detached' });
      check(
        'real backup',
        await p.evaluate(() => !!localStorage.getItem('northstar:v1:backup')),
      );
      await p.evaluate(() => {
        localStorage.setItem('northstar:v1:data', '{broken');
      });
      await p.reload();
      await btn('从备份恢复').waitFor();
      await shot('recover');
      check(
        'ERR02',
        await p.evaluate(() =>
          localStorage.getItem('northstar:v1:corrupt').includes('broken'),
        ),
      );
      await click('从备份恢复');
      await click('确认恢复');
      await p.getByRole('dialog').waitFor({ state: 'detached' });
      assert.deepEqual(await data(), exported.data);
      check('restored', true);
      await fresh(1280, null, '');
      const st = await data();
      check(
        'BOOT01',
        st.projects.length === 3 &&
          !st.courses.length &&
          !st.orders.length &&
          !st.outcomes.length &&
          !st.tasks.length,
      );
      await p.reload();
      assert.deepEqual(await data(), st);
      check('BOOT02', true);

      break;
    }
    case 'links': {
      await fresh(1280, null, 'settings');
      await p.getByLabel('月收入下限（元）').fill('500');
      await p.getByLabel('月收入上限（元）').fill('2000');
      await click('保存偏好');
      const initial = await data();
      await go('income');
      check('AT-SET-02', (await content()).includes('500–2000'));
      for (const project of initial.projects) {
        await go('projects/' + project.id);
        await click('编辑项目');
        const name = project.name + '复核';
        await send('编辑项目', { name, status: 'paused' });
        check(
          'AT-PRJ-07 edit',
          (await data()).projects.some(
            (x) => x.name === name && x.status === 'paused',
          ),
        );
        await go('');
        check('AT-PRJ-02', !(await content()).includes(name));
        await go('projects/' + project.id);
        await click('删除项目');
        await click('确认删除');
        check(
          'AT-PRJ-07 remove',
          !(await data()).projects.some((x) => x.id === project.id),
        );
      }
      await go('settings');
      await click('恢复初始配置');
      await p.getByRole('dialog').getByRole('textbox').fill('RESET');
      await click('确认重置');
      assert.deepEqual(
        (await data()).projects.map((x) => x.name),
        initial.projects.map((x) => x.name),
      );
      check('AT-PRJ-07 restore', initial.projects.length === 3);
      await fresh(1280, d, 'tasks');
      await click('记录用时');
      await field('taskId').selectOption('T1');
      check(
        'AT-TIME-01 default',
        (await field('category').inputValue()) === 'academic',
      );
      await field('taskId').selectOption('');
      await send('保存用时', { minutes: '60', category: 'income' });
      check(
        'AT-TIME-01',
        (await data()).timeLogs
          .filter((x) => x.category === 'income')
          .reduce((n, x) => n + x.minutes, 0) === 360,
      );
      for (const remove of [false, true]) {
        await fresh(1280, d, 'projects/P1');
        await click('删除项目');
        const choice = p.getByRole('checkbox', {
          name: /同时删除关联任务.*2 条/,
        });
        check('AT-TASK-06 default', !(await choice.isChecked()));
        if (remove) await choice.check();
        await click('确认删除');
        await go('tasks');
        const tasks = (await data()).tasks.filter((x) =>
          ['T2', 'T3'].includes(x.id),
        );
        check(
          'AT-TASK-06 ' + remove,
          remove
            ? tasks.length === 0
            : tasks.length === 2 &&
                tasks.every((x) => x.projectId === null) &&
                (await content()).includes('未关联项目'),
        );
      }
      break;
    }

    case 'edge': {
      await fresh(375, d, '');
      await p.setViewportSize({ width: 375, height: 667 });
      await p.locator('.exam-strip').waitFor();
      const focusTop = await p.locator('.focus-title').boundingBox();
      const done = await p
        .locator('.focus-section')
        .getByRole('button', { name: '完成' })
        .boundingBox();
      const quick = await p.locator('.quick-float').boundingBox();
      const allTasks = await p
        .locator('.focus-candidates .section-bar a')
        .boundingBox();
      check(
        'exam focus above dock',
        focusTop.y <= 300 && done.y + done.height < quick.y,
      );
      check(
        'candidate link clear of quick add',
        allTasks.x + allTasks.width <= quick.x ||
          allTasks.y >= quick.y + quick.height ||
          allTasks.y + allTasks.height <= quick.y,
      );
      await shot('exam-375');
      const expand = p.getByRole('button', { name: /展开其余 .* 个节点/ });
      const compactRows = await p.locator('.axis-list__source').count();
      check('mobile axis five upcoming rows', compactRows === 5);
      check(
        'axis expansion fits one row',
        (await expand.boundingBox()).height <= 48,
      );
      await expand.click();
      check(
        'axis reveals extra entries',
        (await p.locator('.axis-list__source').count()) > compactRows,
      );
      await click('收起节点');
      check(
        'axis can collapse again',
        (await p.locator('.axis-list__source').count()) === compactRows,
      );

      await go('tasks');
      await p.setViewportSize({ width: 375, height: 812 });
      await p.getByRole('searchbox').fill('交实验报告');
      check(
        'filtered task count',
        (await p.locator('.task-ledger > li').count()) === 1,
      );
      const logTime = await p
        .getByRole('button', { name: '记录用时', exact: true })
        .last()
        .boundingBox();
      check(
        'time entry clear of quick add',
        logTime.x + logTime.width < quick.x,
      );
      await go('');
      await p.waitForTimeout(1600);
      await c.setOffline(true);
      for (const route of ['career', 'income', 'review']) {
        await go(route);
        check(
          'offline ' + route,
          (await p.locator('main h1').innerText())
            .toLowerCase()
            .includes(route),
        );
      }
      await c.setOffline(false);
      // Keep expected request failures on an isolated page.
      const retryPage = await c.newPage();
      retryPage.setDefaultTimeout(5000);
      await retryPage.route('**/Career-*.js*', (route) => route.abort());
      await retryPage.goto(base + '#/career');
      await retryPage.getByText('页面载入失败').waitFor();
      const documentHandle = await retryPage.evaluateHandle(() => document);
      await retryPage.unroute('**/Career-*.js*');
      await retryPage.getByText('重试打开当前页').click();
      await retryPage
        .locator('main h1')
        .filter({ hasText: 'Career' })
        .waitFor();
      check(
        'retry without document reload',
        await documentHandle.evaluate((original) => original === document),
      );
      await retryPage.close();

      await fresh(1280, d, '');
      check(
        'AT-A11Y-06',
        await p.evaluate(
          () =>
            matchMedia('(prefers-reduced-motion: reduce)').matches &&
            [...document.querySelectorAll('main *')].every((e) => {
              const s = getComputedStyle(e);
              return (
                s.animationName === 'none' &&
                s.transitionDuration
                  .split(',')
                  .every((t) => parseFloat(t) <= 0.001)
              );
            }),
        ),
      );
      await go('settings');
      await p.getByLabel('考试期阈值（天）').fill('5');
      await click('保存偏好');
      await data();
      await go('tasks');
      const row = p
        .locator('li')
        .filter({ has: p.getByRole('heading', { name: '写路由' }) })
        .last();
      check('AT-SET-01', (await row.innerText()).includes('得分 25'));
      for (const title of [
        '长'.repeat(500),
        'n'.repeat(500),
        '<script>window.testInjection=1</script> 🧭\nNext',
      ]) {
        const fixture = structuredClone(d);
        fixture.tasks[0].title = title;
        await fresh(375, fixture, 'tasks');
        const item = p
          .locator('li')
          .filter({ has: p.locator('h3', { hasText: title.slice(0, 24) }) })
          .last();
        await item.waitFor();
        check(
          'AT-EDGE-01/02 text',
          (await item.locator('h3').textContent()) === title &&
            (await p.evaluate(
              () =>
                !window.testInjection &&
                document.documentElement.scrollWidth <= innerWidth,
            )),
        );
        if (title.length === 500) {
          await click('编辑', item);
          check(
            'AT-EDGE-01 full',
            (await field('title').inputValue()) === title,
          );
        }
      }
      break;
    }

    case 'actions': {
      r.actions = [];
      // Active navigation and selected filters intentionally keep their current value.
      // Skip links change keyboard focus. No external destination is visited.
      await fresh(1280, demo, '');
      const selector = 'button:visible, [role=button]:visible, a:visible';
      const snap = () =>
        p.evaluate(() =>
          JSON.stringify([
            location.href,
            Array.from(document.querySelectorAll('[aria-pressed]'), (e) =>
              e.getAttribute('aria-pressed'),
            ),
            document.body.innerText,
            document.querySelectorAll('dialog[open]').length,
            Array.from(
              document.querySelectorAll('input,select,textarea'),
              (e) => [e.value, e.checked],
            ),
            localStorage.getItem('northstar:v1:data'),
            document.activeElement?.tagName === 'MAIN',
          ]),
        );
      let downloads = 0,
        choosers = 0;
      const actionRoutes = [...routes, 'career/roles/R1', 'recover'];
      const shard = process.argv[3];
      if (shard !== undefined) assert.match(shard, /^[0-5]$/);
      for (const [routeIndex, route] of actionRoutes.entries()) {
        if (shard !== undefined && routeIndex % 6 !== Number(shard)) continue;
        if (route === 'career/roles/R1') await fresh(1280, d, route);
        // A role fixture opens a new page. Observe events on each active page once.
        if (!p.listenerCount('download')) p.on('download', () => downloads++);
        if (!p.listenerCount('filechooser'))
          p.on('filechooser', () => choosers++);
        const reset = async () => {
          await p.evaluate(() => {
            sessionStorage.removeItem('seeded');
          });
          if (route === 'recover')
            await p.evaluate(() => {
              sessionStorage.seeded = 'yes';
              localStorage.setItem('northstar:v1:data', '{broken');
            });
          await p.goto('about:blank');
          await p.goto(base + '#/' + route);
          await p.locator('main h1').waitFor();
          await p.evaluate(() => document.fonts.ready);
          await p.waitForTimeout(40);
        };
        await reset();
        const all = p.locator(selector);
        const count = await all.count();
        for (let i = 0; i < count; i++) {
          if (i) await reset();
          const elem = all.nth(i);
          const item = await elem.evaluate((e) => ({
            name: e.textContent.trim(),
            href: e.getAttribute('href'),
            disabled: e.disabled,
            reason: document.getElementById(e.getAttribute('aria-describedby'))
              ?.innerText,
            selected: e.getAttribute('aria-pressed') === 'true',
            class: e.className,
          }));
          const entry = { route, i, ...item };
          r.actions.push(entry);
          if (item.disabled) {
            entry.ok = !!item.reason;
            entry.disabledReason = item.reason;
            continue;
          }
          if (item.href && !item.href.startsWith('#')) {
            entry.exception = 'outside navigation excluded';
            continue;
          }
          const before = await snap(),
            n = downloads + choosers;
          try {
            if (item.href === '#main-content') {
              await elem.focus();
              await p.keyboard.press('Enter');
              entry.ok = await p.evaluate(
                () => document.activeElement?.id === 'main-content',
              );
              continue;
            }
            await elem.click({ timeout: 2500 });
            await p.waitForTimeout(65);
            entry.ok = before !== (await snap()) || downloads + choosers > n;
            if (!entry.ok) {
              await p.waitForTimeout(340);
              entry.ok = before !== (await snap()) || downloads + choosers > n;
            }
            if (!entry.ok && (item.href === '#/' + route || item.selected))
              entry.exception = 'current route or active selection';
          } catch (e) {
            entry.error = e.message.slice(0, 170);
          }
        }
        fs.writeFileSync(
          path.join(out, 'actions.json'),
          JSON.stringify(r.actions, null, 2),
        );
      }
      const bad = r.actions.filter((e) => !e.ok && !e.exception);
      console.log(
        'QG05',
        r.actions.length,
        bad.length,
        JSON.stringify(bad.slice(0, 3)),
      );
      check('AT-QG-05', bad.length === 0);

      break;
    }
    case 'review': {
      for (const width of [375, 768, 1280]) {
        await fresh(width, d, 'career/skills');
        const sql = p.locator('.skill-row').filter({ hasText: 'SQL' });
        await sql.locator('summary').click();
        await click('编辑技能', sql);
        await send('编辑技能', { selfLevel: '3', note: '查询练习' });
        await go('review');
        let t = await content();
        check(
          'CAR02 SQL change',
          t.includes('SQL·2→3') && t.includes('查询练习'),
        );
        check(
          'REV01 stats',
          [
            '完成笔记',
            '完成复盘',
            '90',
            '60',
            '300',
            '本周没有新增成果',
            '本周实收¥300',
          ].every((k) => t.includes(k)),
        );
        check(
          'REV06',
          t.includes('由本地数据统计') && !/AI分析|智能洞察/.test(t),
        );
        await shot('review' + width);
        for (const label of ['做得好的', '卡住的', '学到的'])
          await p.getByLabel(label, { exact: true }).fill('测试' + label);
        await data();
        await p.reload();
        await p.locator('main h1').waitFor();
        for (const label of ['做得好的', '卡住的', '学到的'])
          check(
            'REV02 ' + label,
            (await p.getByLabel(label, { exact: true }).inputValue()) ===
              '测试' + label,
          );
        for (const v of [
          { taskId: 'T6' },
          { text: '复习计划' },
          { text: '下周练习' },
        ]) {
          await click('添加优先事项');
          await send('添加优先事项', v);
        }
        check(
          'REV03 cap',
          (await content()).includes('已达三条上限') &&
            (await btn('添加优先事项').count()) === 0,
        );
        await click('转为任务');
        const a = await data();
        check(
          'REV03 task',
          a.weeklyReviews[0].nextPriorities[1].taskId === a.tasks.at(-1).id &&
            a.tasks.at(-1).title === '复习计划',
        );
        await click('定稿');
        await click('确认定稿');
        const snap = (await data()).weeklyReviews[0].snapshot;
        check('REV04 snapshot', snap.completed.length === 2);
        await go('tasks');
        await p
          .getByRole('checkbox', { name: '完成：整理资料' })
          .locator('..')
          .click();
        await click('跳过');
        check(
          'source changed',
          (await data()).tasks.find((t) => t.id === 'T6').status === 'done',
        );
        await go('review');
        await p.getByLabel('学到的', { exact: true }).fill('定稿后编辑');
        await data();
        await p.reload();
        await p.locator('main h1').waitFor();
        assert.deepEqual((await data()).weeklyReviews[0].snapshot, snap);
        check(
          'REV04 locked',
          (await content()).includes('已定稿') &&
            (await content()).includes('完成任务·2项') &&
            (await p.getByLabel('学到的', { exact: true }).inputValue()) ===
              '定稿后编辑',
        );
        await shot('final' + width);
        await p.getByRole('link', { name: '上一周' }).click();
        await p.waitForURL('**/#/review/2026-11-23');
        check('REV05 prev', (await content()).includes('2026-11-23'));
        await p.getByRole('link', { name: '回到本周' }).click();
        await p.waitForURL('**/#/review');
        check('REV05 current', (await content()).includes('历史周'));
        await go('review/2026-12-07');
        check('future unlocked', (await btn('定稿').count()) === 0);
        await go('review/2026-12-01');
        check(
          'noncanonical week',
          (await content()).includes('2026-11-30至2026-12-06·已定稿'),
        );
        await go('');
        check(
          'OV',
          (await content()).includes('56%') &&
            (await content()).includes('¥300'),
        );
      }

      break;
    }
    case 'career': {
      for (const width of [375, 768, 1280]) {
        await fresh(width);
        let t = await content();
        check(
          'CAR06 ' + width,
          t.includes('56%') &&
            t.includes('89%') &&
            t.indexOf('SQL') < t.indexOf('FastAPI') &&
            t.indexOf('FastAPI') < t.indexOf('Docker'),
        );
        await shot('career' + width);
        for (const route of [
          'career/skills',
          'career/applications',
          'career/roles/R1',
          'income',
          '',
        ]) {
          await go(route);
          check(
            'width ' + width + route,
            await p.evaluate(
              () => document.documentElement.scrollWidth <= innerWidth,
            ),
          );
          await shot((route || 'overview').replaceAll('/', '-') + width);
          t = await content();
          if (route === 'income')
            check(
              'INC05-06',
              t.includes('300元') &&
                t.includes('5小时') &&
                t.includes('¥60/小时') &&
                t.includes('在区间内'),
            );
          if (route === '')
            check(
              'OV07-08',
              t.includes('56%') && t.includes('89%') && t.includes('¥300'),
            );
        }
      }
      await go('career');
      await click('创建学习任务');
      await p.waitForURL('**/#/tasks*');
      await go('career');
      await click('定位已有学习任务');
      check(
        'CAR07',
        (await data()).tasks.filter((t) => t.skillIds.includes('S3')).length ===
          1,
      );
      await go('career/skills');
      const skill = (name) =>
        p.locator('details.skill-row').filter({ hasText: name });
      await skill('SQL').locator('summary').click();
      check('CAR11', (await content()).includes('仅自评'));
      await click('编辑技能', skill('SQL'));
      await send('编辑技能', { selfLevel: '3' });
      check(
        'CAR02',
        (await data()).skillChanges.some((s) => s.from === 2 && s.to === 3),
      );
      await click('添加成果', skill('SQL'));
      await send('添加成果', { title: 'SQL演练', claimLevel_0: '3' });
      check(
        'PRJ05',
        (await skill('SQL').innerText()).includes('证据 3') &&
          (await p.locator('body').innerText()).includes('从 0 升到 3'),
      );
      await click('删除', skill('SQL').locator('li'));
      await click('确认删除');
      check('PRJ05 reset', (await skill('SQL').innerText()).includes('证据 0'));
      await skill('Docker').locator('summary').click();
      await click('添加成果', skill('Docker'));
      await send('添加成果', { title: 'Docker练习', claimLevel_0: '2' });
      check('CAR05', (await skill('Docker').innerText()).includes('证据 2'));
      await click('删除', skill('Docker').locator('li'));
      await click('确认删除');
      check(
        'CAR05 rollback',
        (await skill('Docker').innerText()).includes('证据 0'),
      );
      await go('career/applications');
      await click('添加投递');
      await send('添加投递', {
        company: '验收公司',
        roleTitle: '开发',
        deadline: '2027-03-10',
      });
      await click('验收公司 · 开发');
      await click('添加面试');
      await field('round').fill('面试草稿');
      await p.keyboard.press('Escape');
      await click('继续编辑');
      check(
        'draft protected',
        (await field('round').inputValue()) === '面试草稿',
      );
      await send('添加面试', {
        date: '2026-12-08',
        round: '初试',
        reflection: '复盘内容',
      });
      check('CAR09', (await data()).interviews.length === 1);
      await shot('interview');
      await click('删除', p.locator('dialog[open] li').first());
      await click('确认删除');
      await click('撤销');
      check('interview undo', (await data()).interviews.length === 1);
      await click('编辑投递');
      await send('编辑投递', { status: 'applied' });
      await click('已投递 1');
      check('CAR08/10', (await content()).includes('验收公司'));
      await click('验收公司 · 开发');
      await click('删除', p.locator('dialog[open] .actions').first());
      check(
        'cascade preview',
        (await p.locator('dialog[open]').last().innerText()).includes(
          '面试记录 1',
        ),
      );
      await click('确认删除');
      check('cascade delete', (await data()).interviews.length === 0);
      await click('撤销');
      check('cascade undo', (await data()).interviews.length === 1);
      await go('');
      check(
        'CAR08 exact deadline',
        (await content()).includes('2027-03-10投递截止'),
      );
      await click('以列表查看');
      await p.locator('.axis-list__interview a').first().click();
      await p.getByRole('dialog').waitFor();
      check(
        'OV09 interview',
        (await p.getByRole('dialog').innerText()).includes('初试'),
      );
      await fresh(375, null, 'income');
      check(
        'INC01/07',
        (await content()).includes('尚无收入记录') &&
          (await data()).incomeDirections.length === 3,
      );
      await click('添加订单');
      await send('添加订单', { title: '验收订单' });
      check('INC04', (await data()).orders[0].status === 'inquiry');
      await click('编辑订单');
      await send('编辑订单', {
        status: 'paid',
        receivedAmount: '300',
        receivedOn: '2026-12-01',
      });
      check('paid', (await content()).includes('300元'));
      await click('添加想法');
      await send('添加想法', {
        title: '验收工具',
        directionId: (await data()).incomeDirections[0].id,
      });
      await click('转为工具项目');
      await p.waitForURL('**/#/projects/*');
      await go('income');
      check(
        'INC02/03',
        (await content()).includes('开发中') &&
          (await data()).projects.at(-1).kind === 'tool',
      );
      const converted = await data();
      check(
        'direction',
        converted.projects.at(-1).directionId ===
          converted.incomeDirections[0].id,
      );
      await go('career/skills');
      check(
        'CAR01',
        (await data()).skills.every((s) => s.selfLevel === null),
      );
      await go('career');
      await p.getByRole('link', { name: '查看全部要求' }).first().click();
      await btn('编辑要求').waitFor();
      check('CAR04', (await content()).includes('通用起点，非实时数据'));
      await click('编辑要求');
      await send('编辑要求', { level: '4' });
      check(
        'seed edited',
        (await data()).roles[0].requirements[0].requiredLevel === 4,
      );
      await go('career');
      await click('添加岗位');
      await send('添加岗位', { name: '验收岗位' });
      await clickLink();
      await btn('录入岗位要求').waitFor();
      async function clickLink() {
        await p.getByText('录入岗位要求', { exact: true }).last().click();
      }
      for (const s of (await data()).skills.slice(0, 3)) {
        await click('录入岗位要求');
        await send('录入岗位要求', { skillId: s.id });
      }
      check('CAR03', (await content()).includes('基于3条要求'));
      await click('录入岗位要求');
      await send('录入岗位要求', { skillId: (await data()).skills[0].id });
      check(
        'EDGE06',
        (await p.locator('body').innerText()).includes('该岗位已有此技能要求'),
      );

      break;
    }
    case 'perf': {
      const large = fixedWeek();
      large.tasks = Array.from({ length: 5000 }, (_, i) => ({
        ...record('t' + i),
        title: '任务' + i,
        priority: 2,
        kind: 'general',
        skillIds: [],
        status: i % 2 ? 'todo' : 'doing',
      }));
      large.timeLogs = Array.from({ length: 20000 }, (_, i) => ({
        ...record('l' + i),
        taskId: 't' + (i % 5000),
        minutes: 1,
        category: 'tech',
        date: '2026-12-01',
      }));
      await fresh(1280, large, '');
      check('overview', (await p.locator('.focus-title').count()) === 1);
      r.bytes = await p.evaluate(
        () => localStorage.getItem('northstar:v1:data').length,
      );
      r.render = await p.evaluate(async () => {
        const t = performance.now();
        location.hash = '#/tasks';
        while (
          !document.querySelector('.task-row') &&
          performance.now() - t < 5000
        )
          await new Promise(requestAnimationFrame);
        await new Promise(requestAnimationFrame);
        return performance.now() - t;
      });
      await p.locator('.task-row').first().waitFor();
      r.filter = await p.evaluate(async () => {
        const t = performance.now();
        const f = document.querySelector('.task-filters select');
        f.value = 'doing';
        f.dispatchEvent(new Event('change', { bubbles: true }));
        await new Promise(requestAnimationFrame);
        await new Promise(requestAnimationFrame);
        return performance.now() - t;
      });
      console.log('PERF', r.bytes, r.render, r.filter);
      check('filter', (await content()).includes('2500条记录'));
      await p.getByText(/查看更多任务/).click();
      await p.getByText(/查看更多工时/).click();
      check(
        'more',
        (await p.locator('.task-row').count()) === 48 &&
          (await p.locator('.time-ledger li').count()) === 48,
      );
      check('QG07', r.render <= 200 && r.filter <= 200);

      break;
    }
    case 'layout': {
      r.layouts = [];
      r.axe = [];
      r.touch = [];
      r.focus = [];
      async function scan(route, width) {
        const x = await p.evaluate(() => {
          const nodes = Array.from(
            document.querySelectorAll(
              'button,a,input,select,textarea,summary,[tabindex="0"]',
            ),
          ).filter(
            (e) =>
              e.getClientRects().length &&
              !e.disabled &&
              !e.closest('[inert]') &&
              (!e.closest('details:not([open])') || e.tagName === 'SUMMARY'),
          );
          const touch = [],
            focus = [];
          for (const e of nodes) {
            const target =
              (e.matches('input[type=checkbox], input[type=radio]')
                ? e.closest('label')
                : null) || e;
            const box = target.getBoundingClientRect(),
              name = (
                e.innerText ||
                e.getAttribute('aria-label') ||
                e.outerHTML
              ).slice(0, 70);
            if (
              (box.width < 43.99 || box.height < 43.99) &&
              !e.closest('p') &&
              !e.classList.contains('skip-link')
            )
              touch.push({ name, w: box.width, h: box.height });
            if (innerWidth === 375) {
              e.focus({ preventScroll: true });
              if (
                e === document.activeElement &&
                (!e.nextElementSibling ||
                  getComputedStyle(e.nextElementSibling).outlineStyle ===
                    'none') &&
                getComputedStyle(e).outlineStyle === 'none' &&
                getComputedStyle(target).outlineStyle === 'none'
              )
                focus.push(name);
            }
          }
          return {
            overflow: document.documentElement.scrollWidth - innerWidth,
            touch,
            focus,
            count: nodes.length,
            heading: document.querySelector('main h1').innerText,
            fonts: [
              ...new Set(
                [...document.querySelectorAll('body *')].map(
                  (e) => getComputedStyle(e).fontFamily,
                ),
              ),
            ],
            emoji: /\p{Extended_Pictographic}/u.test(document.body.innerText),
          };
        });
        r.layouts.push({ route, width, ...x });
        if (x.overflow || x.emoji)
          console.log('layout', width, route, x.overflow, x.emoji);
        if (width === 375 && x.touch.length)
          r.touch.push({ route, t: x.touch });
        if (width === 375 && x.focus.length)
          r.focus.push({ route, f: x.focus });
        if (width === 1280 || width === 375) {
          await p.evaluate(() => window.scrollTo(0, 0));
          await shot(width + '-' + (route || 'overview').replaceAll('/', '-'));
          await p.evaluate(
            fs.readFileSync(
              createRequire(
                import.meta.resolve('@axe-core/playwright'),
              ).resolve('axe-core/axe.min.js'),
              'utf8',
            ),
          );
          const result = await p.evaluate(async () =>
            (await window.axe.run()).violations.map((v) => ({
              id: v.id,
              impact: v.impact,
              nodes: v.nodes.map((n) => n.target),
            })),
          );
          r.axe.push({ route, width, result });
        }
      }
      for (const w of [375, 390, 720, 768, 1024, 1280, 1440]) {
        await fresh(w, demo, '');
        for (const route of routes) {
          await go(route);
          await scan(route, w);
          if (route === 'income')
            check(
              'VIS06 no empty weekly marker ' + w,
              (await content()).includes('本周尚无副业工时记录') &&
                (await p.locator('.path-meters svg').count()) === 0,
            );
        }
        await fresh(w, d, 'career/roles/R1');
        await scan('career/roles/R1', w);
        await p.evaluate(() =>
          localStorage.setItem('northstar:v1:data', '{broken'),
        );
        await p.reload();
        await p.getByRole('heading', { name: '恢复本地数据' }).waitFor();
        await scan('recover', w);
      }
      check(
        'AT-RSP-01',
        r.layouts.every((x) => !x.overflow),
      );
      check(
        'AT-RSP-02/AT-A11Y-03',
        r.touch.length === 0 && r.focus.length === 0,
      );
      check(
        'AT-A11Y-01',
        !r.axe.some((row) =>
          row.result.some((v) => ['critical', 'serious'].includes(v.impact)),
        ),
      );
      console.log(
        'touch',
        JSON.stringify(r.touch).slice(0, 550),
        'focus',
        JSON.stringify(r.focus).slice(0, 260),
        'axe',
        JSON.stringify([
          ...new Set(r.axe.flatMap((a) => a.result.map((v) => v.id))),
        ]),
      );

      break;
    }
    default:
      throw Error('Unknown suite: ' + suite);
  }
  check('no console, request or page failures', r.issues.length === 0);
} catch (e) {
  r.error = e.stack;
  console.error(e);
  process.exitCode = 1;
  if (p && !p.isClosed()) {
    await shot('stop').catch(() => {});
    r.last = await p
      .locator('body')
      .innerText()
      .catch(() => null);
  }
} finally {
  await b?.close();
  await svc.close();
  r.end = new Date();
  fs.writeFileSync(path.join(out, 'results.json'), JSON.stringify(r, null, 2));
  console.log(r.version, r.checks.length, r.issues.slice(0, 2), r.shots.length);
}
