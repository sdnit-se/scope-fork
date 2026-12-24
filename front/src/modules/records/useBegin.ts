import { useStore } from 'jotai';
import { useCallback } from 'react';
import { AppPath, OpenRecordIn } from 'twenty-shared/types';
import { useIsMobile } from 'twenty-ui/utilities';
import { v4 } from 'uuid';

import { currentWorkspaceMemberState } from '@/auth/states/currentWorkspaceMemberState';
import { newRecordTitleCellToOpenState } from '@/object-record/record-title-cell/states/newRecordTitleCellToOpenState';
import { fieldOf, kindOf, kindsState } from '@/records/kinds';
import { useMake } from '@/records/useMake';
import { type Values } from '@/records/values';
import { useOpenRecordInSidePanel } from '@/side-panel/hooks/useOpenRecordInSidePanel';
import { useWorkspaceSurface } from '@/ui/layout/hooks/useWorkspaceSurface';
import { openRecordInPreferenceState } from '@/workspace-member/states/openRecordInPreferenceState';
import { useNavigateApp } from '~/hooks/useNavigateApp';

/** Opens a record beside the list or on a page of its own, as its kind says or else as the reader has it. */
export const useOpen = () => {
  const store = useStore();
  const isMobile = useIsMobile();
  const isBeside = useWorkspaceSurface().type === 'side-panel';
  const { openRecordInSidePanel } = useOpenRecordInSidePanel();
  const goTo = useNavigateApp();

  return useCallback(
    (kindName: string, id: string, isNew = false) => {
      const kind = kindOf(store.get(kindsState), kindName);
      const opens =
        kind?.opens === 'page'
          ? OpenRecordIn.RECORD_PAGE
          : kind?.opens === 'beside'
            ? OpenRecordIn.SIDE_PANEL
            : store.get(openRecordInPreferenceState.atom);

      if (isBeside || (opens === OpenRecordIn.SIDE_PANEL && !isMobile)) {
        openRecordInSidePanel({
          recordId: id,
          objectNameSingular: kindName,
          isNewRecord: isNew,
        });

        return;
      }
      if (isNew && kind !== undefined) {
        store.set(newRecordTitleCellToOpenState.atom, {
          recordId: id,
          fieldName: kind.label,
        });
      }
      goTo(AppPath.RecordShowPage, {
        objectNameSingular: kindName,
        objectRecordId: id,
      });
    },
    [store, isMobile, isBeside, openRecordInSidePanel, goTo],
  );
};

/** Makes a new record and opens it with its name to write. Whoever makes it answers for it, unless somebody else is named. */
export const useBegin = () => {
  const store = useStore();
  const make = useMake();
  const open = useOpen();

  return useCallback(
    async (kindName: string, values: Values = {}) => {
      const kind = kindOf(store.get(kindsState), kindName);
      const me = store.get(currentWorkspaceMemberState.atom);
      const owner = fieldOf(kind, 'owner');
      const id = v4();
      const isMade = await make({
        kind: kindName,
        id,
        values: {
          ...(me &&
            owner?.links === 'member' &&
            owner.sets && {
              owner: {
                id: me.id,
                name: `${me.name.firstName} ${me.name.lastName}`.trim(),
              },
            }),
          ...values,
        },
      });
      if (!isMade) return undefined;
      const label = fieldOf(kind, kind?.label ?? '');
      open(
        kindName,
        id,
        label !== undefined &&
          ![label.name, ...(label.reads ?? [])].some((part) => part in values),
      );

      return id;
    },
    [store, make, open],
  );
};
