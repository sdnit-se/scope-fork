import { t } from '@lingui/core/macro';
import { useAtomValue } from 'jotai';
import { type ComponentProps, type ReactNode, type RefObject, useMemo, useRef, useState } from 'react';
import { type Field, type Kind, type Where } from 'scope';
import { Dropdown } from 'twenty-ui/components/navigation';
import { IconChevronRight, IconFilter, IconPlus, IconTrash, IconUserCircle } from 'twenty-ui/icon';

import { ChoiceTag, wordOf } from '@/records/Shown';
import { fieldOf, kindOf, kindsState, useKind } from '@/records/kinds';
import { useNumbers } from '@/records/useNumbers';
import { useFound } from '@/records/Picker';
import { useRows } from '@/records/seen';
import { useWritten } from '@/records/written';
import { Select } from '@/ui/input/components/Select';
import { useMarksAll } from '@/ui/input/hooks/useMarksAll';
import { useCloseDropdown } from '@/ui/layout/dropdown/hooks/useCloseDropdown';
import { FieldChoices, useFieldIcon } from '@/lists/Fields';
import { type Asks, asksOf, isWhole, type Stretch, stretchWords, type Test, testOf, testsIn, type Unit, whereOf, wordsOf } from '@/lists/tests';
import { type List } from '@/lists/useList';
import { both } from '@/lists/view';
import { word } from '~/areas/word';
import { soon } from '~/utils/soon';

const DatePicker = soon(() => import('@/ui/input/components/internal/date/components/DatePicker').then((it) => ({ default: it.DatePicker })), null);

/** The field that a test is on, also when it is one of a record that this kind links to, such as `company.city`. */
export const useFieldAt = (kind: Kind) => {
  const kinds = useAtomValue(kindsState);
  return (path: string): { field: Field; words: string } | undefined => {
    const [name, ...rest] = path.split('.');
    const link = fieldOf(kind, name);
    if (rest.length === 0) return link && { field: link, words: word(link.words) };
    const field = fieldOf(kindOf(kinds, link?.links), rest.join('.'));
    return link && field && { field, words: `${word(link.words)} / ${word(field.words)}` };
  };
};

const listed = (value: unknown): string[] => (Array.isArray(value) ? value : value === undefined || value === null ? [] : [value]).map(String);

/** Whether it is a day, or a moment of one, and not something like `today-7d`. */
const isDay = ({ type }: Field, value: string) => (type === 'date' || type === 'time') && /^\d{4}-\d\d-\d\d/.test(value);

/** What may be of any kind is mostly one of these. */
const ANY = ['company', 'person', 'deal'];
const isLink = ({ type }: Pick<Field, 'type'>) => ['link', 'links', 'any'].includes(type);

const useNamesOf = (name: string | undefined, ids: string[]) => {
  const kind = useKind(name);
  const { rows } = useRows(kind?.name ?? '', kind && ids.length > 0 ? { fields: [kind.label], where: { field: 'id', is: ids }, limit: 200 } : undefined);
  return (id: string) => rows?.find((row) => row.id === id)?.[kind?.label ?? ''];
};

/** The names of records that a test is about. */
const useNames = (field: Field | undefined, value: unknown) => {
  const ids = field && isLink(field) ? listed(value).filter((id) => id !== 'me') : [];
  const [first, second, third] = field?.links ? [field.links] : ANY;
  const all = [useNamesOf(first, ids), useNamesOf(second, ids), useNamesOf(third, ids)];
  return (id: string) => (id === 'me' ? t`Me` : String(all.map((nameOf) => nameOf(id)).find(Boolean) ?? '…'));
};

/** What a test says after the name of its field, such as `: Lund` or `≥ 100`. */
export const useSaid = (field: Field | undefined, test: Test | undefined): string => {
  const nameOf = useNames(field, test?.value);
  const written = useWritten();
  const { isShare, write } = useNumbers(field);
  if (!field || !test) return '';
  const { asks, value } = test;
  if (asks === 'empty') return t`: Empty`;
  if (asks === 'filled') return t`: NotEmpty`;
  if (isWhole(asks)) return `: ${wordsOf(asks, field).toLocaleLowerCase()}`;
  const said =
    asks === 'near'
      ? stretchWords(value as Stretch)
      : listed(value)
          .map((one) => (isDay(field, one) ? written({ ...field, type: one.length > 10 ? 'time' : 'date', shown: undefined }, one) : field.choices ? wordOf(field.choices.find(({ is }) => is === one) ?? { is: one }) : isLink(field) ? nameOf(one) : field.type === 'flag' ? (one === 'true' ? t`Yes` : t`No`) : field.type === 'number' || field.type === 'money' ? `${write(one)}${isShare ? ' %' : ''}` : one))
          .join(', ');
  const sign = asks === 'not' || asks === 'hasnt' ? `: ${t`Not`} ` : asks === 'from' ? ' ≥ ' : asks === 'to' ? ' ≤ ' : asks === 'before' ? ' < ' : ': ';
  return `${sign}${said}`;
};

type ValueProps = { field: Field; test: Test; onChange: (value: unknown) => void };

const UNITS: Unit[] = ['day', 'week', 'month', 'quarter', 'year'];

const StretchValue = ({ test, onChange }: Omit<ValueProps, 'field'>) => {
  const now = (test.value ?? { way: 'past', many: 7, unit: 'day' }) as Stretch;
  const [many, setMany] = useState(String(now.many));
  const units = { day: t`days`, week: t`weeks`, month: t`months`, quarter: t`quarters`, year: t`years` };
  return (
    <div style={{ display: 'flex', gap: 4, padding: 8 }}>
      <Select
        dropdownId="stretch-way"
        value={now.way}
        options={[
          { value: 'past' as const, label: t`Past` },
          { value: 'this' as const, label: t`This` },
          { value: 'next' as const, label: t`Next` },
        ]}
        onChange={(way) => {
          if (way === 'this') setMany('1');
          onChange({ ...now, way, many: way === 'this' ? 1 : now.many });
        }}
      />
      {now.way !== 'this' && (
        <input
          type="number"
          min={1}
          aria-label={t`Amount`}
          value={many}
          onChange={({ target }) => {
            // It can stand empty, or the number that is there could not be written over.
            setMany(target.value);
            if (Number(target.value) >= 1) onChange({ ...now, many: Math.floor(Number(target.value)) });
          }}
          style={{ background: 'none', border: '1px solid var(--t-border-color-medium)', borderRadius: 4, color: 'inherit', font: 'inherit', padding: '0 8px', width: 48 }}
        />
      )}
      <Select dropdownId="stretch-unit" value={now.unit} options={UNITS.map((unit) => ({ value: unit, label: units[unit] }))} onChange={(unit) => onChange({ ...now, unit })} />
    </div>
  );
};

const LinkValue = ({ field, test, onChange, onWords }: ValueProps & { onWords?: (words: string) => void }) => {
  const [words, setWords] = useState('');
  const kinds = useAtomValue(kindsState);
  const { hits, isFresh, whenFound } = useFound(field.links ? [field.links] : ANY.filter((name) => kindOf(kinds, name)), words);
  const picked = listed(test.value);
  const nameOf = useNames(field, picked);
  const toggle = (id: string) => onChange(picked.includes(id) ? picked.filter((one) => one !== id) : [...picked, id]);
  const line = (id: string, name: string, icon?: ReactNode) => (
    <Dropdown.OptionItem key={id} selected={picked.includes(id)} indicator="checkbox" closeOnSelect={false} onSelect={() => toggle(id)} startIcon={icon}>
      {name}
    </Dropdown.OptionItem>
  );
  return (
    <>
      <Dropdown.Search autoFocus value={words} placeholder={t`Search`} aria-label={t`Search`} onValueChange={setWords} onKeyDown={(event) => {
        if (event.key !== 'Enter' || isFresh || words.trim() === '') return;
        event.preventDefault();
        whenFound(([best]) => best && toggle(best.id));
      }} />
      <Dropdown.Separator />
      <Dropdown.Section>
        {onWords && words.trim() !== '' && <Dropdown.ActionItem startIcon={<IconFilter />} onClick={() => onWords(words.trim())}>{t`All with “${words.trim()}” in the name`}</Dropdown.ActionItem>}
        {field.links === 'member' && words === '' && line('me', t`Me`, <IconUserCircle />)}
        {words === '' && picked.filter((id) => id !== 'me').map((id) => line(id, nameOf(id)))}
        {hits.filter(({ id }) => words !== '' || !picked.includes(id)).map(({ id, name }) => line(id, name || t`Untitled`))}
      </Dropdown.Section>
    </>
  );
};

const Value = ({ field, test, onChange, onWords }: ComponentProps<typeof LinkValue>) => {
  const isNumber = field.type === 'number' || field.type === 'money';
  const { read, write } = useNumbers(field);
  const marksAll = useMarksAll('once');
  const [typed, setTyped] = useState(test.value === undefined ? '' : isNumber ? write(test.value) : String(test.value));
  const { closeDropdown } = useCloseDropdown();
  const picked = listed(test.value);
  if (test.asks === 'near') return <StretchValue test={test} onChange={onChange} />;
  if (field.type === 'link' || field.type === 'links' || field.type === 'any') return <LinkValue field={field} test={test} onChange={onChange} onWords={onWords} />;
  if (field.type === 'flag') {
    return (
      <Dropdown.Section>
        {[true, false].map((one) => (
          <Dropdown.OptionItem key={String(one)} selected={test.value === one} onSelect={() => onChange(one)}>
            {one ? t`Yes` : t`No`}
          </Dropdown.OptionItem>
        ))}
      </Dropdown.Section>
    );
  }
  if (field.choices) {
    return (
      <Dropdown.Section>
        {field.choices.map((choice) => (
          <Dropdown.OptionItem
            key={choice.is}
            selected={picked.includes(choice.is)}
            indicator="checkbox"
            closeOnSelect={false}
            onSelect={() => onChange(picked.includes(choice.is) ? picked.filter((one) => one !== choice.is) : [...picked, choice.is])}
          >
            <ChoiceTag choice={choice} />
          </Dropdown.OptionItem>
        ))}
      </Dropdown.Section>
    );
  }
  if (field.type === 'date' || field.type === 'time') {
    return <DatePicker instanceId="list-test-date" plainDateString={typed.slice(0, 10) || null} onPick={(day) => { setTyped(day); onChange(day); }} />;
  }
  const isWrong = isNumber && read(typed) === undefined;
  return (
    <>
      <Dropdown.Search
        autoFocus
        {...marksAll}
        value={typed}
        placeholder={word(field.words)}
        aria-label={word(field.words)}
        onKeyDown={({ key }) => key === 'Enter' && !isWrong && closeDropdown()}
        onValueChange={(text) => {
          setTyped(text);
          // What is no number asks for nothing, and not for what its first digits were.
          if (isNumber) onChange(read(text) ?? undefined);
          else onChange(field.type === 'choices' ? (text === '' ? undefined : [text]) : text);
        }}
      />
      {isWrong && (
        <div role="alert" style={{ color: 'var(--t-color-red)', padding: 8 }}>
          {t`The amount could not be read. Write it in digits, such as 150 000 or 150 000,50.`}
        </div>
      )}
    </>
  );
};

type AtEnd = RefObject<(() => void) | undefined>;
const leave = (atEnd: AtEnd) => {
  const last = atEnd.current;
  atEnd.current = undefined;
  last?.();
};

/** Sets the tests of a list. While a menu is open it goes on setting the same one, and does not add another with each letter. */
export const useTests = ({ view, tryOut }: Pick<List, 'view' | 'tryOut'>) => {
  const [begun, setBegun] = useState<Where[]>();
  const tests = begun ?? testsIn(view.ask.where);
  /** Takes away the one whose value is gone. It stays until somebody leaves it, since they may write another in it, and the menu may hang on it. */
  const atEnd: AtEnd = useRef(undefined);
  return {
    tests,
    atEnd,
    change: (n: number, next: Where | undefined) => {
      setBegun(tests);
      tryOut({ where: both(...(next ? (n < tests.length ? tests.with(n, next) : [...tests, next]) : tests.toSpliced(n, 1))) ?? null });
    },
    end: () => {
      leave(atEnd);
      setBegun(undefined);
    },
  };
};

type TestMenuProps = {
  kind: Kind;
  where?: Where;
  /** The one field it is about, for a menu that begins with what to look for in it. */
  field?: Field;
  /** The fields that show, which come first among those to choose from. */
  first?: string[];
  children?: ReactNode;
  onChange: (where: Where | undefined) => void;
};

/** Sets one test: on which field, what is asked of it, and with what value. It counts as soon as it says something. */
export const TestMenu = ({ kind, where, field: only, first, children, onChange }: TestMenuProps) => {
  const kinds = useAtomValue(kindsState);
  const fieldAt = useFieldAt(kind);
  const [test, setTest] = useState<Test | undefined>(() => (where ? testOf(where) : only && { field: only.name, asks: asksOf(only)[0] }));
  const [within, setWithin] = useState<Field>();
  const [isAsking, setIsAsking] = useState(false);
  const there = kindOf(kinds, within?.links);
  const at = test && fieldAt(test.field);

  const begin = (path: string, field: Field) => {
    setWithin(undefined);
    change({ field: path, asks: asksOf(field)[0] }, field);
  };
  const change = (next: Test, field: Field) => {
    // What was chosen goes along as far as it still says something.
    setTest(next);
    onChange(whereOf(next, field.type));
  };

  if (!test || !at) {
    const from = there ?? kind;
    return (
      <>
        {there && within && (
          <Dropdown.Header>
            <Dropdown.Title>{word(within.words)}</Dropdown.Title>
          </Dropdown.Header>
        )}
        <FieldChoices
          key={from.name}
          kind={from}
          first={there ? undefined : first}
          fields={from.fields.filter(({ type, name }) => type !== 'secret' && name !== 'id' && name !== 'blocks')}
          onPick={(field) => begin(there && within ? `${within.name}.${field.name}` : field.name, field)}
        >
          {children}
        </FieldChoices>
      </>
    );
  }

  const { field, words } = at;
  const link = !test.field.includes('.') && field.links && kindOf(kinds, field.links);
  const label = link && fieldOf(link, link.label);
  const value = (
    <Value
      key={`${test.field} ${test.asks}`}
      field={field}
      test={test}
      onChange={(value) => change({ ...test, value }, field)}
      onWords={label && test.asks === 'is' ? (words) => change({ field: `${test.field}.${label.name}`, asks: 'has', value: words }, label) : undefined}
    />
  );
  // Under the name of a column one types at once. What is asked is said only where it is not plain.
  if (only && test.asks === asksOf(field)[0] && !['date', 'time', 'number', 'money'].includes(field.type)) return value;
  return (
    <>
      <Dropdown.Header>
        <Dropdown.Title>{words}</Dropdown.Title>
      </Dropdown.Header>
      <Dropdown.Section>
        <Dropdown.ActionItem closeOnClick={false} onClick={() => setIsAsking(!isAsking)} endIcon={<IconChevronRight style={{ transform: isAsking ? 'rotate(90deg)' : undefined }} />}>
          {wordsOf(test.asks, field)}
        </Dropdown.ActionItem>
        {isAsking &&
          asksOf(field).map((asks: Asks) => (
            <Dropdown.OptionItem
              key={asks}
              selected={asks === test.asks}
              closeOnSelect={false}
              onSelect={() => {
                setIsAsking(false);
                const isSameSort = (asks === 'near') === (test.asks === 'near') && !isWhole(asks) && !isWhole(test.asks);
                change({ field: test.field, asks, value: asks === 'near' ? { way: 'past', many: 7, unit: 'day' } : isSameSort ? test.value : undefined }, field);
              }}
            >
              {wordsOf(asks, field)}
            </Dropdown.OptionItem>
          ))}
        {isAsking && link && (
          <Dropdown.ActionItem closeOnClick={false} hasSubmenu onClick={() => { setTest(undefined); setWithin(field); setIsAsking(false); }}>
            {t`A field of its own`}
          </Dropdown.ActionItem>
        )}
      </Dropdown.Section>
      {!isWhole(test.asks) && !isAsking && (
        <>
          <Dropdown.Separator />
          {value}
        </>
      )}
    </>
  );
};

const TestLine = ({ kind, where, onOpen, onRemove }: { kind: Kind; where: Where; onOpen: () => void; onRemove: () => void }) => {
  const test = testOf(where);
  const at = useFieldAt(kind)(test?.field ?? '');
  const said = useSaid(at?.field, test);
  const iconOf = useFieldIcon();
  const Icon = at && iconOf(at.field);
  const inside = testsIn(where.any ? { all: where.any } : where.none ? { all: where.none } : where).length;
  return (
    <Dropdown.ActionItem
      closeOnClick={false}
      onClick={onOpen}
      startIcon={Icon && <Icon />}
      hasSubmenu
      actions={<IconTrash size={14} onClick={(event) => { event.stopPropagation(); onRemove(); }} />}
    >
      {at ? `${at.words}${said}` : `${where.any ? t`Any of` : where.none ? t`None of` : t`All of`} ${inside}`}
    </Dropdown.ActionItem>
  );
};

type GroupMenuProps = { kind: Kind; where: Where; onChange: (where: Where | undefined) => void; onBack?: () => void; atEnd: AtEnd };

/** Sets several tests that belong together, of which all, any or none have to fit. One of them may be such a group itself. */
export const GroupMenu = ({ kind, where, onChange, onBack, atEnd }: GroupMenuProps) => {
  const [open, setOpen] = useState<number>();
  // A group without a rule asks nothing, and what somebody has chosen for it is known only here.
  const [way, setWay] = useState<'all' | 'any' | 'none'>(where.any ? 'any' : where.none ? 'none' : 'all');
  const tests = useMemo(() => where.any ?? where.none ?? testsIn(where), [where]);
  const put = (all: Where[], as = way) => onChange(all.length > 0 ? { [as]: all } : undefined);
  const inside = open === undefined ? undefined : tests[open];
  const back = () => {
    leave(atEnd);
    setOpen(undefined);
  };
  const change = (n: number) => (next: Where | undefined) => {
    const isThere = n < tests.length;
    atEnd.current = next || !isThere ? undefined : () => put(tests.toSpliced(n, 1));
    if (next) put(isThere ? tests.with(n, next) : [...tests, next]);
  };

  if (open !== undefined) {
    return inside && !testOf(inside) ? (
      <GroupMenu
        kind={kind}
        where={inside}
        onChange={(next) => {
          if (next) return change(open)(next);
          put(tests.toSpliced(open, 1));
          setOpen(undefined);
        }}
        onBack={back}
        atEnd={atEnd}
      />
    ) : (
      <>
        <Dropdown.ActionItem closeOnClick={false} onClick={back}>{t`Back`}</Dropdown.ActionItem>
        <TestMenu kind={kind} where={inside} onChange={change(open)} />
      </>
    );
  }
  return (
    <>
      {onBack && <Dropdown.ActionItem closeOnClick={false} onClick={onBack}>{t`Back`}</Dropdown.ActionItem>}
      <Dropdown.Section>
        {(['all', 'any', 'none'] as const).map((one) => (
          <Dropdown.OptionItem key={one} selected={one === way} closeOnSelect={false} onSelect={() => { setWay(one); if (tests.length > 0) put(tests, one); }}>
            {one === 'all' ? t`All of` : one === 'any' ? t`Any of` : t`None of`}
          </Dropdown.OptionItem>
        ))}
      </Dropdown.Section>
      <Dropdown.Separator />
      <Dropdown.Section>
        {tests.map((one, n) => (
          <TestLine key={`${n} ${JSON.stringify(one)}`} kind={kind} where={one} onOpen={() => setOpen(n)} onRemove={() => put(tests.toSpliced(n, 1))} />
        ))}
        <Dropdown.ActionItem closeOnClick={false} startIcon={<IconPlus />} onClick={() => setOpen(tests.length)}>{t`Add rule`}</Dropdown.ActionItem>
        {!onBack && (
          <Dropdown.ActionItem
            closeOnClick={false}
            startIcon={<IconPlus />}
            onClick={() => {
              put([...tests, { [way === 'any' ? 'all' : 'any']: [] }]);
              setOpen(tests.length);
            }}
          >{t`Add rule group`}</Dropdown.ActionItem>
        )}
      </Dropdown.Section>
    </>
  );
};
