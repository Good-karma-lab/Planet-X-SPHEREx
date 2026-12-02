import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { h, render, type VNode } from 'preact';
import { handTask, type Task } from '../../src/lib/account';
import { useLabTask, type LabTaskView, type TaskArgs } from '../../src/screens/lab/task';

// 2 Dec 2026, a launch blocker: a guest's last answer opened the sign-in popup, and a guest who closed it stayed on the question with
// no way on. Now the popup has "Not now" (closing it is the same): the task shows as finished, nothing is sent to the service, and
// "Next" opens the next task. Most people from Product Hunt come as guests.

let posts: string[] = [];
let asked: string[] = [];

beforeEach(() => {
  vi.useFakeTimers();
  posts = [];
  asked = [];
  (globalThis as { requestAnimationFrame?: unknown }).requestAnimationFrame = (f: () => void) => setTimeout(f, 0);
  // a page's address, enough for the sign-in link (returnTo) and the lab's own address reading
  (globalThis as { location?: unknown }).location = { hash: '#/lab?task=t_red&kind=finding', href: 'http://localhost/#/lab' };
  (globalThis as { history?: unknown }).history = { replaceState() {} };
  globalThis.fetch = vi.fn(async (url: string, init?: RequestInit) => {
    const u = String(url);
    if (init?.method === 'POST') posts.push(u);
    asked.push(u);
    if (u.startsWith('/api/tasks/next')) {
      const kind = new URLSearchParams(u.split('?')[1]).get('kind');
      const t = kind === 'cell' ? { id: 't_next_cell', kind: 'cell', cell_id: '275-0100', quarter: 'NW', ra: 1, dec: 2 } : { id: 't_next', kind: 'finding', finding_id: 'red:next', ra: 30, dec: 4 };
      return new Response(JSON.stringify({ task: t }), { status: 200 });
    }
    return new Response('{}', { status: 200 });
  }) as unknown as typeof fetch;
});
afterEach(() => vi.useRealTimers());

const page = () =>
  ({ childNodes: [], firstChild: null, ownerDocument: null, nodeType: 1, insertBefore() {}, appendChild() {}, removeChild() {} }) as unknown as Element;

/** the first node of the panel's tree whose props pass `ok` (components are not rendered: their props are read) */
function find(n: unknown, ok: (p: Record<string, unknown>) => boolean): Record<string, unknown> | null {
  if (Array.isArray(n)) {
    for (const x of n) {
      const f = find(x, ok);
      if (f) return f;
    }
    return null;
  }
  if (!n || typeof n !== 'object') return null;
  const p = ((n as VNode).props ?? {}) as Record<string, unknown>;
  if (ok(p)) return p;
  return find(p['children'], ok);
}
const byTest = (v: LabTaskView, id: string) => find(v.panel, (p) => p['data-testid'] === id);
const text = (n: unknown): string =>
  Array.isArray(n) ? n.map(text).join('') : typeof n === 'string' || typeof n === 'number' ? String(n) : n && typeof n === 'object' ? text((n as VNode).props?.children) : '';

async function guestTask(task: Task, params: Record<string, string>, extra: Record<string, unknown> = {}) {
  handTask(task);
  const opened: Record<string, string>[] = [];
  let view: LabTaskView | null = null;
  const args = {
    params,
    open: (p: Record<string, string>) => opened.push(p),
    ra: 10,
    dec: 5,
    fieldKey: null,
    marksHere: [],
    pass: 0,
    passesTotal: 3,
    ready: true,
    shown: true,
    square: { canCount: false, why: 'Sign in to count your look', confirm: async () => false },
    ...extra,
  } as unknown as TaskArgs;
  function Lab() {
    view = useLabTask(args);
    return null;
  }
  const root = page();
  render(h(Lab, {}), root);
  await vi.advanceTimersByTimeAsync(300);
  return { opened, view: () => view!, root };
}

const notNow = async (v: () => LabTaskView) => {
  const popup = find(v().panel, (p) => p['later'] === 'Not now');
  expect(popup, 'the sign-in popup with "Not now"').not.toBeNull();
  (popup!['onClose'] as () => void)();
  await vi.advanceTimersByTimeAsync(300);
};

test('a guest: answer, the sign-in popup, "Not now": the task is finished, nothing is sent, "Next" opens another finding', async () => {
  const red = {
    id: 't_red',
    kind: 'finding',
    finding_id: 'red:953aa6260b24',
    ra: 10,
    dec: 5,
    series: { id: 'red', steps: [{ id: 'shape', question: 'A sharp dot, or a fuzzy patch?', show: 'picture', answers: [{ id: 'dot', label: 'A sharp dot', result: 'point' }] }] },
  } as unknown as Task;
  const lab = await guestTask(red, { task: 't_red', kind: 'finding', finding: 'red:953aa6260b24' });
  const dot = byTest(lab.view(), 'task-answer-dot');
  (dot!['onClick'] as () => void)();
  await vi.advanceTimersByTimeAsync(300);
  expect(byTest(lab.view(), 'task-done')).toBeNull(); // the popup first
  await notNow(lab.view);
  const done = byTest(lab.view(), 'task-done');
  expect(done).not.toBeNull();
  expect(text(done!['children'])).toContain('Your answer is not counted without a sign-in');
  expect(text(done!['children'])).toContain('Sign in to count it');
  const next = byTest(lab.view(), 'task-next');
  expect(text(next!['children'])).toBe('Next: another finding');
  (next!['onClick'] as () => void)();
  expect(lab.opened.at(-1)?.['task']).toBe('t_next');
  expect(posts).toEqual([]); // nothing of a guest's is written
  render(null, lab.root);
});

test('a guest on a square: "Nothing here", "Not now", "Next" takes another square', async () => {
  const cell = { id: 't_cell', kind: 'cell', cell_id: '275-0150', quarter: 'SE', ra: 10, dec: 5 } as unknown as Task;
  const lab = await guestTask(cell, { task: 't_cell', kind: 'cell', cell: '275-0150', quarter: 'SE' });
  const nothing = byTest(lab.view(), 'task-nothing');
  (nothing!['onClick'] as () => void)();
  await vi.advanceTimersByTimeAsync(300);
  await notNow(lab.view);
  const done = byTest(lab.view(), 'task-done');
  expect(text(done!['children'])).toContain('Your answer is not counted without a sign-in');
  const next = byTest(lab.view(), 'task-next');
  expect(text(next!['children'])).toBe('Next: another square');
  (next!['onClick'] as () => void)();
  await vi.advanceTimersByTimeAsync(300);
  expect(lab.opened.at(-1)?.['task']).toBe('t_next_cell');
  expect(posts).toEqual([]);
  render(null, lab.root);
});

test('a guest on a lead inside a square: no sign-in popup there, the lead is answered and the square goes on (П2, it asked twice)', async () => {
  const red = {
    id: 't_red',
    kind: 'finding',
    finding_id: 'red:953aa6260b24',
    ra: 10,
    dec: 5,
    series: { id: 'red', steps: [{ id: 'shape', question: 'A sharp dot, or a fuzzy patch?', show: 'picture', answers: [{ id: 'dot', label: 'A sharp dot', result: 'point' }] }] },
  } as unknown as Task;
  const lab = await guestTask(red, { task: 't_red', kind: 'finding', finding: 'red:953aa6260b24' }, { embedded: true });
  const step1 = byTest(lab.view(), 'task-answer-dot');
  (step1!['onClick'] as () => void)();
  await vi.advanceTimersByTimeAsync(300);
  expect(find(lab.view().panel, (p) => p['later'] === 'Not now')).toBeNull();
  const done = byTest(lab.view(), 'task-done');
  expect(text(done!['children'])).toContain('Your answer is not counted without a sign-in');
  expect(posts).toEqual([]);
  render(null, lab.root);
});
