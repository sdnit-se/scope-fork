import { renderHook } from '@testing-library/react';
import { Refused, scope } from 'scope';

import { useWriteTo } from '~/areas/mail/useWriteTo';
import { openUrlInNewTab } from '~/utils/openUrlInNewTab';

const beside = jest.fn();
jest.mock('@/side-panel/routing/hooks/useOpenRoutedPageInSidePanel', () => ({
  useOpenRoutedPageInSidePanel: () => ({ openRoutedPageInSidePanel: beside }),
}));
jest.mock('~/utils/openUrlInNewTab', () => ({ openUrlInNewTab: jest.fn() }));

const ADDRESS = 'kim+news@boats.example.test';
const write = async (person: object[], way: object[]) => {
  jest.spyOn(scope, 'call').mockResolvedValue({
    answers: [{ rows: person }, { rows: way }],
  } as never);
  await renderHook(useWriteTo).result.current(ADDRESS);
};

beforeEach(() => jest.clearAllMocks());

it('writes beside the list to somebody we know, from a Gmail that may send', async () => {
  await write([{ id: 'kim' }], [{ id: 'way' }]);

  expect(beside).toHaveBeenCalledWith(
    expect.objectContaining({
      path: '/mail/write/kim?to=kim%2Bnews%40boats.example.test',
    }),
  );
  expect(openUrlInNewTab).not.toHaveBeenCalled();
});

it.each([
  ['nobody has the address', [], [{ id: 'way' }]],
  ['no Gmail of theirs may send', [{ id: 'kim' }], []],
])(
  'leaves it to the mail program of the computer when %s',
  async (_, person, way) => {
    await write(person, way);

    expect(openUrlInNewTab).toHaveBeenCalledWith(`mailto:${ADDRESS}`);
    expect(beside).not.toHaveBeenCalled();
  },
);

it('leaves it to that also when the server says no', async () => {
  jest
    .spyOn(scope, 'call')
    .mockRejectedValue(new Refused({ code: 'forbidden', sentence: 'No.' }));
  await renderHook(useWriteTo).result.current(ADDRESS);

  expect(openUrlInNewTab).toHaveBeenCalledWith(`mailto:${ADDRESS}`);
});
