import { useStore } from 'jotai';
import { useCallback } from 'react';
import { AppPath, OpenRecordIn } from 'twenty-shared/types';
import { useIsMobile } from 'twenty-ui/utilities';

import { newRecordTitleCellToOpenState } from '@/object-record/record-title-cell/states/newRecordTitleCellToOpenState';
import { kindOf, kindsState } from '@/records/kinds';
import { useOpenRecordInSidePanel } from '@/side-panel/hooks/useOpenRecordInSidePanel';
import { useWorkspaceSurface } from '@/ui/layout/hooks/useWorkspaceSurface';
import { openRecordInPreferenceState } from '@/workspace-member/states/openRecordInPreferenceState';
import { useNavigateApp } from '~/hooks/useNavigateApp';

/**
 * Opens a record beside the list or on a page of its own, as its kind says or else as the reader has it. In the panel it stays
 * there, unless `leaves` says that what is open there is done. With `staysHere` it opens beside the page whatever they say.
 */
export const useOpen = (leaves = false) => {
  const store = useStore();
  const isMobile = useIsMobile();
  const isBeside = useWorkspaceSurface().type === 'side-panel' && !leaves;
  const { openRecordInSidePanel } = useOpenRecordInSidePanel();
  const goTo = useNavigateApp();

  return useCallback(
    (kindName: string, id: string, isNew = false, staysHere = false) => {
      const kind = kindOf(store.get(kindsState), kindName);
      const opens =
        kind?.opens === 'page'
          ? OpenRecordIn.RECORD_PAGE
          : kind?.opens === 'beside'
            ? OpenRecordIn.SIDE_PANEL
            : store.get(openRecordInPreferenceState.atom);

      if (
        isBeside ||
        staysHere ||
        (opens === OpenRecordIn.SIDE_PANEL && !isMobile)
      ) {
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
