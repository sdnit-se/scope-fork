import { render, screen } from '@testing-library/react';
import { type ActivityEntry, scope } from 'scope';

import Timeline from '@/activities/timeline/Timeline';
import { around, field, kind } from '@/records/__tests__/cell';

const company = kind('company', [field('name', {})]);
const prose = [field('body', { type: 'prose' })];

const entry = (more: Partial<ActivityEntry>): ActivityEntry => ({
  at: '2026-12-01T10:00:00Z',
  did: 'linked',
  kind: 'note',
  id: '2',
  name: null,
  sort: null,
  who: 'Kim',
  via: null,
  rule: null,
  calls: [],
  fields: [],
  ...more,
});

test('the block for mail shows what was written to the shared inbox and what was kept as mail, and nothing else', async () => {
  jest.spyOn(scope, 'act').mockResolvedValue({
    answer: {
      entries: [
        entry({ id: '2', kind: 'message', name: 'The boat' }),
        entry({ id: '3', sort: 'email', name: 'Email: The oars' }),
        entry({ id: '4', sort: 'call', name: 'A call' }),
        entry({ id: '1', kind: 'company', did: 'made' }),
      ],
      more: null,
      rests: [],
    },
  } as never);
  render(
    <Timeline
      kind={company}
      row={{ id: '1', name: 'Kund' }}
      block={{ id: 'b', type: 'mail' }}
    />,
    {
      wrapper: around([company, kind('message', prose), kind('note', prose)])
        .World,
    },
  );
  expect(await screen.findByText('The boat')).toBeVisible();
  expect(screen.getByText('Email: The oars')).toBeVisible();
  expect(screen.queryByText('A call')).not.toBeInTheDocument();
  expect(screen.getAllByText('Kim')).toHaveLength(2);
});
