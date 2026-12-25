import { oncePressed } from '@/records/oncePressed';

it('takes two presses for one while it is on its way and as the two of a double click, and later ones as they come', async () => {
  let now = 1_000;
  jest.spyOn(performance, 'now').mockImplementation(() => now);
  const answers: (() => void)[] = [];
  const press = () =>
    oncePressed(() => new Promise<void>((done) => void answers.push(done)));

  const first = press();
  now += 5_000;
  await press();
  expect(answers).toHaveLength(1);
  answers[0]();
  await first;

  const second = press();
  answers[1]();
  await second;
  now += 200;
  await press();
  expect(answers).toHaveLength(2);
  now += 800;
  void press();
  expect(answers).toHaveLength(3);
  jest.restoreAllMocks();
});
