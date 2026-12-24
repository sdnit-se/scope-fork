import { OpenRecordIn } from 'twenty-shared/types';
import { useIsMobile } from 'twenty-ui/utilities';

import { useKind } from '@/records/kinds';
import { useAtomStateValue } from '@/ui/utilities/state/jotai/hooks/useAtomStateValue';
import { openRecordInPreferenceState } from '@/workspace-member/states/openRecordInPreferenceState';

/** Where a click opens a record: as its kind has it, or else as whoever clicks has chosen. On a phone it has the page. */
export const useResolveOpenRecordIn = (kind: string) => {
  const opens = useKind(kind)?.opens;
  const preference = useAtomStateValue(openRecordInPreferenceState);
  const isBeside = opens
    ? opens === 'beside'
    : preference === OpenRecordIn.SIDE_PANEL;

  return useIsMobile() || !isBeside
    ? OpenRecordIn.RECORD_PAGE
    : OpenRecordIn.SIDE_PANEL;
};
