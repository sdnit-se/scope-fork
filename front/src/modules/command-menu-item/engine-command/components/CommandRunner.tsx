import { useAtomValue, useSetAtom } from 'jotai';
import { useEffect, useRef } from 'react';
import { ErrorBoundary } from 'react-error-boundary';
import { useToast } from 'twenty-ui/components/feedback';

import { type HeadlessCommandContextApi } from '@/command-menu-item/engine-command/types/HeadlessCommandContextApi';
import { pressedState } from '@/command-menu-item/pressed';
import { ContextStoreComponentInstanceContext } from '@/context-store/states/contexts/ContextStoreComponentInstanceContext';
import { getToastOptionsFromError } from '@/error-handler/utils/getToastOptionsFromError';
import { ConfirmationDialog } from '@/ui/layout/dialog/components/ConfirmationDialog';
import { useDialog } from '@/ui/layout/dialog/hooks/useDialog';
import { type Button } from '~/areas/area';
import { allButtons } from '~/areas/buttons';

type AtWork = {
  button: Button;
  here: HeadlessCommandContextApi;
  rest: () => void;
};

const Press = ({ button, here, rest }: AtWork) => {
  const press = button.usePress();
  const { enqueueToast } = useToast();
  const { openDialog } = useDialog();
  const isBegun = useRef(false);
  const dialogId = `press-${button.name}`;
  const asked = button.asks?.(here);

  const run = async () => {
    try {
      await press(here);
    } catch (error) {
      enqueueToast(getToastOptionsFromError({ error }));
    } finally {
      rest();
    }
  };

  useEffect(() => {
    if (isBegun.current) return;
    isBegun.current = true;
    if (button.asks) openDialog(dialogId);
    else void run();
  });

  return (
    asked && (
      <ConfirmationDialog
        dialogId={dialogId}
        title={asked.title}
        subtitle={asked.text}
        confirmButtonText={asked.does}
        onConfirmClick={run}
        onClose={rest}
      />
    )
  );
};

/** Does what the pressed buttons do, wherever they were pressed, so that it goes on when the list they stood in has closed. */
export const CommandRunner = () => {
  const pressed = useAtomValue(pressedState);
  const setPressed = useSetAtom(pressedState);
  const { enqueueToast } = useToast();
  if (pressed.size === 0) return null;

  return allButtons().map((button) => {
    const here = pressed.get(button.name);
    if (!here) return null;
    const rest = () =>
      setPressed((was) => {
        const left = new Map(was);
        left.delete(button.name);

        return left;
      });

    return (
      <ErrorBoundary
        key={button.name}
        fallback={null}
        onError={(error) => {
          enqueueToast(getToastOptionsFromError({ error }));
          rest();
        }}
      >
        <ContextStoreComponentInstanceContext.Provider
          value={{ instanceId: here.contextStoreInstanceId }}
        >
          <Press button={button} here={here} rest={rest} />
        </ContextStoreComponentInstanceContext.Provider>
      </ErrorBoundary>
    );
  });
};
