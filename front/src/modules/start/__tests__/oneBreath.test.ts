import { connect, Refused } from 'scope';

/** `closed` is refused, with all that is asked beside it. */
const world = () => {
  const calls: string[][] = [];
  globalThis.fetch = jest.fn(async (_, how) => {
    const { steps } = JSON.parse(how?.body as string) as { steps: { do: string; with: { kind?: string } }[] };
    calls.push(steps.map((step) => step.with.kind ?? step.do));
    if (steps.some((step) => step.with.kind === 'closed'))
      return { ok: false, status: 403, json: async () => ({ code: 'forbidden', sentence: 'It is closed to you.' }) };

    return { ok: true, status: 200, json: async () => ({ answers: steps.map((step) => ({ rows: [{ id: step.with.kind }], rests: [] })) }) };
  }) as unknown as typeof fetch;

  return { calls, scope: connect() };
};
const find = (scope: ReturnType<typeof connect>, kind: string) => scope.find(kind as 'task', { fields: ['title'] }).then(({ rows }) => rows[0].id);

it('asks in one call what a page wants to know in one breath', async () => {
  const { calls, scope } = world();
  expect(await Promise.all([find(scope, 'task'), find(scope, 'deal'), find(scope, 'task')])).toEqual(['task', 'deal', 'task']);
  expect(calls).toEqual([['task', 'deal']]);

  await find(scope, 'note');
  expect(calls).toHaveLength(2);
});

it('lets nobody go without an answer since another was refused', async () => {
  const { calls, scope } = world();
  const [task, closed] = await Promise.allSettled([find(scope, 'task'), find(scope, 'closed')]);
  expect(task).toEqual({ status: 'fulfilled', value: 'task' });
  expect(closed.status === 'rejected' && closed.reason instanceof Refused && closed.reason.refusal.code).toBe('forbidden');
  expect(calls).toEqual([['task', 'closed'], ['task'], ['closed']]);
});

it('never lets what changes something wait or share its call', async () => {
  const { calls, scope } = world();
  await Promise.all([find(scope, 'task'), scope.act('undo', { call: 'call 1' }), find(scope, 'deal')]);
  expect(calls).toContainEqual(['undo']);
});
