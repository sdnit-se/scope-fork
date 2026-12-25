import { t } from '@lingui/core/macro';
import { useAtomValue } from 'jotai';
import { useContext, useRef } from 'react';
import { type Field, type Kind, type Linked } from 'scope';
import { v4 } from 'uuid';

import { FieldInputEventContext } from '@/object-record/record-field/ui/contexts/FieldInputEventContext';
import { RecordFieldComponentInstanceContext } from '@/object-record/record-field/ui/states/contexts/RecordFieldComponentInstanceContext';
import { recordFieldInputLayoutDirectionComponentState } from '@/object-record/record-field/ui/states/recordFieldInputLayoutDirectionComponentState';
import { recordFieldInputLayoutDirectionLoadingComponentState } from '@/object-record/record-field/ui/states/recordFieldInputLayoutDirectionLoadingComponentState';
import { kindOf, kindsState } from '@/records/kinds';
import { Picker } from '@/records/Picker';
import { DraftContext, useInputSave } from '@/records/useSave';
import { called, type Row } from '@/records/values';
import { useOpenRecordInSidePanel } from '@/side-panel/hooks/useOpenRecordInSidePanel';
import { LegacyDropdownContent } from '@/ui/layout/dropdown/components/LegacyDropdownContent';
import { isForButton } from '@/ui/layout/dropdown/utils/isForButton';
import { useListenClickOutside } from '@/ui/utilities/pointer-event/hooks/useListenClickOutside';
import { useAvailableComponentInstanceIdOrThrow } from '@/ui/utilities/state/component-state/hooks/useAvailableComponentInstanceIdOrThrow';
import { useAtomComponentStateValue } from '@/ui/utilities/state/jotai/hooks/useAtomComponentStateValue';

/** What a note, a task or a file can be about. */
export const ABOUT = new Set([
  'company',
  'person',
  'deal',
  'opening',
  'application',
  'form',
]);

type LinkInputProps = {
  kind: Kind;
  field: Field;
  row: Row | null | undefined;
  typed?: string;
  isAlone?: boolean;
};

/** Picks the record that a link leads to. One that is not there is made of what was typed, in the same call as the link. */
export const LinkInput = ({ kind, field, row, typed, isAlone }: LinkInputProps) => {
  const kinds = useAtomValue(kindsState);
  const { onSubmit, onCancel, onTab, onShiftTab } = useContext(FieldInputEventContext);
  const id = useAvailableComponentInstanceIdOrThrow(
    RecordFieldComponentInstanceContext,
  );
  const direction = useAtomComponentStateValue(
    recordFieldInputLayoutDirectionComponentState,
  );
  const isLoading = useAtomComponentStateValue(
    recordFieldInputLayoutDirectionLoadingComponentState,
  );
  const save = useInputSave(kind.name, row?.id ?? '');
  const isDraft = useContext(DraftContext) !== undefined;
  const { openRecordInSidePanel } = useOpenRecordInSidePanel();
  const box = useRef<HTMLDivElement>(null);
  const now = row?.[field.name] as Linked | null | undefined;

  const leaveBy = (way?: 'on' | 'back') =>
    (way === 'on' ? onTab : way === 'back' ? onShiftTab : undefined) ??
    onSubmit;

  useListenClickOutside({
    refs: [box],
    callback: (event) => {
      if (event.target instanceof HTMLInputElement) return;
      // Enter has been pressed, and it closes by itself when the answer comes. Until then whoever creates the record waits for it.
      if (box.current?.querySelector('input[aria-busy="true"]')) return;
      if (!isForButton(event.target, box.current?.querySelector('input')?.value)) {
        event.preventDefault();
        event.stopImmediatePropagation();
      }
      onCancel?.();
    },
    listenerId: `${id}-picker`,
  });

  if (isLoading) return null;

  return (
    <LegacyDropdownContent ref={box}>
      <Picker
        kinds={
          field.type === 'any' || !field.links
            ? kinds
                .filter(({ name }) => ABOUT.has(name))
                .map(({ name }) => name)
            : [field.links]
        }
        focusId={id}
        typed={typed}
        picked={now ? [now] : []}
        none={field.needed ? undefined : t`Nothing chosen`}
        upwards={direction === 'upward'}
        onLeave={(way) =>
          way ? leaveBy(way)?.({ skipPersist: true }) : onCancel?.()
        }
        onPick={(one, way, isClosed) =>
          leaveBy(way)?.({
            // Another may be open by then.
            skipClose: isClosed,
            newValue: {
              [field.name]:
                one && field.type === 'link'
                  ? { id: one.id, name: one.name }
                  : one,
            },
          })
        }
        onMake={
          row && !isAlone
            ? async (of, name) => {
                const made = { kind: of, id: v4() };
                const values = called(kindOf(kinds, of) ?? kind, name);
                onCancel?.();
                const isSaved = await save(
                  { [field.name]: { ...made, name } },
                  { ...made, values },
                );
                if (isSaved && !isDraft) {
                  openRecordInSidePanel({
                    recordId: made.id,
                    objectNameSingular: of,
                    isNewRecord: name === '',
                  });
                }
              }
            : undefined
        }
      />
    </LegacyDropdownContent>
  );
};
