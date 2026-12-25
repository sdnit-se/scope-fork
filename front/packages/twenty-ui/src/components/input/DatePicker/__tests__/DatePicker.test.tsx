import { render, screen } from '@testing-library/react';
import { enUS } from 'date-fns/locale/en-US';
import { sv } from 'date-fns/locale/sv';
import { expect, it, vi } from 'vitest';

import { runComponentConformance } from '@test-utilities/conformance/runComponentConformance';

import { DatePicker } from '../DatePicker';
import styles from '../DatePicker.module.scss';

runComponentConformance({
  name: 'DatePicker',
  element: (
    <DatePicker
      value="2026-10-07"
      onValueChange={vi.fn()}
      viewedMonth="2026-10"
      onViewedMonthChange={vi.fn()}
      weekStart={1}
      locale="en-US"
      dateNames={enUS}
      previousMonthLabel="Previous month"
      nextMonthLabel="Next month"
      monthLabel="Month"
      yearLabel="Year"
    />
  ),
  refInstanceOf: HTMLDivElement,
  ownClassName: styles.calendar,
});

it('says days and months in the language of the reader, and nothing in another', async () => {
  // It is fetched when it shows, which can take longer than one waits for it below.
  await import('react-datepicker');
  const { container } = render(
    <DatePicker
      aria-label="Välj ett datum"
      value="2026-12-25"
      onValueChange={vi.fn()}
      viewedMonth="2026-12"
      onViewedMonthChange={vi.fn()}
      weekStart={1}
      locale="sv-SE"
      dateNames={sv}
      previousMonthLabel="Föregående"
      nextMonthLabel="Nästa"
      monthLabel="Månad"
      yearLabel="År"
    />,
  );

  expect(
    await screen.findByRole('gridcell', { name: 'fredag 25 december 2026' }),
  ).toHaveAttribute('aria-selected', 'true');
  const said = [...container.querySelectorAll('[aria-label]')].map((one) =>
    one.getAttribute('aria-label'),
  );
  expect(said.join()).not.toMatch(/Choose|Month|Friday/);
});
