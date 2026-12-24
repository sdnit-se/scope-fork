import { i18n } from '@lingui/core';
import { I18nProvider } from '@lingui/react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createStore, Provider } from 'jotai';
import { type ReactNode, useEffect, useRef } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { type Field, type Kind } from 'scope';
import { ToastProvider } from 'twenty-ui/components/feedback';

import { DateFormat } from '@/localization/constants/DateFormat';
import { TimeFormat } from '@/localization/constants/TimeFormat';
import { metadataStoreState } from '@/metadata-store/states/metadataStoreState';
import { FieldContext } from '@/object-record/record-field/ui/contexts/FieldContext';
import { FieldInputAnchorContextProvider } from '@/object-record/record-field/ui/contexts/FieldInputAnchorContext';
import { FieldInputEventContext } from '@/object-record/record-field/ui/contexts/FieldInputEventContext';
import { RecordFieldComponentInstanceContext } from '@/object-record/record-field/ui/states/contexts/RecordFieldComponentInstanceContext';
import { recordFieldInputLayoutDirectionLoadingComponentState } from '@/object-record/record-field/ui/states/recordFieldInputLayoutDirectionLoadingComponentState';
import { Input } from '@/records/Input';
import { kindsState } from '@/records/kinds';
import { type Row, type Values } from '@/records/values';
import { fields, objects } from '@/start/kinds';
import { AppToaster } from '@/ui/feedback/toast/components/AppToaster';
import { usePushFocusItemToFocusStack } from '@/ui/utilities/focus/hooks/usePushFocusItemToFocusStack';
import { FocusComponentType } from '@/ui/utilities/focus/types/FocusComponentType';
import { UserContext } from '@/users/contexts/UserContext';
import { FieldMetadataType } from '~/generated-metadata/graphql';
import { messages } from '~/locales/generated/sv-SE';

export const field = (name: string, more: Partial<Field> = {}): Field => ({
  name,
  words: name,
  type: 'text',
  one: false,
  needed: false,
  fixed: false,
  common: false,
  sets: true,
  ...more,
});

export const kind = (name: string, fields: Field[]): Kind => ({
  name,
  words: name,
  single: name,
  label: 'name',
  may: ['see', 'make', 'change', 'trash'],
  fields,
});

/** Everything around a screen that shows records, read in Swedish. */
export const around = (kinds: Kind[]) => {
  i18n.load({ 'sv-SE': messages });
  i18n.activate('sv-SE');
  const store = createStore();
  store.set(kindsState, kinds);
  for (const [name, current] of [
    ['objectMetadataItems', objects(kinds)],
    ['fieldMetadataItems', fields(kinds)],
  ] as const) {
    store.set(metadataStoreState.atomFamily(name), {
      current,
      draft: [],
      status: 'up-to-date',
    });
  }

  const World = ({ children }: { children: ReactNode }) => (
    <I18nProvider i18n={i18n}>
      <MemoryRouter>
        <Provider store={store}>
          <UserContext.Provider
            value={{
              dateFormat: DateFormat.YEAR_FIRST,
              timeFormat: TimeFormat.HOUR_24,
              timeZone: 'Europe/Stockholm',
            }}
          >
            <ToastProvider>
              {children}
              <AppToaster />
            </ToastProvider>
          </UserContext.Provider>
        </Provider>
      </MemoryRouter>
    </I18nProvider>
  );

  return { store, World };
};

const ID = 'cell';

const Focused = ({ children }: { children: ReactNode }) => {
  const { pushFocusItemToFocusStack } = usePushFocusItemToFocusStack();
  const anchorRef = useRef(null);

  useEffect(() => {
    pushFocusItemToFocusStack({
      focusId: ID,
      component: {
        type: FocusComponentType.OPENED_FIELD_INPUT,
        instanceId: ID,
      },
    });
  }, [pushFocusItemToFocusStack]);

  return (
    <FieldInputAnchorContextProvider
      value={{
        anchorRef,
        align: 'start',
        sideOffset: 0,
        alignOffset: 0,
        collisionPadding: 0,
      }}
    >
      {children}
    </FieldInputAnchorContextProvider>
  );
};

/** Opens a cell, and tells what it would have saved and how it was left. */
export const open = (
  one: Field,
  row: Values = {},
  {
    typed,
    others = [],
    parts = [],
  }: { typed?: string; others?: Kind[]; parts?: Field[] } = {},
) => {
  const deal = kind('deal', [one, ...parts]);
  const { store, World } = around([deal, ...others]);
  const left: { by: string; saved?: Values; stays?: boolean }[] = [];
  const by =
    (by: string) =>
    (args?: {
      newValue?: Values;
      skipPersist?: boolean;
      skipClose?: boolean;
    }) =>
      void left.push({
        by,
        ...(args?.skipPersist !== true &&
          args?.newValue !== undefined && { saved: args.newValue }),
        ...(args?.skipClose && { stays: true }),
      });
  store.set(
    recordFieldInputLayoutDirectionLoadingComponentState.atomFamily({
      instanceId: ID,
    }),
    false,
  );

  const { unmount } = render(
    <World>
      <RecordFieldComponentInstanceContext.Provider value={{ instanceId: ID }}>
        <FieldContext.Provider
          value={{
            recordId: '1',
            isLabelIdentifier: false,
            isRecordFieldReadOnly: false,
            fieldDefinition: {
              fieldMetadataId: one.name,
              label: one.name,
              iconName: '',
              type: FieldMetadataType.TEXT,
              metadata: { fieldName: one.name },
            },
          }}
        >
          <FieldInputEventContext.Provider
            value={{
              onEnter: by('enter'),
              onEscape: by('escape'),
              onTab: by('tab'),
              onShiftTab: by('shift+tab'),
              onSubmit: by('submit'),
              onCancel: by('cancel'),
              onClickOutside: by('outside'),
            }}
          >
            <Focused>
              <Input
                kind={deal}
                field={one}
                row={{ id: '1', ...row } as Row}
                typed={typed}
              />
            </Focused>
          </FieldInputEventContext.Provider>
        </FieldContext.Provider>
      </RecordFieldComponentInstanceContext.Provider>
      <button>Elsewhere</button>
    </World>,
  );

  return {
    left,
    unmount,
    box: () => screen.getAllByRole('textbox')[0],
    elsewhere: () => userEvent.click(screen.getByText('Elsewhere')),
  };
};
