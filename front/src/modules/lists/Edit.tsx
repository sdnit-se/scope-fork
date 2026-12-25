import {
  autoUpdate,
  flip,
  FloatingPortal,
  offset,
  useFloating,
} from '@floating-ui/react';
import { useStore } from 'jotai';
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { type Field, hold, type Kind } from 'scope';

import { FieldInputAnchorContextProvider } from '@/object-record/record-field/ui/contexts/FieldInputAnchorContext';
import {
  type FieldInputEvent,
  FieldInputEventContext,
} from '@/object-record/record-field/ui/contexts/FieldInputEventContext';
import { RecordFieldComponentInstanceContext } from '@/object-record/record-field/ui/states/contexts/RecordFieldComponentInstanceContext';
import { recordFieldInputIsFieldInErrorComponentState } from '@/object-record/record-field/ui/states/recordFieldInputIsFieldInErrorComponentState';
import { recordFieldInputLayoutDirectionComponentState } from '@/object-record/record-field/ui/states/recordFieldInputLayoutDirectionComponentState';
import { recordFieldInputLayoutDirectionLoadingComponentState } from '@/object-record/record-field/ui/states/recordFieldInputLayoutDirectionLoadingComponentState';
import { getFieldInputAnchorPosition } from '@/object-record/record-field/ui/utils/getFieldInputAnchorPosition';
import { Input } from '@/records/Input';
import { useInputSave } from '@/records/useSave';
import { opensList, type Row, type Values } from '@/records/values';
import { PAGE_GOES } from '@/ui/input/hooks/useLeaveInput';
import { usePushFocusItemToFocusStack } from '@/ui/utilities/focus/hooks/usePushFocusItemToFocusStack';
import { useRemoveFocusItemFromFocusStackById } from '@/ui/utilities/focus/hooks/useRemoveFocusItemFromFocusStackById';
import { currentFocusIdSelector } from '@/ui/utilities/focus/states/currentFocusIdSelector';
import { FocusComponentType } from '@/ui/utilities/focus/types/FocusComponentType';
import { OverlayContainer } from '@/ui/layout/overlay/components/OverlayContainer';
import { StyledOverlayPortalLayer } from '@/ui/layout/overlay/components/StyledOverlayPortalLayer';
import { getFloatingReferenceScale } from '@/ui/layout/overlay/utils/getFloatingReferenceScale';
import { useAtomComponentStateValue } from '@/ui/utilities/state/jotai/hooks/useAtomComponentStateValue';

export type Way = 'down' | 'left' | 'right';

type EditProps = {
  kind: Kind;
  field: Field;
  row: Row;
  /** The cell that the box stands over. */
  anchor: HTMLElement;
  /** What somebody typed on the cell to open it. */
  typed?: string;
  /** What to do with what was typed or chosen, for a place that does not save it at once. A box that was only opened and left says so too. */
  onSave?: (values: Values, isChosen: boolean) => void;
  /** Called once, when the box has closed, and with where the keyboard goes next. */
  onDone: (way?: Way) => void;
};

/** Edits a cell in a box over it. What is typed is saved on the record that the box was opened for, whatever has become of the list. */
export const Edit = ({ kind, field, row, anchor, typed, onSave, onDone }: EditProps) => {
  const save = useInputSave(kind.name, row.id);
  const store = useStore();
  const instanceId = `list-${row.id}-${field.name}`;
  const { pushFocusItemToFocusStack } = usePushFocusItemToFocusStack();
  const { removeFocusItemFromFocusStackById } = useRemoveFocusItemFromFocusStackById();
  const isWrong = useAtomComponentStateValue(recordFieldInputIsFieldInErrorComponentState, instanceId);

  useLayoutEffect(hold, []);
  useEffect(() => {
    pushFocusItemToFocusStack({
      focusId: instanceId,
      component: { type: FocusComponentType.OPENED_FIELD_INPUT, instanceId },
      globalHotkeysConfig: { enableGlobalHotkeysConflictingWithKeyboard: false },
    });
    return () => removeFocusItemFromFocusStackById({ focusId: instanceId });
  }, [instanceId, pushFocusItemToFocusStack, removeFocusItemFromFocusStackById]);

  // It stays where the cell was last seen when somebody scrolls, or when the row goes elsewhere while they write.
  const reference = useMemo(() => {
    let at = anchor.getBoundingClientRect();
    return {
      contextElement: anchor,
      getBoundingClientRect: () => {
        const now = anchor.getBoundingClientRect();
        if (anchor.isConnected && now.bottom > 0 && now.top < window.innerHeight) at = now;
        return at;
      },
    };
  }, [anchor]);
  const { refs, floatingStyles } = useFloating({
    placement: 'bottom-start',
    strategy: 'fixed',
    middleware: [
      flip(),
      offset((state) => {
        const scale = getFloatingReferenceScale(state);
        return { mainAxis: -33 * scale, crossAxis: -3 * scale };
      }),
      {
        name: 'direction',
        fn: ({ placement }) => {
          store.set(
            recordFieldInputLayoutDirectionComponentState.atomFamily({ instanceId }),
            placement.startsWith('bottom') ? 'downward' : 'upward',
          );
          store.set(recordFieldInputLayoutDirectionLoadingComponentState.atomFamily({ instanceId }), false);
          return {};
        },
      },
    ],
    whileElementsMounted: autoUpdate,
  });
  useLayoutEffect(() => refs.setPositionReference(reference), [refs, reference]);

  // Enter goes on down the column from a choice and a link too, which only say that something was picked.
  const isEntered = useRef(false);
  useEffect(() => {
    const hear = (event: Event) => {
      if (!(event instanceof KeyboardEvent)) isEntered.current = false;
      else if (event.key === 'Enter') isEntered.current = true;
    };
    window.addEventListener('keydown', hear, true);
    window.addEventListener('pointerdown', hear, true);
    return () => {
      window.removeEventListener('keydown', hear, true);
      window.removeEventListener('pointerdown', hear, true);
    };
  }, []);

  const events = useMemo(() => {
    const leave =
      (way?: Way, isChosen = false): FieldInputEvent =>
      ({ newValue, skipPersist, skipClose }) => {
        if (!skipPersist && newValue) void (onSave ? onSave(newValue, isChosen) : save(newValue));
        if (!skipClose) onDone(way);
      };
    // These say with Tab only what somebody has chosen, be it nothing. All others say what stands in them.
    const isPicked = ['link', 'any'].includes(field.type) || (field.type === 'choice' && opensList(field));
    return {
      onCancel: () => onDone(),
      onEscape: () => onDone(),
      // A list of several says this when it is left, whatever is ticked in it, and Enter only ticks there. All others say it of what somebody has
      // chosen, be it nothing.
      onSubmit: (args: Parameters<FieldInputEvent>[0]) => {
        const isChosen = field.type !== 'choices';
        leave(isChosen && isEntered.current ? 'down' : undefined, isChosen)(args);
      },
      onEnter: leave('down'),
      onTab: leave('right', isPicked),
      onShiftTab: leave('left', isPicked),
      onClickOutside: ({ event, ...rest }: Parameters<FieldInputEvent>[0] & { event?: MouseEvent | TouchEvent }) => {
        // Something that opened from the box has the keyboard now, and a click there is no click outside.
        if (event?.type !== PAGE_GOES && store.get(currentFocusIdSelector.atom) !== instanceId) return;
        // A press on another cell is for the table, which goes there. All else that is pressed does what it does.
        const isOnCell = event?.target instanceof Element && event.target.closest('[data-cell]') !== null;
        if (isOnCell && event.type !== 'mousedown') {
          event.preventDefault();
          event.stopImmediatePropagation();
        }
        leave()(rest);
      },
    };
  }, [instanceId, field, onDone, onSave, save, store]);

  const input = <Input kind={kind} field={field} row={row} typed={typed} isAlone={onSave !== undefined} />;

  return (
    <RecordFieldComponentInstanceContext.Provider value={{ instanceId }}>
      <FieldInputEventContext.Provider value={events}>
        {opensList(field) ? (
          <FieldInputAnchorContextProvider
            value={getFieldInputAnchorPosition({
              anchorRef: { current: anchor },
              sideOffset: -33,
              alignOffset: -3,
              collisionPadding: 0,
            })}
          >
            {input}
          </FieldInputAnchorContextProvider>
        ) : (
          <FloatingPortal>
            <StyledOverlayPortalLayer data-floating-ui-viewport ref={refs.setFloating} style={floatingStyles}>
              <OverlayContainer borderRadius="sm" hasDangerBorder={isWrong}>
                {input}
              </OverlayContainer>
            </StyledOverlayPortalLayer>
          </FloatingPortal>
        )}
      </FieldInputEventContext.Provider>
    </RecordFieldComponentInstanceContext.Provider>
  );
};
