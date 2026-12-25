import { type CommandMenuContextApi } from '@/command-menu-item/types/CommandMenuContextApi';
import { areas } from '~/areas/all';
import { type Button } from '~/areas/area';

/** Every button there is, in the order of the areas. */
export const allButtons = (): Button[] =>
  areas.flatMap(({ buttons = [] }) =>
    typeof buttons === 'function' ? buttons() : buttons,
  );

const isAmongRecords = ({ pageType }: CommandMenuContextApi) =>
  ['INDEX_PAGE', 'RECORD_PAGE'].includes(pageType);

/** Those that stand above a page, from the right. */
export const aboveThePage = (buttons: Button[]) =>
  buttons
    .filter(({ shown }) => shown)
    .toSorted((a, b) => (a.at ?? 99) - (b.at ?? 99));

/** Those for the records that are pointed at: first what one mostly does with them. */
export const atThePointer = (buttons: Button[]) => {
  const those = buttons.filter(({ place }) => place === 'records');
  const isOften = ({ at, text }: Button) =>
    at !== undefined && text !== undefined;

  return [
    ...aboveThePage(those).filter(isOften),
    ...those.filter((button) => !isOften(button)),
  ];
};

/** The buttons that belong where the person is. */
export const buttonsFor = (here: CommandMenuContextApi) =>
  allButtons()
    .filter(
      ({ place, group, kind, when }) =>
        (place === 'everywhere' || isAmongRecords(here)) &&
        (place !== 'records' || here.numberOfSelectedRecords > 0) &&
        (group !== 'view' || here.numberOfSelectedRecords === 0) &&
        (kind === undefined || kind === here.kind?.name) &&
        (when === undefined || when(here)),
    )
    .map((button) =>
      button.says ? { ...button, label: button.says(here) } : button,
    );
