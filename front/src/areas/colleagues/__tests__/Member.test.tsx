import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { type ReactNode } from 'react';
import { Route, Routes } from 'react-router-dom';
import { Refused, scope } from 'scope';

import { around } from '@/records/__tests__/cell';
import { Member } from '~/areas/colleagues/Member';

jest.mock('@/file/components/PictureInput', () => ({
  PictureInput: () => null,
}));
jest.mock('@/file/pictures', () => ({ usePicture: () => undefined }));
jest.mock('@/settings/components/layout/SettingsPageLayout', () => ({
  SettingsPageLayout: ({ children }: { children: ReactNode }) => children,
}));

const people = [
  { id: 'm1', name: 'Malte Marknad', given: 'Malte', left_at: null },
  { id: 'm2', name: 'Sigge Säljare', given: 'Sigge', left_at: null },
];
const rows: Record<string, object[]> = {
  pass: [{ id: 'k1', name: 'Webbplatsen', role: 'seller', ends_at: null }],
  invitation: [{ id: 'i1', email: 'ny@else.test', role: 'seller', ends_at: null }],
};

/** The page of Malte, who has made a key and an invitation, and all that is asked of the server when he leaves. */
const leaves = async (refuses = false) => {
  jest.spyOn(scope, 'find').mockImplementation((async (
    kind: string,
    { where }: { where?: { is?: string } },
  ) => ({
    rows:
      kind === 'member'
        ? people.filter(({ id }) => !where?.is || id === where.is)
        : (rows[kind] ?? []),
    rests: [],
  })) as never);
  jest.spyOn(scope, 'watch').mockImplementation(((
    ask: () => Promise<unknown>,
    show: (answer: unknown) => void,
  ) => {
    void ask().then(show);
    return () => {};
  }) as never);
  const asked: string[][] = [];
  jest.spyOn(scope, 'call').mockImplementation((async (
    steps: { do: string }[],
  ) => {
    asked.push(steps.map((step) => step.do));
    if (refuses) throw new Refused({ code: 'forbidden', sentence: 'Malte stays.' });
    return { id: `call ${asked.length}`, answers: [{}], changes: [] };
  }) as never);
  const { World } = around([]);
  render(
    <Routes>
      <Route path="/" element={<Member />} />
    </Routes>,
    { wrapper: World },
  );
  await userEvent.selectOptions(
    await screen.findByLabelText('Vem som tar över'),
    'm2',
  );
  await userEvent.click(screen.getByRole('button', { name: 'Malte slutar nu' }));

  return asked;
};

jest.mock('react-router-dom', () => ({
  ...jest.requireActual('react-router-dom'),
  useParams: () => ({ member: 'm1' }),
}));
afterEach(() => jest.restoreAllMocks());

it('brings back a colleague with their invitations at one Undo, and says before that a key stays ended', async () => {
  const asked = await leaves();
  expect(screen.getByText(/En nyckel som har avslutats förblir avslutad/)).toBeVisible();
  await waitFor(() => expect(asked).toHaveLength(2));
  // What can be undone is one call, and what cannot is another.
  expect(asked).toEqual([['change', 'member.leave'], ['key.end']]);

  const undo = jest.spyOn(scope, 'act').mockResolvedValue({} as never);
  await userEvent.click(await screen.findByRole('button', { name: 'Ångra' }));
  expect(undo).toHaveBeenCalledWith('undo', { call: 'call 1' });
});

it('ends no key when the colleague may not be made to leave', async () => {
  const asked = await leaves(true);
  expect(await screen.findByText('Malte stays.')).toBeVisible();
  expect(asked).toEqual([['change', 'member.leave']]);
});

it('lets somebody write the last name while the first is saved', async () => {
  const malte = { id: 'm1', name: 'Malte Marknad', given: 'Malte', family: 'Marknad', left_at: null };
  jest.spyOn(scope, 'find').mockImplementation((async (kind: string) => ({
    rows: kind === 'member' ? [{ ...malte }] : [],
    rests: [],
  })) as never);
  const again: (() => void)[] = [];
  jest.spyOn(scope, 'watch').mockImplementation(((
    ask: () => Promise<unknown>,
    show: (answer: unknown) => void,
  ) => {
    const look = () => void ask().then(show);
    again.push(look);
    look();
    return () => {};
  }) as never);
  jest.spyOn(scope, 'set').mockImplementation((async (
    _kind: string,
    _id: string,
    set: object,
  ) => void Object.assign(malte, set)) as never);
  const { World } = around([]);
  render(<Member />, { wrapper: World });

  await userEvent.type(await screen.findByLabelText('Förnamn'), 's');
  await userEvent.tab();
  await userEvent.keyboard('Malm');
  await act(async () => again.forEach((look) => look()));
  expect(screen.getByLabelText('Förnamn')).toHaveValue('Maltes');
  await userEvent.keyboard('sten');
  expect(screen.getByLabelText('Efternamn')).toHaveValue('Malmsten');
});
