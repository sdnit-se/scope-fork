import { Face } from '@/file/components/Face';
import { t } from '@lingui/core/macro';
import { useAtomValue, useStore } from 'jotai';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import {
  type Hit,
  type Kind,
  type Linked,
  moves,
  scope,
  sentence,
  type Step,
} from 'scope';
import { Key } from 'ts-key-enum';
import { useToast } from 'twenty-ui/components/feedback';
import { ListItemButton } from 'twenty-ui/components/navigation';
import { IconForbid, IconPlus } from 'twenty-ui/icon';
import { ListItem } from 'twenty-ui/primitives/navigation';

import { RecordPickerLoadingSkeletonList } from '@/object-record/record-picker/components/RecordPickerLoadingSkeletonList';
import { keepTyped } from '@/records/keepTyped';
import { fieldOf, kindOf, kindsState, mayBegin } from '@/records/kinds';
import { called, shapeOf } from '@/records/values';
import { SelectOptionIcon } from '@/ui/input/components/SelectOptionIcon';
import { DropdownMenuItemsContainer } from '@/ui/layout/dropdown/components/DropdownMenuItemsContainer';
import { DropdownMenuSearchInput } from '@/ui/layout/dropdown/components/DropdownMenuSearchInput';
import { DropdownMenuSeparator } from '@/ui/layout/dropdown/components/DropdownMenuSeparator';
import { SelectableList } from '@/ui/layout/selectable-list/components/SelectableList';
import { SelectableListItem } from '@/ui/layout/selectable-list/components/SelectableListItem';
import { isSelectedItemIdComponentFamilyState } from '@/ui/layout/selectable-list/states/isSelectedItemIdComponentFamilyState';
import { selectedItemIdComponentState } from '@/ui/layout/selectable-list/states/selectedItemIdComponentState';
import { useHotkeysOnFocusedElement } from '@/ui/utilities/hotkey/hooks/useHotkeysOnFocusedElement';
import { isWrittenIn } from '@/ui/utilities/hotkey/utils/isWrittenIn';
import { useAtomComponentFamilyStateValue } from '@/ui/utilities/state/jotai/hooks/useAtomComponentFamilyStateValue';
import { word } from '~/areas/word';

/** A record that can be picked, with its kind. */
export type Picked = { id: string; kind: string; name: string };

const MANY = 30;

/** Finds records of these kinds by some words, the best first, or those that somebody touched last when there are none. */
const find = async (
  all: Kind[],
  kinds: string[],
  words: string,
): Promise<Picked[]> => {
  const text = words.trim();
  const there = kinds
    .map((name) => kindOf(all, name))
    .filter((kind) => kind !== undefined);
  const { answers } = await scope.call([
    ...(text === ''
      ? []
      : [
          {
            do: 'search',
            // Somebody with only one of two names is not who was meant.
            with: { words: text, kinds, limit: MANY, whole: true },
          },
        ]),
    // The words of a search begin a word. What stands inside one is found here.
    ...there.map(({ name, label }): Step => ({
      do: 'find',
      with: {
        kind: name,
        fields: [label],
        limit: Math.ceil(MANY / there.length),
        ...(text === ''
          ? { order: ['-changed_at'] }
          : { order: [label], where: { field: label, has: text } }),
      },
    })),
  ]);
  const hits: Hit[] = text === '' ? [] : answers.shift().hits;
  const more = answers.flatMap(
    ({ rows }: { rows: Record<string, string>[] }, at: number) =>
      rows.map((row) => ({
        id: row.id,
        kind: there[at].name,
        name: row[there[at].label] ?? '',
      })),
  );

  return [
    ...hits,
    ...more.filter(({ id }) => hits.every((hit) => hit.id !== id)),
  ];
};

/** Those records as they are typed for, for a list that shows them. */
export const useFound = (kinds: string[], words: string) => {
  const all = useAtomValue(kindsState);
  const [found, setFound] = useState<{ for?: string; hits: Picked[] }>({
    hits: [],
  });
  const [sorry, setSorry] = useState<string>();
  const asked = JSON.stringify([kinds, words.trim(), all.length]);

  useEffect(() => {
    let isOver = false;
    const ask = async () => {
      const hits = await find(all, kinds, words);
      if (isOver) return;
      // Whoever presses at that moment means one of those that stood there.
      moves();
      setFound({ for: asked, hits });
      setSorry(undefined);
    };
    const wait = setTimeout(
      () => ask().catch((error) => !isOver && setSorry(sentence(error))),
      words.trim() === '' ? 0 : 100,
    );

    return () => {
      isOver = true;
      clearTimeout(wait);
    };
    // The question is all that decides what is asked.
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, [asked]);

  const isFresh = found.for === asked;

  // Enter or Tab that comes before the answer waits for it, and is for what had been typed then.
  const [waiting, setWaiting] = useState<{
    for: string;
    does: (hits: Picked[]) => void;
  }>();
  useEffect(() => {
    if (!waiting) return;
    const isMeant = waiting.for === asked;
    if (isMeant && !isFresh && sorry === undefined) return;
    setWaiting(undefined);
    if (isMeant && isFresh) waiting.does(found.hits);
  });

  return {
    hits: found.hits,
    isThere: found.for !== undefined,
    /** What they were asked for with. */
    asked: found.for,
    /** Whether they fit what was typed last, and not what stood there before. */
    isFresh,
    sorry,
    /** Does something with what is found by the words that stand there now, once the answer has come. */
    whenFound: (does: (hits: Picked[]) => void) =>
      setWaiting({ for: asked, does }),
    isWaiting: waiting !== undefined,
  };
};

type LineProps = {
  list: string;
  id: string;
  picked: boolean;
  /** Enter picks nothing while this is false. */
  takesEnter?: boolean;
  many?: boolean;
  icon: ReactNode;
  beside?: string;
  onPick: () => void;
  children: ReactNode;
};

const Line = ({
  list,
  id,
  picked,
  takesEnter = true,
  many,
  icon,
  beside,
  onPick,
  children,
}: LineProps) => (
  <SelectableListItem itemId={id} onEnter={() => takesEnter && onPick()}>
    <ListItemButton
      role="option"
      data-dropdown-item=""
      data-row={id}
      data-dropdown-option-item={takesEnter ? '' : undefined}
      onClick={onPick}
      focused={useAtomComponentFamilyStateValue(
        isSelectedItemIdComponentFamilyState,
        id,
        list,
      )}
      aria-selected={picked}
      selected={picked}
      indicator={many ? 'checkbox' : 'check'}
      description={beside}
      startIcon={icon}
    >
      {children}
    </ListItemButton>
  </SelectableListItem>
);

type PickerProps = {
  /** The kinds of record to pick from. */
  kinds: string[];
  /** Who has the keyboard while it is open. */
  focusId: string;
  /** Those that are picked already, which come first. */
  picked?: (Linked & { kind?: string })[];
  /** Whether several can be picked, one after the other. */
  many?: boolean;
  /** Whether it stays when one has been picked, as in a panel. Tab goes on in the panel then, and picks none. */
  stays?: boolean;
  /** The words for picking none. Without them one has to be picked. */
  none?: string;
  without?: string[];
  /** What somebody has typed already, before it opened. */
  typed?: string;
  /** Whether it opens upwards, with the words to look for next to what it opened from. */
  upwards?: boolean;
  /** `way` says where Tab and Shift+Tab go on to. With `isClosed` this has closed already, before the answer to what somebody pressed Enter on. */
  onPick: (picked: Picked | null, way?: Way, isClosed?: boolean) => void;
  /** Makes a new one of what was typed. */
  onMake?: (kind: string, words: string) => void;
  onLeave: (way?: Way) => void;
};

type Way = 'on' | 'back';

/** Finds records by words and lets somebody pick one, several or none, or make one that is not there. */
export const Picker = ({
  kinds,
  focusId,
  picked = [],
  many,
  stays,
  none,
  without = [],
  typed = '',
  upwards,
  onPick: pick,
  onMake: make,
  onLeave,
}: PickerProps) => {
  const all = useAtomValue(kindsState);
  const store = useStore();
  const { enqueueToast } = useToast();
  const [words, setWords] = useState(typed);
  const { hits, isThere, asked, isFresh, sorry, whenFound, isWaiting } =
    useFound(kinds, words);
  const isLooking = words.trim() !== '';
  const makesOne = useRef<HTMLButtonElement>(null);
  // Each answer is a list of its own, so that the best of it has the keyboard and not one that stood in the answer before.
  const list = `${focusId}-list-${asked}`;
  // Whoever types a name and presses Enter means the one with that name, and not to pick none.
  const nobody = isLooking ? undefined : none;
  const has = (id: string) => picked.some((one) => one.id === id);
  const mine = picked.map(({ id, name, kind = kinds[0] }): Picked => ({
    id,
    kind,
    name: name ?? '',
  }));
  const shown = [
    ...(isLooking ? [] : mine),
    ...hits.filter(({ id }) => !without.includes(id) && (isLooking || !has(id))),
  ];
  const isNothing = isLooking && isFresh && shown.length === 0;
  const makes = make
    ? kinds.filter((name) => {
        const kind = kindOf(all, name);

        // One that has to have more than a name, as a colleague has an address, cannot be made of what was typed.
        return (
          kind !== undefined &&
          mayBegin(kind) &&
          fieldOf(kind, kind.label) !== undefined &&
          kind.fields.every(
            ({ name, needed }) => !needed || name in called(kind, 'x y'),
          )
        );
      })
    : [];

  /** Picks what Enter or Tab meant also when this closes before the answer, and nobody has taken it back or picked another. */
  const ifClosed = useRef<() => Promise<void>>(undefined);
  const onPick: typeof pick = (...one) => {
    ifClosed.current = undefined;
    pick(...one);
  };
  const onMake: typeof make = (...one) => {
    ifClosed.current = undefined;
    make?.(...one);
  };

  useHotkeysOnFocusedElement({
    keys: Key.Escape,
    callback: () => onLeave(),
    focusId,
    dependencies: [onLeave],
  });

  // What is typed after Enter or Tab, while that waits for the answer, is for what comes next.
  const box = useRef<HTMLInputElement>(null);
  const isNew = useRef(true);
  useEffect(() => {
    const { activeElement: at } = document;
    if (isWaiting && !many) box.current?.blur();
    // In a form they write in the next field by now, while this one still says that it has found nothing.
    else if (isNew.current || !isWrittenIn(at))
      box.current?.focus({ preventScroll: true });
    isNew.current = false;
  });
  // It is given on once this has closed, since by then the keyboard is where it goes next, such as on the cell below.
  const isPicked = useRef(false);
  const giveOn = useRef<(isGoneOn: boolean) => void>(undefined);
  useEffect(
    () => () => {
      giveOn.current?.(isPicked.current);
      void ifClosed.current?.();
    },
    [],
  );
  useEffect(() => {
    if (!isWaiting) return undefined;
    const hear = ({ key }: KeyboardEvent) => {
      if (key === Key.Escape) ifClosed.current = undefined;
    };
    window.addEventListener('keydown', hear, true);

    return () => window.removeEventListener('keydown', hear, true);
  }, [isWaiting]);
  const pickBest = (way?: Way) => {
    if (!many) giveOn.current = keepTyped('', true);
    const bestOf = (found: Picked[]) =>
      found.find(({ id }) => !without.includes(id));
    whenFound((found) => {
      ifClosed.current = undefined;
      const best = bestOf(found);
      if (!best) return;
      isPicked.current = true;
      onPick(best, ...(way ? [way] : []));
    });
    // What is picked in a panel is only for that, and is gone with it.
    if (stays) return;
    ifClosed.current = async () => {
      const sorry = (children: string) =>
        enqueueToast({
          status: 'error',
          children,
          description: words,
          duration: 0,
        });
      try {
        const best = bestOf(await find(all, kinds, words));
        if (best) pick(best, undefined, true);
        else sorry(t`Nothing goes by what you typed, so it is not saved:`);
      } catch (error) {
        sorry(sentence(error));
      }
    };
  };

  const parts = [
    <DropdownMenuSearchInput
      key="words"
      ref={box}
      value={words}
      onChange={({ target }) => {
        setWords(target.value);
        ifClosed.current = undefined;
      }}
      onKeyDown={(event) => {
        const { key } = event;
        const isTab = key === Key.Tab && !many && !stays;
        if (!isTab && key !== Key.Enter) return;
        const way = !isTab ? undefined : event.shiftKey ? 'back' : 'on';
        if (isTab) event.preventDefault();
        if (isLooking && !isFresh) return pickBest(way);
        if (!isTab) return;
        // From words that nothing goes by, it leads to the button that makes one of them.
        if (isNothing) return makesOne.current?.focus();
        const marked = store.get(
          selectedItemIdComponentState.atomFamily({ instanceId: list }),
        );
        // It goes on with the line that Enter would take, once somebody has looked for one or gone to one with the arrows.
        const isMeant =
          isLooking ||
          (isFresh &&
            marked !== ((nobody === undefined && shown[0]?.id) || null));
        if (!isMeant) return onLeave(way);
        onPick(
          marked === 'none'
            ? null
            : (shown.find(({ id }) => id === marked) ?? shown[0]),
          way,
        );
      }}
      autoFocus
      data-finds-nothing={isNothing ? '' : undefined}
      aria-busy={isWaiting || undefined}
      role="combobox"
    />,
    <DropdownMenuItemsContainer key="found" hasMaxHeight isMultiSelect={many}>
      <SelectableList
        selectableListInstanceId={list}
        selectableItemIdArray={[
          ...(nobody === undefined ? [] : ['none']),
          ...shown.map(({ id }) => id),
        ]}
        focusId={focusId}
        // Enter would take the link away if the first line, which is none, had the keyboard.
        shouldPreselectFirstItem={nobody === undefined}
      >
        {nobody !== undefined && (
          <Line
            list={list}
            id="none"
            picked={picked.length === 0}
            icon={<SelectOptionIcon Icon={IconForbid} />}
            onPick={() => onPick(null)}
          >
            {nobody}
          </Line>
        )}
        {isThere || shown.length > 0 ? (
          shown.map((one) => (
            <Line
              key={one.id}
              list={list}
              id={one.id}
              picked={has(one.id)}
              // Whoever types a name and presses Enter at once would else pick who stood first before.
              takesEnter={isFresh}
              many={many}
              beside={
                kinds.length > 1
                  ? word(kindOf(all, one.kind)?.single ?? one.kind)
                  : undefined
              }
              icon={
                <Face
                  colorSeed={one.id}
                  name={one.name}
                  size="md"
                  shape={shapeOf(one.kind)}
                />
              }
              onPick={() => onPick(one)}
            >
              {one.name || t`Untitled`}
            </Line>
          ))
        ) : sorry === undefined ? (
          <RecordPickerLoadingSkeletonList />
        ) : null}
        {isThere && shown.length === 0 && (
          <ListItem disabled>{sorry ?? t`No records found`}</ListItem>
        )}
      </SelectableList>
    </DropdownMenuItemsContainer>,
    makes.length > 0 && (
      <DropdownMenuItemsContainer key="make" scrollable={false}>
        {makes.map((kind, at) => (
          <ListItemButton
            key={kind}
            ref={at === 0 ? makesOne : undefined}
            startIcon={<IconPlus />}
            onClick={() => onMake?.(kind, words.trim())}
          >
            {makes.length === 1
              ? t`Add New`
              : word(kindOf(all, kind)?.single ?? kind)}
          </ListItemButton>
        ))}
      </DropdownMenuItemsContainer>
    ),
  ].filter(Boolean);

  return (upwards ? parts.reverse() : parts).flatMap((part, at) =>
    at === 0 ? [part] : [<DropdownMenuSeparator key={at} />, part],
  );
};
