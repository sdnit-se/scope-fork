import { t } from '@lingui/core/macro';
import { useStore } from 'jotai';
import { useLocation, useNavigate } from 'react-router-dom';
import { AppPath } from 'twenty-shared/types';
import { getAppPath } from 'twenty-shared/utils';
import {
  IconChevronDown,
  IconChevronUp,
  IconPencil,
  IconPlus,
} from 'twenty-ui/icon';

import { type HeadlessCommandContextApi } from '@/command-menu-item/engine-command/types/HeadlessCommandContextApi';
import { type CommandMenuContextApi } from '@/command-menu-item/types/CommandMenuContextApi';
import { useEnterLayoutCustomizationMode } from '@/layout-customization/hooks/useEnterLayoutCustomizationMode';
import { INNER, kindsState, mayBegin } from '@/records/kinds';
import { neighbours } from '@/records/neighbours';
import { useBegin } from '@/records/useBegin';
import { useSidePanelMenu } from '@/side-panel/hooks/useSidePanelMenu';
import { jotaiStore } from '@/ui/utilities/state/jotai/jotaiStore';
import { type Area, type Button } from '~/areas/area';
import { word } from '~/areas/word';

const useArrange = () => {
  const { closeSidePanelMenu } = useSidePanelMenu();
  const { enterLayoutCustomizationMode } = useEnterLayoutCustomizationMode();

  return () => {
    closeSidePanelMenu();
    enterLayoutCustomizationMode();
  };
};

/** Goes to the record beside this one in the list that the reader came from, on the same tab. */
const useStep = (way: 'before' | 'after') => {
  const store = useStore();
  const { hash, search } = useLocation();
  const navigate = useNavigate();

  return async ({
    kind: at,
    selectedRecords: [one],
  }: HeadlessCommandContextApi) => {
    if (!at || !one) return;
    const kind = at.name;
    const { [way]: next } = await neighbours(store, kind, one.id);
    if (!next) return;
    const address = getAppPath(AppPath.RecordShowPage, {
      objectNameSingular: kind,
      objectRecordId: next,
    });
    navigate(`${address}${search}${hash}`);
  };
};

const useBefore = () => useStep('before');
const useAfter = () => useStep('after');

const singleOf = ({ kind }: CommandMenuContextApi) =>
  word(kind?.single ?? kind?.words ?? '');

const isPage = (here: CommandMenuContextApi) =>
  String(here.pageType) === 'RECORD_PAGE' && !here.isInSidePanel;

/** What people begin by hand, beside the kinds that a company has made itself. The rest is made by what it belongs to, or by Scope. */
const BEGUN = [
  'task',
  'note',
  'company',
  'person',
  'deal',
  'opening',
  'application',
  'list',
  'dashboard',
  'news',
];

/** One for each of these that somebody may make, so that a record can be begun from anywhere. */
const makes = (): Button[] =>
  jotaiStore
    .get(kindsState)
    .filter(
      (kind) =>
        mayBegin(kind) &&
        (BEGUN.includes(kind.name) || kind.name.startsWith('c_')),
    )
    .map((kind) => {
      const single = word(kind.single ?? kind.words).toLocaleLowerCase();

      return {
        name: `records.make.${kind.name}`,
        label: t`Create ${single}`,
        Icon: IconPlus,
        place: 'everywhere',
        group: 'make',
        usePress: () => {
          const begin = useBegin();

          return () => begin(kind.name);
        },
      };
    });

export default {
  buttons: () => [
    {
      name: 'records.before',
      label: 'Previous record',
      says: (here) => {
        const single = singleOf(here);

        return t`Navigate to previous ${single}`;
      },
      Icon: IconChevronUp,
      place: 'records',
      shown: true,
      at: 2,
      usePress: useBefore,
      when: isPage,
    },
    {
      name: 'records.after',
      label: 'Next record',
      says: (here) => {
        const single = singleOf(here);

        return t`Navigate to next ${single}`;
      },
      Icon: IconChevronDown,
      place: 'records',
      shown: true,
      at: 1,
      usePress: useAfter,
      when: isPage,
    },
    {
      name: 'records.arrange',
      label: 'Edit layout',
      Icon: IconPencil,
      place: 'everywhere',
      usePress: useArrange,
      when: (here) => here.permissionFlags.LAYOUTS && !here.isInSidePanel,
    },
    ...makes(),
  ],
} satisfies Area;
