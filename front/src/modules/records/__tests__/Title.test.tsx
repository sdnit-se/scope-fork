import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { scope } from 'scope';

import { offerText } from '@/activities/writeOnIn';
import { RecordTitleCellContainerType } from '@/object-record/record-title-cell/types/RecordTitleCellContainerType';
import { around, field, kind } from '@/records/__tests__/cell';
import { Title } from '@/records/page/Title';
import { see } from '@/records/seen';
import { type Row } from '@/records/values';

const task = kind('task', [field('name')]);

const person = {
  ...kind('person', [
    field('name', { shown: { as: 'name' }, reads: ['given', 'family'], sets: false }),
    field('given'),
    field('family'),
  ]),
  label: 'name',
};

/** The title of a record on its page, and the names that were saved. */
const show = (
  row: Row,
  { store, World } = around([task, person]),
  of = task,
) => {
  const saved: unknown[] = [];
  jest.spyOn(scope, 'call').mockImplementation((async (steps: {
    with: { changes: { set: unknown }[] };
  }[]) => {
    saved.push(steps[0].with.changes[0].set);

    return { answers: [{}], changes: [], later: [] };
  }) as unknown as typeof scope.call);
  see(store, of.name, [row]);
  const { unmount } = render(
    <Title
      kind={of}
      row={row}
      size="sm"
      place={RecordTitleCellContainerType.ShowPage}
    />,
    { wrapper: World },
  );

  return { saved, unmount };
};

afterEach(() => {
  jest.restoreAllMocks();
  sessionStorage.clear();
});

it('keeps the first name that somebody types when they press Escape', async () => {
  const { saved } = show({ id: 'a' });
  await userEvent.click(screen.getByText(/^(Utan namn|Namnlös)$/));
  await userEvent.type(screen.getByRole('textbox'), 'Ring Kim{Escape}');
  await waitFor(() => expect(saved).toEqual([{ name: 'Ring Kim' }]));
});

it('leaves a name as it was when somebody presses Escape', async () => {
  const { saved } = show({ id: 'b', name: 'Ring Kim' });
  await userEvent.click(screen.getByText('Ring Kim'));
  await userEvent.type(screen.getByRole('textbox'), ' i morgon{Escape}');
  expect(screen.getByText('Ring Kim')).toBeVisible();
  expect(saved).toEqual([]);
});

it('is open with what was typed when the page was closed before that was saved', async () => {
  const world = around([task]);
  const { unmount } = show({ id: 'c' }, world);
  await userEvent.click(screen.getByText(/^(Utan namn|Namnlös)$/));
  await userEvent.type(screen.getByRole('textbox'), 'Ring Kim');
  unmount();
  const { saved } = show({ id: 'c' }, world);
  expect(await screen.findByRole('textbox')).toHaveValue('Ring Kim');
  await userEvent.type(screen.getByRole('textbox'), ' snart{Enter}');
  await waitFor(() => expect(saved.at(-1)).toEqual({ name: 'Ring Kim snart' }));
});

describe('a new note', () => {
  const note = kind('note', [field('name'), field('body', { type: 'prose' })]);
  const textOf = (id: string) => {
    const text = document.createElement('div');
    text.dataset.textOf = id;
    text.innerHTML = '<div contenteditable="true" tabindex="0"></div>';
    document.body.append(text);

    return text.firstElementChild as HTMLElement;
  };
  const name = async (id: string) => {
    const shown = show({ id }, around([note]), note);
    await userEvent.click(screen.getByText(/^(Utan namn|Namnlös)$/));
    await userEvent.type(screen.getByRole('textbox'), 'Ring Kim{Enter}');

    return shown;
  };

  it('is written on in its text after its name and Enter', async () => {
    const text = textOf('d');
    const { saved } = await name('d');
    expect(text).toHaveFocus();
    await waitFor(() => expect(saved).toEqual([{ name: 'Ring Kim' }]));
  });

  it('leaves the keyboard to the page when it is an old one that gets another title, or has a text already', async () => {
    const text = textOf('f');
    show({ id: 'f', name: 'Ring Kim', body: 'Om båten' }, around([note]), note);
    await userEvent.click(screen.getByText('Ring Kim'));
    await userEvent.type(screen.getByRole('textbox'), ' snart{Enter}');
    expect(text).not.toHaveFocus();
    cleanup();
    const other = textOf('g');
    show({ id: 'g', body: 'Om båten' }, around([note]), note);
    await userEvent.click(screen.getByText(/^(Utan namn|Namnlös)$/));
    await userEvent.type(screen.getByRole('textbox'), 'Ring Kim{Enter}');
    expect(other).not.toHaveFocus();
  });

  it('has all that is typed on wait for its text, however long that takes to come', async () => {
    const page = document.createElement('div');
    page.dataset.pageOf = 'late';
    document.body.append(page);
    const written = jest.fn();
    document.execCommand = written as never;
    const open = jest.fn();
    offerText('late', open);
    await name('late');
    await userEvent.keyboard('Hej');
    expect(open).toHaveBeenCalledTimes(1);
    await new Promise((next) => setTimeout(next, 4_000));
    await userEvent.keyboard(' du');
    Object.defineProperty(textOf('late'), 'isContentEditable', { value: true });
    await waitFor(() => expect(written.mock.calls).toEqual([['insertText', false, 'Hej du']]));
  });

  it('has its text come with the first letter when that is in another tab', async () => {
    const page = document.createElement('div');
    page.dataset.pageOf = 'e';
    document.body.append(page);
    const open = jest.fn(() => void textOf('e'));
    offerText('e', open);
    await name('e');
    expect(open).not.toHaveBeenCalled();
    await userEvent.keyboard('H');
    expect(open).toHaveBeenCalledTimes(1);
    await waitFor(() =>
      expect(document.querySelector('[data-text-of="e"] > *')).toHaveFocus(),
    );
  });
});

it('has / search as usual after a new name for a person, who has no text to write on in', async () => {
  const page = document.createElement('div');
  page.dataset.pageOf = 'h';
  document.body.append(page);
  const search = jest.fn();
  document.addEventListener('keydown', search);
  show({ id: 'h' }, undefined, person);
  await userEvent.click(screen.getByText(/^(Utan namn|Namnlös)$/));
  await userEvent.type(screen.getAllByRole('textbox')[0], 'Kim Lund{Enter}');
  search.mockClear();
  await userEvent.keyboard('/');
  document.removeEventListener('keydown', search);
  expect(search).toHaveBeenCalledTimes(1);
});

it.each([
  ['Kim Lund Berg{Enter}', { given: 'Kim', family: 'Lund Berg' }],
  ['Anna Karin{Tab}Lund{Enter}', { given: 'Anna Karin', family: 'Lund' }],
  ['Anna Karin{Tab}{Enter}', { given: 'Anna Karin' }],
])('reads %s as a first and a last name', async (typed, name) => {
  const { saved } = show({ id: typed }, undefined, person);
  await userEvent.click(screen.getByText(/^(Utan namn|Namnlös)$/));
  await userEvent.type(screen.getAllByRole('textbox')[0], typed);
  await waitFor(() => expect(saved).toEqual([name]));
});
