import { type CommandMenuContextApi } from 'twenty-shared/types';
import {
  IconArrowMerge,
  IconEdit,
  IconPlus,
  IconRestore,
  IconTrash,
  IconTrashX,
} from 'twenty-ui/icon';

import { isTrashHere } from '@/lists/many/target';
import { type Area } from '~/areas/area';
import {
  useErase,
  useHide,
  useMake,
  useMergeHere,
  useMergeWith,
  useRestore,
  useSee,
  useTrash,
  useUpdate,
} from '~/areas/lists/presses';

/** The kinds that can be made one of several. */
const MERGED = [
  'company',
  'person',
  'deal',
  'task',
  'note',
  'opening',
  'application',
  'list',
];

const isList = ({ pageType }: CommandMenuContextApi) =>
  String(pageType) === 'INDEX_PAGE';
const isTrashed = (here: CommandMenuContextApi) =>
  here.isSelectAll
    ? isTrashHere()
    : here.selectedRecords.length > 0 &&
      here.selectedRecords.every(({ trashed_at }) => Boolean(trashed_at));
const mayMerge = ({
  objectMetadataItem,
  objectPermissions,
}: CommandMenuContextApi) =>
  MERGED.includes(String(objectMetadataItem.nameSingular)) &&
  objectPermissions.canUpdateObjectRecords &&
  objectPermissions.canSoftDeleteObjectRecords;

export default {
  buttons: [
    {
      name: 'list.new',
      label: 'Create new record',
      Icon: IconPlus,
      place: 'kind',
      shown: true,
      text: 'Create',
      usePress: useMake,
      when: (here) =>
        isList(here) &&
        Boolean(here.objectMetadataItem.isUICreatable) &&
        !isTrashHere(),
    },
    {
      name: 'list.change',
      label: 'Update records',
      Icon: IconEdit,
      place: 'records',
      shown: true,
      text: 'Update',
      usePress: useUpdate,
      when: (here) =>
        here.numberOfSelectedRecords >= 2 &&
        here.objectPermissions.canUpdateObjectRecords &&
        !isTrashed(here),
    },
    {
      name: 'list.merge',
      label: 'Merge records',
      Icon: IconArrowMerge,
      place: 'records',
      shown: true,
      text: 'Merge',
      usePress: useMergeHere,
      when: (here) =>
        !here.isSelectAll &&
        here.numberOfSelectedRecords >= 2 &&
        here.numberOfSelectedRecords <= 9 &&
        mayMerge(here) &&
        !isTrashed(here),
    },
    {
      name: 'list.merge-with',
      label: 'Merge with another',
      Icon: IconArrowMerge,
      place: 'records',
      usePress: useMergeWith,
      when: (here) =>
        String(here.pageType) === 'RECORD_PAGE' &&
        here.numberOfSelectedRecords === 1 &&
        mayMerge(here) &&
        !isTrashed(here),
    },
    {
      name: 'list.trash',
      label: 'Delete',
      Icon: IconTrash,
      place: 'records',
      shown: true,
      text: 'Delete',
      usePress: useTrash,
      when: (here) =>
        here.numberOfSelectedRecords > 0 &&
        here.objectPermissions.canSoftDeleteObjectRecords &&
        !isTrashed(here),
    },
    {
      name: 'list.restore',
      label: 'Restore',
      Icon: IconRestore,
      place: 'records',
      shown: true,
      text: 'Restore',
      usePress: useRestore,
      when: (here) =>
        here.numberOfSelectedRecords > 0 &&
        here.objectPermissions.canSoftDeleteObjectRecords &&
        isTrashed(here),
    },
    {
      name: 'list.erase',
      label: 'Permanently delete',
      Icon: IconTrashX,
      place: 'records',
      shown: true,
      text: 'Permanently delete',
      ...useErase,
      when: (here) =>
        here.numberOfSelectedRecords > 0 &&
        here.objectPermissions.canDestroyObjectRecords &&
        isTrashed(here),
    },
    {
      name: 'list.see-deleted',
      label: 'See deleted records',
      Icon: IconTrash,
      place: 'kind',
      group: 'view',
      usePress: useSee,
      when: (here) => isList(here) && !isTrashHere(),
    },
    {
      name: 'list.hide-deleted',
      label: 'Hide deleted records',
      Icon: IconTrash,
      place: 'kind',
      group: 'view',
      usePress: useHide,
      when: (here) => isList(here) && isTrashHere(),
    },
  ],
} satisfies Area;
