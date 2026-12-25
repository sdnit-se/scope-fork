import { styled } from '@linaria/react';
import { t } from '@lingui/core/macro';
import { useCallback, useEffect, useState } from 'react';
import { type Where } from 'scope';
import { LightButton, SearchInput } from 'twenty-ui/components/input';
import { Dropdown } from 'twenty-ui/components/navigation';
import { IconArrowDown, IconArrowUp, IconFilter, IconPlus, IconTrash } from 'twenty-ui/icon';
import { Button } from 'twenty-ui/primitives/input';
import { themeCssVariables } from 'twenty-ui/theme';
import { useIsMobile } from 'twenty-ui/utilities';
import { useDebouncedCallback } from 'use-debounce';

import { fieldOf } from '@/records/kinds';
import { DropdownContent } from '@/ui/layout/dropdown/components/DropdownContent';
import { DropdownRoot } from '@/ui/layout/dropdown/components/DropdownRoot';
import { useCloseDropdown } from '@/ui/layout/dropdown/hooks/useCloseDropdown';
import { useWorkspaceSurface } from '@/ui/layout/hooks/useWorkspaceSurface';
import { GenericDropdownContentWidth } from '@/ui/layout/dropdown/constants/GenericDropdownContentWidth';
import { usePushFocusItemToFocusStack } from '@/ui/utilities/focus/hooks/usePushFocusItemToFocusStack';
import { useRemoveFocusItemFromFocusStackById } from '@/ui/utilities/focus/hooks/useRemoveFocusItemFromFocusStackById';
import { FocusComponentType } from '@/ui/utilities/focus/types/FocusComponentType';
import { TopBar } from '@/ui/layout/top-bar/components/TopBar';
import { Chip } from '@/lists/Chip';
import { FieldChoices, useFieldIcon } from '@/lists/Fields';
import { GroupMenu, TestMenu, useFieldAt, useSaid, useTests } from '@/lists/TestMenu';
import { Options } from '@/lists/Options';
import { testOf, testsIn } from '@/lists/tests';
import { maySort, sortOf } from '@/lists/view';
import { type List, useList, usePicks } from '@/lists/useList';
import { useMenuOpen, Views } from '@/lists/Views';
import { word } from '~/areas/word';

const Chips = styled.div`
  align-items: center;
  border-top: 1px solid ${themeCssVariables.border.color.light};
  display: flex;
  gap: ${themeCssVariables.spacing[2]};
  justify-content: space-between;
  min-height: 32px;
  padding: ${themeCssVariables.spacing[1]} 0;
  z-index: 4;

  & > div {
    align-items: center;
    display: flex;
    gap: ${themeCssVariables.spacing[2]};
    overflow-x: auto;
    scrollbar-width: none;
  }

  & > div:not(:first-child) {
    flex-shrink: 0;
  }

  & hr {
    background: ${themeCssVariables.background.quaternary};
    border: none;
    flex-shrink: 0;
    height: 16px;
    margin: 0;
    width: 1px;
  }
`;

const SearchBox = styled.div`
  width: 220px;
`;

/** On a phone, and in the panel beside a page, the search has a row of its own, or it would stand over the name of the view. */
const SearchRow = styled.div`
  padding: 0 ${themeCssVariables.spacing[2]} ${themeCssVariables.spacing[1]} ${themeCssVariables.spacing[1]};

  & > div {
    width: 100%;
  }
`;

/** Looks for words anywhere in the records of this list. */
const Search = () => {
  const { place, words, tryOut } = useList();
  const [typed, setTyped] = useState(words);
  const send = useDebouncedCallback((next: string) => tryOut({ words: next }), 150);
  const focusId = `${place}-search`;
  const { pushFocusItemToFocusStack } = usePushFocusItemToFocusStack();
  const { removeFocusItemFromFocusStackById } = useRemoveFocusItemFromFocusStackById();
  const leave = useCallback(() => removeFocusItemFromFocusStackById({ focusId }), [focusId, removeFocusItemFromFocusStackById]);
  useEffect(() => leave, [leave]);
  // What somebody typed goes when the search is emptied from somewhere else, such as another view.
  const [was, setWas] = useState(words);
  if (was !== words) {
    setWas(words);
    if (!send.isPending()) setTyped(words);
  }

  return (
    <SearchBox>
      <SearchInput
        size="sm"
        value={typed}
        placeholder={t`Search`}
        onChange={({ target }) => {
          setTyped(target.value);
          send(target.value);
        }}
        onFocus={() =>
          pushFocusItemToFocusStack({
            focusId,
            component: { type: FocusComponentType.TEXT_INPUT, instanceId: focusId },
            globalHotkeysConfig: { enableGlobalHotkeysConflictingWithKeyboard: false },
          })
        }
        onBlur={() => {
          send.flush();
          leave();
        }}
      />
    </SearchBox>
  );
};

const TestChip = ({ list, where, n }: { list: List; where: Where; n: number }) => {
  const { place, kind } = list;
  const tests = useTests(list);
  const test = testOf(where);
  const at = useFieldAt(kind)(test?.field ?? '');
  const said = useSaid(at?.field, test);
  const iconOf = useFieldIcon();
  const change = (next: Where | undefined) => tests.change(n, next);
  const id = `${place}-test-${n}`;
  const { closeDropdown } = useCloseDropdown();
  const inside = testsIn(where.any ? { all: where.any } : where.none ? { all: where.none } : where).length;

  return (
    <DropdownRoot dropdownId={id} type="picker" onOpenChange={tests.end}>
      <Dropdown.Trigger
        nativeButton={false}
        render={
          <Chip
            Icon={at ? iconOf(at.field) : IconFilter}
            name={at ? at.words : where.words ? t`Search` : t`Advanced filter`}
            value={at ? said : where.words ? `: ${where.words}` : ` · ${inside}`}
            onRemove={() => {
              // Once nothing is left of what a link asks, they are back where they were before it.
              if (list.isLed && tests.tests.length === 1) list.unask();
              else change(undefined);
              // The next test on the same field takes this one's place, and begins anew.
              tests.end();
            }}
          />
        }
      />
      <DropdownContent align="start" sideOffset={8} width={GenericDropdownContentWidth.ExtraLarge}>
        {at ? (
          <TestMenu kind={kind} where={where} onChange={(next) => { tests.atEnd.current = next ? undefined : () => change(undefined); if (next) change(next); }} />
        ) : (
          <GroupMenu
            kind={kind}
            where={where}
            onChange={(next) => {
              change(next);
              // Without a rule there is no such filter, and the menu would go on with the next one that takes its place.
              if (!next) closeDropdown(id);
            }}
            atEnd={tests.atEnd}
          />
        )}
      </DropdownContent>
    </DropdownRoot>
  );
};

const FilterButton = ({ list }: { list: List }) => {
  const { place, kind, view } = list;
  const { tests, change: set, end, atEnd } = useTests(list);
  /** The group that is being made. In the list it can stand as rules of their own. */
  const [group, setGroup] = useState<Where>();
  const change = (next: Where | undefined) => set(tests.length, next);
  return (
    <DropdownRoot dropdownId={`${place}-filter`} type="picker" onOpenChange={() => { end(); setGroup(undefined); }}>
      <Dropdown.Trigger render={<LightButton>{t`Filter`}</LightButton>} />
      <DropdownContent align="end" sideOffset={8} width={GenericDropdownContentWidth.ExtraLarge}>
        {group ? (
          <GroupMenu kind={kind} where={group} onChange={(next) => { setGroup(next ?? { any: [] }); change(next); }} atEnd={atEnd} />
        ) : (
          <TestMenu kind={kind} first={view.columns.map(({ field }) => field)} onChange={change}>
            <Dropdown.ActionItem closeOnClick={false} startIcon={<IconFilter />} onClick={() => setGroup({ any: [] })}>{t`Advanced filter`}</Dropdown.ActionItem>
            <Dropdown.Separator />
          </TestMenu>
        )}
      </DropdownContent>
    </DropdownRoot>
  );
};

const SortButton = ({ list }: { list: List }) => {
  const { place, kind, view, tryOut } = list;
  const [isDown, setIsDown] = useState(false);
  const order = view.ask.order ?? [];
  return (
    <DropdownRoot dropdownId={`${place}-sort`} type="picker">
      <Dropdown.Trigger render={<LightButton>{t`Sort`}</LightButton>} />
      <DropdownContent align="end" sideOffset={8}>
        <Dropdown.Section>
          <Dropdown.OptionItem selected={!isDown} closeOnSelect={false} startIcon={<IconArrowUp />} onSelect={() => setIsDown(false)}>{t`Ascending`}</Dropdown.OptionItem>
          <Dropdown.OptionItem selected={isDown} closeOnSelect={false} startIcon={<IconArrowDown />} onSelect={() => setIsDown(true)}>{t`Descending`}</Dropdown.OptionItem>
        </Dropdown.Section>
        <Dropdown.Separator />
        <FieldChoices
          closes
          kind={kind}
          fields={kind.fields.filter(maySort)}
          first={view.columns.map(({ field }) => field)}
          onPick={({ name }) => tryOut({ order: [...order.filter((one) => sortOf(one).field !== name), isDown ? `-${name}` : name] })}
        />
      </DropdownContent>
    </DropdownRoot>
  );
};

/** What stands above a list: which view it is, the words to look for, tests, orders and how it looks. */
export const Bar = ({ count }: { count?: number }) => {
  const list = useList();
  const { place, kind, view, kept, words, trashed, isTried, isLed, tryOut, keep, unask } = list;
  const picks = usePicks(place);
  const isMobile = useIsMobile();
  const isNarrow = useWorkspaceSurface().type === 'side-panel' || isMobile;
  const [isNew, setIsNew] = useState(false);
  const openViews = useMenuOpen(`${place}-views`);
  const openFilter = useMenuOpen(`${place}-filter`);
  const tests = testsIn(view.ask.where);
  const order = view.ask.order ?? [];
  const isShown = trashed || isTried || tests.length > 0 || order.length > 0;
  const isAsking = tests.length > 0 || words.trim() !== '';
  const saveAs = () => {
    setIsNew(true);
    openViews(true);
  };

  return (
    <TopBar
      leftComponent={<Views count={count} isNew={isNew} onNew={setIsNew} />}
      rightComponent={
        <>
          {!isNarrow && <Search key={kept.id} />}
          <FilterButton list={list} />
          <SortButton list={list} />
          {!isMobile && (view.looks === 'table' || view.looks === 'list') && (
            <LightButton onClick={() => (picks.isOpen ? picks.none() : picks.set({ all: false, ids: [], open: true }))}>{picks.isOpen ? t`Done` : t`Select`}</LightButton>
          )}
          <Options />
        </>
      }
      middleComponent={
        isNarrow && (
          <SearchRow>
            <Search key={kept.id} />
          </SearchRow>
        )
      }
      bottomComponent={
        isShown && (
          <Chips>
            <div>
              {trashed && <Chip Icon={IconTrash} name={t`Deleted`} value="" isDanger onRemove={() => (isLed && tests.length === 0 ? unask() : tryOut({ trashed: false }))} />}
              {trashed && (order.length > 0 || isAsking) && <hr />}
              {order.map((one, n) => {
                const { field, down } = sortOf(one);
                const words = fieldOf(kind, field)?.words;
                // A view may be sorted by what is closed to whoever looks at it. Its name may promise the largest all the same.
                if (!words) return <small key={field} style={{ alignSelf: 'center', color: 'var(--t-font-color-tertiary)' }}>{t`The order of this list is closed to you.`}</small>;
                return (
                  <Chip
                    key={field}
                    Icon={down ? IconArrowDown : IconArrowUp}
                    name={word(words)}
                    value=""
                    onClick={() => tryOut({ order: order.with(n, down ? field : `-${field}`) })}
                    onRemove={() => tryOut({ order: order.toSpliced(n, 1) })}
                  />
                );
              })}
              {order.length > 0 && isAsking && <hr />}
              {words.trim() !== '' && <Chip Icon={IconFilter} name={t`Search`} value={`: ${words.trim()}`} onRemove={() => tryOut({ words: '' })} />}
              {tests.map((test, n) => (
                <TestChip key={`${n} ${testOf(test)?.field ?? ''}`} list={list} where={test} n={n} />
              ))}
              <LightButton emphasis="subtle" startIcon={<IconPlus />} onClick={() => openFilter(true)}>{t`Add filter`}</LightButton>
            </div>
            {isTried && (
              <div>
                <LightButton emphasis="subtle" onClick={unask}>{t`Reset`}</LightButton>
                {!isMobile && <Button size="sm" variant="outline" color="accent" onClick={() => (kept.owner ? void keep() : saveAs())}>{kept.owner ? t`Update view` : t`Save as mine`}</Button>}
              </div>
            )}
          </Chips>
        )
      }
    />
  );
};
