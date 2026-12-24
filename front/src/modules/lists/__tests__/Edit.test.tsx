import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { Edit } from '@/lists/Edit';
import { around, field, kind } from '@/records/__tests__/cell';

const choices = [
  { is: 'interview', words: 'First talk' },
  { is: 'offer', words: 'An offer' },
];

it.each([
  ['choice', 'interview', 'offer'],
  ['choices', ['interview'], ['offer', 'interview']],
] as const)('changes a %s in a table', async (type, was, then) => {
  const stage = field('stage', { type, choices });
  const application = kind('application', [stage]);
  const { World } = around([application]);
  const onSave = jest.fn();
  render(
    <Edit
      kind={application}
      field={stage}
      row={{ id: 'a', stage: was }}
      anchor={document.body}
      onSave={onSave}
      onDone={() => {}}
    />,
    { wrapper: World },
  );
  await userEvent.click(await screen.findByText('An offer'));
  if (type === 'choices') await userEvent.tab();
  expect(onSave).toHaveBeenCalledWith({ stage: then });
});
