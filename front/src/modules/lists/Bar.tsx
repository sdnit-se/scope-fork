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
import { usePushFocusItemToFocusStack } from '@/ui/utilities/focus/hooks/usePushFocusItemToFocusStack';
import { useRemoveFocusItemFromFocusStackById } from '@/ui/utilities/focus/hooks/useRemoveFocusItemFromFocusStackById';
import { FocusComponentType } from '@/ui/utilities/focus/types/FocusComponentType';
import { TopBar } from '@/ui/layout/top-bar/components/TopBar';
import { Chip } from '@/lists/Chip';
import { FieldChoices, useFieldIcon } from '@/lists/Fields';
import { GroupMenu, TestMenu, useFieldAt, useSaid } from '@/lists/TestMenu';
import { Options } from '@/lists/Options';
import { testOf, testsIn } from '@/lists/tests';
import { both, isKept, maySort, sortOf } from '@/lists/view';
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

const replaced = (tests: Where[], n: number, next: Where | undefined) => both(...(next ? (n < tests.length ? tests.with(n, next) : [...tests, next]) : tests.toSpliced(n, 1)));

const TestChip = ({ list, tests, n }: { list: List; tests: Where[]; n: number }) => {
  const { place, kind, tryOut } = list;
  const where = tests[n];
  const test = testOf(where);
  const at = useFieldAt(kind)(test?.field ?? '');
  const said = useSaid(at?.field, test);
  const iconOf = useFieldIcon();
  const change = (next: Where | undefined) => tryOut({ where: replaced(tests, n, next) ?? null });
  const inside = testsIn(where.any ? { all: where.any } : where.none ? { all: where.none } : where).length;

  return (
    <DropdownRoot dropdownId={`${place}-test-${n}`} type="picker">
      <Dropdown.Trigger
        nativeButton={false}
        render={
          <Chip
            Icon={at ? iconOf(at.field) : IconFilter}
            name={at ? at.words : where.words ? t`Any field` : t`Advanced filter`}
            value={at ? said : where.words ? `: ${where.words}` : ` · ${inside}`}
            onRemove={() => change(undefined)}
          />
        }
      />
      <DropdownContent align="start" sideOffset={8}>
        {at ? <TestMenu kind={kind} where={where} onChange={(next) => next && change(next)} /> : <GroupMenu kind={kind} where={where} onChange={change} />}
      </DropdownContent>
    </DropdownRoot>
  );
};

const FilterButton = ({ list }: { list: List }) => {
  const { place, kind, view, tryOut } = list;
  const tests = testsIn(view.ask.where);
  const [begun, setBegun] = useState<Where[]>();
  const [isGroup, setIsGroup] = useState(false);
  // While the menu is open it goes on setting the same test, and does not add another with each letter.
  const before = begun ?? tests;
  const change = (next: Where | undefined) => {
    setBegun(before);
    tryOut({ where: replaced(before, before.length, next) ?? null });
  };
  return (
    <DropdownRoot dropdownId={`${place}-filter`} type="picker" onOpenChange={() => { setBegun(undefined); setIsGroup(false); }}>
      <Dropdown.Trigger render={<LightButton>{t`Filter`}</LightButton>} />
      <DropdownContent align="end" sideOffset={8}>
        {isGroup ? (
          <GroupMenu kind={kind} where={testsIn(view.ask.where)[before.length] ?? { any: [] }} onChange={change} />
        ) : (
          <TestMenu kind={kind} first={view.columns.map(({ field }) => field)} onChange={change}>
            <Dropdown.ActionItem closeOnClick={false} startIcon={<IconFilter />} onClick={() => setIsGroup(true)}>{t`Advanced filter`}</Dropdown.ActionItem>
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
  const { place, kind, view, kept, words, trashed, isTried, mayKeep, tryOut, keep } = list;
  const picks = usePicks(place);
  const isMobile = useIsMobile();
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
          <Search key={kept.id} />
          <FilterButton list={list} />
          <SortButton list={list} />
          {!isMobile && (view.looks === 'table' || view.looks === 'list') && (
            <LightButton onClick={() => (picks.isOpen ? picks.none() : picks.set({ all: false, ids: [], open: true }))}>{picks.isOpen ? t`Done` : t`Select`}</LightButton>
          )}
          <Options />
        </>
      }
      bottomComponent={
        isShown && (
          <Chips>
            <div>
              {trashed && <Chip Icon={IconTrash} name={t`Deleted`} value="" isDanger onRemove={() => tryOut({ trashed: false })} />}
              {trashed && (order.length > 0 || isAsking) && <hr />}
              {order.map((one, n) => {
                const { field, down } = sortOf(one);
                const words = fieldOf(kind, field)?.words;
                // A view may be sorted by what is closed to whoever looks at it, and then it is sorted without that.
                if (!words) return null;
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
              {words.trim() !== '' && <Chip Icon={IconFilter} name={t`Any field`} value={`: ${words.trim()}`} onRemove={() => tryOut({ words: '' })} />}
              {tests.map((test, n) => (
                <TestChip key={`${n} ${testOf(test)?.field ?? ''}`} list={list} tests={tests} n={n} />
              ))}
              <LightButton emphasis="subtle" startIcon={<IconPlus />} onClick={() => openFilter(true)}>{t`Add filter`}</LightButton>
            </div>
            {isTried && (
              <div>
                <LightButton emphasis="subtle" onClick={() => tryOut({ where: undefined, order: undefined, words: '' })}>{t`Reset`}</LightButton>
                {mayKeep && <Button size="sm" variant="solid" color="accent" onClick={() => void keep()}>{t`Update view`}</Button>}
                <Button size="sm" variant="outline" color="accent" onClick={saveAs}>{isKept(view) && mayKeep ? t`Create view` : t`Save as new view`}</Button>
              </div>
            )}
          </Chips>
        )
      }
    />
  );
};
