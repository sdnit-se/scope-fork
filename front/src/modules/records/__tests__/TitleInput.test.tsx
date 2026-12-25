import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';

import { around } from '@/records/__tests__/cell';
import { TitleInput } from '@/records/arrange/TitleInput';

it('shows a title as it is typed, also where it is an English word on the way, and one that came with the program in Swedish', async () => {
  const { World } = around([]);
  const Title = () => {
    const [title, setTitle] = useState('Business');

    return (
      <>
        <TitleInput title={title} onTitle={setTitle} />
        <p>{title}</p>
      </>
    );
  };
  render(<Title />, { wrapper: World });
  const box = screen.getByRole('textbox');
  expect(box).toHaveValue('Verksamhet');
  await userEvent.clear(box);
  await userEvent.type(box, 'Allmänt');
  expect(box).toHaveValue('Allmänt');
  expect(screen.getByText('Allmänt')).toBeVisible();
});
