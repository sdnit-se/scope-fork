import { styled } from '@linaria/react';
import { t } from '@lingui/core/macro';
import { useStore } from 'jotai';
import {
  type KeyboardEvent,
  useCallback,
  useContext,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from 'react';
import { type Kind, type Linked } from 'scope';
import { SidePanelPages } from 'twenty-shared/types';
import { useToast } from 'twenty-ui/components/feedback';
import { LightButton } from 'twenty-ui/components/input';
import { Dropdown } from 'twenty-ui/components/navigation';
import {
  IconChevronDown,
  IconChevronUp,
  IconEdit,
  IconPlus,
  useIcons,
} from 'twenty-ui/icon';
import { Button } from 'twenty-ui/primitives/input';
import { themeCssVariables, useTheme } from 'twenty-ui/theme';
import { v4 } from 'uuid';

import { recordStoreFamilyState } from '@/object-record/record-store/states/recordStoreFamilyState';
import { useStill } from '@/lists/useStill';
import { BoxedCell } from '@/records/Cell';
import {
  type Form,
  formState,
  useForgetForm,
  useKeepForm,
  useNewDraft,
  useTakeLeft,
} from '@/records/form/form';
import {
  isListOpen,
  isPressedHere,
  TAKES_TYPED,
  takeTyped,
  wrongInput,
} from '@/records/form/takeTyped';
import {
  isAwaited,
  keepTyped,
  letGo,
  lettersLeft,
  opensNoBox,
} from '@/records/keepTyped';
import { fieldOf, useKind } from '@/records/kinds';
import { letterOf } from '@/records/letterOf';
import { askedBy } from '@/records/page/layout';
import { useLayout } from '@/records/page/pages';
import { seen, useRows } from '@/records/seen';
import { useOpen } from '@/records/useOpen';
import { isUnanswered, useMake } from '@/records/useMake';
import { DraftContext, same, written } from '@/records/useSave';
import { isEmpty, type Row, type Values } from '@/records/values';
import { SidePanelOptionsDropdown } from '@/side-panel/components/SidePanelOptionsDropdown';
import { SIDE_PANEL_FOCUS_ID } from '@/side-panel/constants/SidePanelFocusId';
import { useNavigateSidePanel } from '@/side-panel/hooks/useNavigateSidePanel';
import { useSidePanelHistory } from '@/side-panel/hooks/useSidePanelHistory';
import { SidePanelPageComponentInstanceContext } from '@/side-panel/states/contexts/SidePanelPageComponentInstanceContext';
import { HeaderIdentifier } from '@/ui/layout/page/components/HeaderIdentifier';
import { PageCardHeader } from '@/ui/layout/page/components/PageCardHeader';
import { SidePanelFooter } from '@/ui/layout/side-panel/components/SidePanelFooter';
import { useHotkeysOnFocusedElement } from '@/ui/utilities/hotkey/hooks/useHotkeysOnFocusedElement';
import { useAtomComponentStateValue } from '@/ui/utilities/state/jotai/hooks/useAtomComponentStateValue';
import { useAtomFamilyStateValue } from '@/ui/utilities/state/jotai/hooks/useAtomFamilyStateValue';
import { word } from '~/areas/word';

const StyledForm = styled.div`
  display: flex;
  flex-direction: column;
  height: 100%;
  outline: none;
`;

const StyledFields = styled.div`
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: ${themeCssVariables.spacing[3]};
  min-height: 0;
  overflow-y: auto;
  padding: ${themeCssVariables.spacing[4]};

  > * {
    flex-shrink: 0;
  }
`;

const StyledLeft = styled.div`
  align-items: center;
  color: ${themeCssVariables.font.color.secondary};
  display: flex;
  flex-wrap: wrap;
  gap: ${themeCssVariables.spacing[1]};
`;

const CREATE = ['ctrl+Enter', 'meta+Enter', 'alt+Enter'];

type FormProps = { form: Form; kind: Kind; page: string };

const Fields = ({ form, kind, page }: FormProps) => {
  const { getIcon } = useIcons();
  const theme = useTheme();
  const store = useStore();
  const { enqueueToast } = useToast();
  const { removePageFromSidePanelHistory } = useSidePanelHistory();
  const { navigateSidePanel } = useNavigateSidePanel();
  const make = useMake();
  const open = useOpen(true);
  const newDraft = useNewDraft();
  const keep = useKeepForm();
  const forget = useForgetForm();
  const takeLeft = useTakeLeft();
  const isMade = useRef(false);
  /** What they typed for a field that had not come, once they have been told so. */
  const told = useRef('');
  const layout = useLayout(kind, 'form');
  const mayArrange = useKind('page')?.may.includes('change') === true;
  const row = (useAtomFamilyStateValue(recordStoreFamilyState, form.id) ?? {
    id: form.id,
  }) as Row;
  const [isWhole, setIsWhole] = useState(false);
  const [isBusy, setIsBusy] = useState(false);
  const boxes = useRef<HTMLDivElement>(null);
  const last = useRef<Element | null>(null);
  const options = useId();

  // Whoever may make a record may write in all of it until it is made.
  const mine = useMemo<Kind>(
    () => ({ ...kind, may: [...kind.may, 'change'] }),
    [kind],
  );
  const { shown, others } = askedBy(layout, kind);
  const fields = (isWhole ? [...shown, ...others] : shown).flatMap(
    (name) => fieldOf(kind, name) ?? [],
  );
  /** The one that is open from the start, for what is typed right after the press that began this. */
  const [first] = useState(
    () =>
      fields.find((field) => field.type !== 'flag' && isEmpty(field, row))
        ?.name,
  );
  useEffect(() => {
    if (first === undefined) opensNoBox();
  }, [first]);
  const count = shown.length + others.length;
  const single = word(kind.single ?? kind.words);
  const Icon = getIcon(kind.icon ?? undefined);

  // It may have been made, and only the answer was lost. Whoever took it back then would write the next record over it.
  const { sent, values: wrote = {} } = form.left ?? {};
  const { rows: before } = useRows(
    kind.name,
    sent && { fields: [], where: { field: 'id', is: sent.id } },
  );
  const wasMade = sent && before?.[0];
  // What they wrote after that was not sent, so it can still be had, for another one.
  const isMore =
    wasMade !== undefined &&
    Object.entries(wrote).some(
      ([name, value]) => !same(value, sent?.values[name]),
    );
  const isDone = wasMade && !isMore;
  const keepForm = useCallback(() => {
    if (!isMade.current) keep(isDone ? { ...form, left: undefined } : form);
  }, [keep, form, isDone]);
  useEffect(keepForm, [keepForm, row]);
  useEffect(() => {
    window.addEventListener('pagehide', keepForm);

    return () => {
      window.removeEventListener('pagehide', keepForm);
      // What the last input said as it was left has not been drawn yet when the menu takes the place of the form.
      keepForm();
    };
  }, [keepForm]);

  const create = async (another = false) => {
    if (isBusy) return;
    setIsBusy(true);
    // A field that never comes keeps nobody from saving what stands there. What they had typed for it can still be copied.
    if (told.current !== '' && told.current === lettersLeft()) letGo();
    told.current = '';
    // Those that wait may be let go meanwhile, such as when nobody goes by the name that was typed before them.
    const waiting = lettersLeft();
    if (!(await takeTyped())) {
      setIsBusy(false);
      const letters = lettersLeft() || waiting;
      const isLookedFor = isListOpen() && !wrongInput();
      if (!isLookedFor) told.current = lettersLeft();
      if (isLookedFor || letters !== '')
        enqueueToast({
          status: 'error',
          children: isLookedFor
            ? t`Nothing has been created yet, since what you typed is still being looked for. Wait a moment, or press Escape to leave it out.`
            : t`Nothing has been created yet. This stands in no field, and is left out if you create it now:`,
          description: letters || undefined,
          duration: 0,
        });

      return;
    }
    const { id: _, __typename, ...typed } = seen(store, form.id) ?? row;
    const values: Values = Object.fromEntries(
      Object.entries(typed).filter(([, value]) => value != null),
    );
    const linked = Object.values(values).map((value) => (value as Linked).id);
    const { id } = (form.sent ??= { id: v4(), values: written(values) });
    keepForm();
    isMade.current = await make(
      // Those that were made for a link that leads elsewhere by now are not needed.
      ...form.made.filter((one) => linked.includes(one.id)),
      { kind: kind.name, id, values },
    );
    setIsBusy(false);
    if (!isMade.current) {
      if (!isUnanswered(id)) form.sent = undefined;

      return;
    }
    forget(kind.name);

    if (another) {
      newDraft(page, { ...form, left: undefined });
      enqueueToast({ status: 'success', children: t`${single} created` });
    } else {
      open(kind.name, id, false, form.staysHere);
      removePageFromSidePanelHistory(page);
    }
  };

  // While a company is looked for, or a box is on its way, nothing has the keyboard that would hear it.
  const createWaiting = useStill(create);
  useEffect(() => {
    const hear = (event: globalThis.KeyboardEvent) => {
      if (event.key !== 'Enter' || !isAwaited()) return;
      if (!event.ctrlKey && !event.metaKey && !event.altKey) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      void createWaiting(event.altKey);
    };
    window.addEventListener('keydown', hear, true);

    return () => window.removeEventListener('keydown', hear, true);
  }, [createWaiting]);

  useHotkeysOnFocusedElement({
    keys: CREATE,
    focusId: SIDE_PANEL_FOCUS_ID,
    callback: (event: { altKey: boolean }) => void create(event.altKey),
    dependencies: [create],
  });

  /** An input that is open stands on top of the page, and belongs to the box that it was opened from. */
  const stands = (target: Element) => {
    const box = target.closest('[tabindex="0"]');
    if (box && boxes.current?.contains(box)) last.current = box;
  };

  const onKeyDown = (event: KeyboardEvent) => {
    if (
      event.key === 'Enter' &&
      (event.metaKey || event.ctrlKey || event.altKey)
    ) {
      event.preventDefault();
      event.nativeEvent.stopImmediatePropagation();
      event.stopPropagation();
      void create(event.altKey);
    }
    const target = event.target as Element;
    const isLeft = target.matches(
      '[data-field][tabindex="0"]:not([data-open])',
    );
    // Whoever writes on after Enter means the next field. The one that they have left would open again at the first space, with all of it marked,
    // and what they had written in it would be gone.
    const letter =
      isLeft && event.key !== ' ' ? letterOf(event.nativeEvent) : undefined;
    // An input that is open stands on top of the page, so the browser does not know which box comes after it. From a box that has the keyboard
    // back it would go to the link to the company that has just been picked in it, where Enter leaves the form.
    if (
      letter !== undefined ||
      (event.key === 'Tab' &&
        !isPressedHere(event.nativeEvent) &&
        (isLeft || !boxes.current?.contains(target)))
    ) {
      const all = [
        ...(boxes.current?.querySelectorAll<HTMLElement>('[tabindex="0"]') ??
          []),
      ];
      // Nothing has had the focus yet while the first one is open from the start.
      const at = last.current
        ? all.indexOf(last.current as HTMLElement)
        : all.findIndex((one) => one.dataset.field === first);
      const typeOf = (one: HTMLElement) =>
        fieldOf(kind, one.dataset.field ?? '')?.type;
      const next = letter
        ? all
            .slice(at + 1)
            .find((one) => one.dataset.field && typeOf(one) !== 'flag')
        : all[at + (event.shiftKey ? -1 : 1)];
      if (next === undefined) return;
      event.preventDefault();
      // It opens in a moment, and whoever types on does not wait for that. A box to tick does not open.
      const endTyped =
        typeOf(next) === 'flag' ? undefined : keepTyped(letter ?? '');
      setTimeout(() => {
        if (wrongInput()) return endTyped?.();
        next.focus({ focusVisible: true } as FocusOptions);
        // As in `goOn`.
        setTimeout(() => endTyped?.(true));
      });
    }
  };

  return (
    <DraftContext.Provider value={form}>
      <StyledForm onKeyDownCapture={onKeyDown}>
        <PageCardHeader
          title={
            <HeaderIdentifier
              icon={
                <Icon size={theme.icon.size.md} stroke={theme.icon.stroke.sm} />
              }
              title={t`Create ${single}`}
            />
          }
        />
        <StyledFields
          ref={boxes}
          onFocusCapture={({ target }) => stands(target)}
          onClickCapture={({ target }) => stands(target as Element)}
        >
          {form.left && (before || !sent) && (
            <StyledLeft>
              {wasMade
                ? t`What you wrote here before has been created, though no answer came.`
                : t`You wrote something here before that was never created.`}{' '}
              {isMore && t`What you wrote after that is not saved.`}
              {wasMade && (
                <LightButton
                  onClick={() =>
                    open(kind.name, wasMade.id, false, form.staysHere)
                  }
                >
                  {t`Open it`}
                </LightButton>
              )}
              {!isDone && (
                <LightButton
                  onClick={() =>
                    takeLeft(
                      page,
                      wasMade && form.left
                        ? {
                            ...form,
                            left: {
                              values: wrote,
                              // What went along with it is there already.
                              made: form.left.made.filter(
                                ({ id }) =>
                                  !Object.values(sent?.values ?? {}).includes(id),
                              ),
                            },
                          }
                        : form,
                    )
                  }
                >
                  {t`Get it back`}
                </LightButton>
              )}
            </StyledLeft>
          )}
          {fields.map((field) => (
            <BoxedCell
              key={`${form.id}-${field.name}`}
              kind={mine}
              field={field}
              row={row}
              place="form"
              isOpenAtFirst={field.name === first}
            />
          ))}
          {others.length > 0 && (
            <div>
              <LightButton
                startIcon={isWhole ? <IconChevronUp /> : <IconChevronDown />}
                onClick={() => setIsWhole(!isWhole)}
              >
                {isWhole ? t`Hide fields` : t`All fields (${count})`}
              </LightButton>
            </div>
          )}
        </StyledFields>
        <SidePanelFooter
          actions={[
            <SidePanelOptionsDropdown key="options" dropdownId={options}>
              <Dropdown.ActionItem
                startIcon={<IconPlus />}
                shortcut={['Alt', 'Enter']}
                disabled={isBusy}
                onClick={() => void create(true)}
              >{t`Create another`}</Dropdown.ActionItem>
              {mayArrange && (
                <Dropdown.ActionItem
                  startIcon={<IconEdit />}
                  onClick={() =>
                    navigateSidePanel({
                      page: SidePanelPages.RecordCreationFormSettings,
                      pageTitle: t`Edit form`,
                      pageIcon: IconEdit,
                      pageId: `form.${kind.name}`,
                    })
                  }
                >{t`Edit form`}</Dropdown.ActionItem>
              )}
            </SidePanelOptionsDropdown>,
            <Button
              key="create"
              startIcon={<IconPlus />}
              size="sm"
              variant="solid"
              color="accent"
              shortcut={['Mod', 'Enter']}
              loading={isBusy}
              {...TAKES_TYPED}
              onClick={() => void create()}
            >{t`Create`}</Button>,
          ]}
        />
      </StyledForm>
    </DraftContext.Provider>
  );
};

/** The form for a new record. Nothing is made until somebody says so, and what is typed waits while they look at another page. */
export const NewRecord = () => {
  const form = useAtomComponentStateValue(formState);
  const { instanceId } = useContext(SidePanelPageComponentInstanceContext) ?? {
    instanceId: '',
  };
  const kind = useKind(form?.kind);

  return (
    form &&
    kind && <Fields key={form.id} form={form} kind={kind} page={instanceId} />
  );
};
