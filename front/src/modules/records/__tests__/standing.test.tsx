import {
  act,
  fireEvent,
  render,
  renderHook,
  screen,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useEffect, useState } from 'react';
import { flushSync } from 'react-dom';
import {
  drawsWith,
  hold,
  rowsAsStood,
  scope,
  standing,
  useAnswer,
  whenMissed,
} from 'scope';

type Row = { id: string; has?: string };

const HIGH = 20;
let hear: (now: { rows: Row[] }) => void;
const pressed = jest.fn();

/** A list whose rows stand below each other, where the browser would have them. */
const List = () => {
  const [rows, setRows] = useState<Row[]>([]);
  useEffect(() => {
    const one = standing<{ rows: Row[] }>(({ rows }) => setRows(rows), rowsAsStood);
    hear = one.hear;
    return one.leave;
  }, []);

  return rows.map(({ id, has }, n) => (
    <div
      key={id}
      data-row={id}
      ref={(one) => {
        if (one)
          one.getBoundingClientRect = () => new DOMRect(0, n * HIGH, 100, HIGH);
      }}
      onClick={() => pressed(id)}
    >
      {id} {has}
    </div>
  ));
};

const say = (...rows: (string | Row)[]) =>
  act(async () =>
    hear({ rows: rows.map((one) => (typeof one === 'string' ? { id: one } : one)) }),
  );
const passes = (ms: number) =>
  act(async () => void (await new Promise((then) => setTimeout(then, ms))));
/** Until the rows have been seen where they are and nobody can have the ones before in mind, however busy the machine is. */
const settled = async () => {
  await act(async () => {
    for (let n = 0; n < 3; n++) await new Promise(requestAnimationFrame);
  });
  await passes(350);
};
/** Has no time pass while something is done. */
const atOnce = async (does: () => Promise<unknown>) => {
  const clock = jest
    .spyOn(performance, 'now')
    .mockReturnValue(performance.now());
  await does();
  clock.mockRestore();
};
const shown = () =>
  [...document.querySelectorAll('[data-row]')].map((one) =>
    one.textContent?.trim(),
  );
/** Presses where the row with this number stands. */
const press = (n: number) =>
  userEvent.pointer([
    {
      keys: '[MouseLeft]',
      target: document.querySelectorAll('[data-row]')[n],
      coords: { clientX: 5, clientY: n * HIGH + 5 },
    },
  ]);

beforeEach(async () => {
  pressed.mockClear();
  globalThis.DOMRect ??= class {
    constructor(
      readonly left: number,
      readonly top: number,
      readonly width: number,
      readonly height: number,
    ) {}
    get right() {
      return this.left + this.width;
    }
    get bottom() {
      return this.top + this.height;
    }
  } as unknown as typeof DOMRect;
  render(<List />);
  await say('a', 'b', 'c');
  await settled();
});

it('leaves rows where they are while a box is open in one, with what each has now', async () => {
  const letGo = hold();
  await say('new', { id: 'b', has: 'more' }, 'a');
  expect(shown()).toEqual(['a', 'b more', 'c']);
  letGo();
  await passes(100);
  expect(shown()).toEqual(['new', 'b more', 'a']);
});

it('leaves rows where they are from when the button goes down until the press is over', async () => {
  const row = document.querySelector('[data-row="a"]')!;
  fireEvent.pointerDown(row);
  await say('new', 'a');
  expect(shown()).toEqual(['a', 'b', 'c']);
  fireEvent.pointerUp(row);
  await passes(20);
  expect(shown()).toEqual(['a', 'b', 'c']);
  fireEvent.click(row);
  await passes(20);
  expect(shown()).toEqual(['new', 'a']);
});

it('leaves rows where they are while the pointer is on its way, but not after a press, when somebody waits for what that does', async () => {
  const move = () => fireEvent.pointerMove(document.body);
  await passes(1_600);
  await atOnce(async () => {
    move();
    await say('new', 'a');
  });
  expect(shown()).toEqual(['a', 'b', 'c']);
  await passes(400);
  expect(shown()).toEqual(['new', 'a']);
  const row = document.querySelector('[data-row="a"]')!;
  fireEvent.pointerDown(row);
  fireEvent.click(row);
  await passes(20);
  await atOnce(async () => {
    fireEvent.pointerDown(document.body);
    fireEvent.click(document.body);
    await new Promise((then) => setTimeout(then, 20));
    move();
    await say('a');
  });
  expect(shown()).toEqual(['a']);
});

it('knows a press that comes without a pointerdown, as in Safari after a drag', async () => {
  fireEvent.mouseDown(document.querySelector('[data-row="a"]')!);
  await say('new', 'a');
  expect(shown()).toEqual(['a', 'b', 'c']);
  fireEvent.click(document.querySelector('[data-row="a"]')!);
  await passes(20);
  expect(shown()).toEqual(['new', 'a']);
  await settled();
  await atOnce(async () => {
    await say('newer', 'new', 'a');
    fireEvent.mouseDown(document.querySelector('[data-row="new"]')!, {
      clientX: 5,
      clientY: HIGH + 5,
    });
    fireEvent.click(document.querySelector('[data-row="new"]')!);
  });
  expect(pressed.mock.calls).toEqual([['a']]);
});

it('leaves rows where they are while a card is dragged', async () => {
  const row = document.querySelector('[data-row="a"]')!;
  fireEvent.pointerDown(row);
  fireEvent.dragStart(row);
  fireEvent.pointerCancel(row);
  await say('new', 'a');
  expect(shown()).toEqual(['a', 'b', 'c']);
  fireEvent.dragEnd(row);
  await passes(20);
  expect(shown()).toEqual(['new', 'a']);
});

it('drags nothing but the row that was pressed', async () => {
  const rowOf = (id: string) => document.querySelector(`[data-row="${id}"]`)!;
  fireEvent.pointerDown(rowOf('a'));
  // It gives back whether nobody has kept it from happening.
  expect(fireEvent.dragStart(rowOf('b'))).toBe(false);
  fireEvent.click(rowOf('a'));
  await passes(20);
  fireEvent.pointerDown(rowOf('a'));
  expect(fireEvent.dragStart(rowOf('a'))).toBe(true);
  fireEvent.dragEnd(rowOf('a'));
  await passes(20);
});

it('lets rows go once the mouse moves without a button, when nobody has told that a card was let go', async () => {
  const row = document.querySelector('[data-row="a"]')!;
  fireEvent.pointerDown(row);
  fireEvent.dragStart(row);
  await say('new', 'a');
  expect(shown()).toEqual(['a', 'b', 'c']);
  const moved = new MouseEvent('pointermove', { buttons: 0, bubbles: true });
  document.body.dispatchEvent(moved);
  await passes(400);
  expect(shown()).toEqual(['new', 'a']);
});

it('has what comes drawn before a button can go down', async () => {
  drawsWith(flushSync);
  await act(async () => {
    hear({ rows: [{ id: 'new' }] });
    expect(shown()).toEqual(['new']);
  });
  drawsWith((does) => does());
});

it('shows more of a list at once, also under a button that is down, as somebody drags a card down a long column', async () => {
  jest.spyOn(scope, 'watch').mockImplementation(((
    ask: () => Promise<unknown>,
    hear: (answer: unknown) => void,
  ) => {
    void ask().then(hear);
    return () => {};
  }) as unknown as typeof scope.watch);
  const { result, rerender } = renderHook(
    ({ many }) =>
      useAnswer(async () => ({ many, rests: [] }), `the first ${many}`),
    { initialProps: { many: 10 } },
  );
  await passes(20);
  fireEvent.pointerDown(document.body);
  rerender({ many: 20 });
  await passes(20);
  expect(result.current.answer?.many).toBe(20);
  fireEvent.click(document.body);
  await passes(20);
  jest.restoreAllMocks();
});

it('takes a press on a row that has just come there for one beside everything', async () => {
  const beside = jest.fn();
  document.body.addEventListener('mousedown', beside);
  await atOnce(async () => {
    await say('new', 'a', 'b', 'c');
    await press(1);
  });
  expect(pressed).not.toHaveBeenCalled();
  expect(beside.mock.calls.at(-1)[0].target).toBe(document.body);
  await settled();
  await press(1);
  expect(pressed.mock.calls).toEqual([['a']]);
  document.body.removeEventListener('mousedown', beside);
});

it('opens a row that stood there all the time', async () => {
  await say('a', 'new', 'b', 'c');
  await press(0);
  expect(pressed.mock.calls).toEqual([['a']]);
});

it('hears a click without a press after one that was for nobody, as from the keyboard', async () => {
  await atOnce(async () => {
    await say('new', 'a');
    await press(1);
  });
  await passes(20);
  fireEvent.click(document.querySelector('[data-row="a"]')!);
  expect(pressed.mock.calls).toEqual([['a']]);
});

it('gives nobody what is typed after such a press, and tells so once', async () => {
  const tell = jest.fn();
  const heard = jest.fn();
  const stop = whenMissed(tell);
  document.addEventListener('keydown', heard);
  await atOnce(async () => {
    await say('new', 'a');
    await press(1);
    await userEvent.keyboard('gc{Enter}');
  });
  expect(heard).not.toHaveBeenCalled();
  expect(tell).toHaveBeenCalledTimes(1);
  await settled();
  await press(1);
  await userEvent.keyboard('g');
  expect(heard).toHaveBeenCalledTimes(1);
  document.removeEventListener('keydown', heard);
  stop();
  expect(screen.getByText('a')).toBeVisible();
});

// It puts the clock ahead, which does not go back in a browser, so it comes last.
it('shows what others have done to whoever has gone away from an open box', async () => {
  const letGo = hold();
  await say('new', 'a');
  expect(shown()).toEqual(['a', 'b', 'c']);
  const later = performance.now() + 61_000;
  const clock = jest.spyOn(performance, 'now').mockImplementation(() => later);
  await say('new', 'a', 'b');
  expect(shown()).toEqual(['new', 'a', 'b']);
  clock.mockRestore();
  letGo();
});
