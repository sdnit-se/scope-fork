import { render, screen } from '@testing-library/react';
import { scope } from 'scope';

import { around, field, kind } from '@/records/__tests__/cell';
import Preview from '~/areas/files/Preview';

afterEach(() => jest.restoreAllMocks());

it('shows a file that lies in the trash too, so that one sees what it is before taking it back or erasing it', async () => {
  const file = kind('file', [field('name'), field('type')]);
  // What is in the trash comes in no answer that did not ask for it.
  jest
    .spyOn(scope, 'act')
    .mockResolvedValue({ answer: { rows: [], rests: [] } } as never);
  render(
    <Preview
      kind={file}
      block={{ id: 'b', type: 'preview' }}
      row={{
        id: 'c0a80101-0000-4000-8000-000000000003',
        name: 'båten.png',
        type: 'image/png',
        trashed_at: '2026-12-28T09:00:00Z',
      }}
    />,
    { wrapper: around([file]).World },
  );
  expect(await screen.findByAltText('båten.png')).toHaveAttribute(
    'src',
    '/file/c0a80101-0000-4000-8000-000000000003',
  );
});
