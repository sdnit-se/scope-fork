import {
  FieldInputEventContext,
  type FieldInputClickOutsideEvent,
  type FieldInputEvent,
} from '@/object-record/record-field/ui/contexts/FieldInputEventContext';
import { usePersistFieldFromFieldInputContext } from '@/object-record/record-field/ui/hooks/usePersistFieldFromFieldInputContext';
import { RecordFieldComponentInstanceContext } from '@/object-record/record-field/ui/states/contexts/RecordFieldComponentInstanceContext';
import { PAGE_GOES } from '@/ui/input/hooks/useLeaveInput';
import { currentFocusIdSelector } from '@/ui/utilities/focus/states/currentFocusIdSelector';
import { useAvailableComponentInstanceId } from '@/ui/utilities/state/component-state/hooks/useAvailableComponentInstanceId';
import { useStore } from 'jotai';
import { useCallback } from 'react';

type FieldInputEventContextProviderProps = {
  children: React.ReactNode;
  onClose: () => void;
  /** Where Tab and Shift+Tab go on to. */
  onGoOn?: (isBack: boolean) => void;
};

export const FieldInputEventContextProvider = ({
  children,
  onClose,
  onGoOn,
}: FieldInputEventContextProviderProps) => {
  const store = useStore();

  const instanceId = useAvailableComponentInstanceId(
    RecordFieldComponentInstanceContext,
  );

  const { persistFieldFromFieldInputContext } =
    usePersistFieldFromFieldInputContext();

  const persistAndClose: FieldInputEvent = ({ newValue, skipPersist }) => {
    if (skipPersist !== true) {
      persistFieldFromFieldInputContext(newValue);
    }

    onClose();
  };

  const handleSubmit: FieldInputEvent = ({
    newValue,
    skipPersist,
    skipClose,
  }) => {
    if (skipPersist !== true) {
      persistFieldFromFieldInputContext(newValue);
    }

    if (skipClose !== true) {
      onClose();
    }
  };

  const handleClickOutside: FieldInputClickOutsideEvent = useCallback(
    ({ newValue, skipPersist, event }) => {
      const currentFocusId = store.get(currentFocusIdSelector.atom);

      // A list on top of it, such as that of currencies, has been pressed. When all of it goes, that does not matter.
      if (event?.type !== PAGE_GOES && currentFocusId !== instanceId) {
        return;
      }

      if (skipPersist !== true) {
        persistFieldFromFieldInputContext(newValue);
      }

      onClose();
    },
    [onClose, instanceId, persistFieldFromFieldInputContext, store],
  );

  return (
    <FieldInputEventContext.Provider
      value={{
        onCancel: onClose,
        onEnter: persistAndClose,
        onEscape: persistAndClose,
        onClickOutside: handleClickOutside,
        onShiftTab: (event) => {
          persistAndClose(event);
          onGoOn?.(true);
        },
        onSubmit: handleSubmit,
        onTab: (event) => {
          persistAndClose(event);
          onGoOn?.(false);
        },
      }}
    >
      {children}
    </FieldInputEventContext.Provider>
  );
};
