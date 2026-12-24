import { t } from '@lingui/core/macro';
import { useState } from 'react';
import { Dropdown } from 'twenty-ui/components/navigation';
import { IconCopy, IconDeviceFloppy, IconEye, IconEyeOff, IconGripVertical, IconLayout, IconLayoutList, IconListDetails, IconRefresh, IconTrash } from 'twenty-ui/icon';
import { LightButton } from 'twenty-ui/components/input';

import { DropdownContent } from '@/ui/layout/dropdown/components/DropdownContent';
import { DropdownRoot } from '@/ui/layout/dropdown/components/DropdownRoot';
import { fieldOf } from '@/records/kinds';
import { FieldChoices, useFieldIcon } from '@/lists/Fields';
import { everyGroup } from '@/lists/groups';
import { totalWords } from '@/lists/totals';
import { useList } from '@/lists/useList';
import { columnsOf, type Groups, type Looks, mayGroup, shownFields } from '@/lists/view';
import { LOOKS, looksWords, Says, viewName } from '@/lists/Views';
import { wordOf } from '@/records/Shown';
import { useCopyToClipboard } from '~/hooks/useCopyToClipboard';
import { word } from '~/areas/word';

type Page = 'looks' | 'fields' | 'more' | 'groups' | 'by' | 'total' | 'all';
type Go = (page: Page | undefined) => void;

const Back = ({ to, words, go }: { to?: Page; words: string; go: Go }) => (
  <Dropdown.Header>
    <Dropdown.ActionItem closeOnClick={false} onClick={() => go(to)}>{`‹ ${words}`}</Dropdown.ActionItem>
  </Dropdown.Header>
);

/** The columns that show, in their order, and the ones that do not. */
const FieldsPage = ({ go }: { go: Go }) => {
  const { kind, view, set } = useList();
  const iconOf = useFieldIcon();
  const [dragged, setDragged] = useState<string>();
  const columns = columnsOf(kind, view);
  const hidden = shownFields(kind).filter(({ name }) => !view.columns.some(({ field }) => field === name));
  const put = (names: string[]) => set({ columns: names.map((field) => view.columns.find((one) => one.field === field) ?? { field }) });

  return (
    <>
      <Back words={t`Fields`} go={go} />
      <Dropdown.Section>
        {columns.map(({ field }, n) => {
          const Icon = iconOf(field);
          return (
            <div
              key={field.name}
              draggable={n > 0}
              onDragStart={() => setDragged(field.name)}
              onDragOver={(event) => dragged && n > 0 && event.preventDefault()}
              onDrop={() => {
                const names = columns.map((one) => one.field.name).filter((name) => name !== dragged);
                if (dragged && dragged !== field.name) put(names.toSpliced(names.indexOf(field.name), 0, dragged));
                setDragged(undefined);
              }}
            >
              <Dropdown.ActionItem
                closeOnClick={false}
                startIcon={<Icon />}
                actions={
                  n > 0 ? (
                    <>
                      <IconEyeOff size={14} aria-label={t`Hide`} onClick={() => put(columns.map((one) => one.field.name).filter((name) => name !== field.name))} />
                      <IconGripVertical size={14} />
                    </>
                  ) : undefined
                }
              >
                {word(field.words)}
              </Dropdown.ActionItem>
            </div>
          );
        })}
      </Dropdown.Section>
      {hidden.length > 0 && (
        <>
          <Dropdown.Separator />
          <Dropdown.ActionItem closeOnClick={false} hasSubmenu startIcon={<IconEye />} onClick={() => go('more')}>{t`Hidden Fields`}</Dropdown.ActionItem>
        </>
      )}
    </>
  );
};

/** What stands beside the name of each group. */
export const GroupTotals = () => {
  const { kind, view, set } = useList();
  const { groups } = view;
  const now = groups?.total;
  const put = (total: Groups['total']) => groups && set({ groups: { ...groups, total } });
  return (
    <Dropdown.Section>
      <Dropdown.OptionItem selected={!now} onSelect={() => put(undefined)}>{t`Count all`}</Dropdown.OptionItem>
      {shownFields(kind)
        .filter(({ type }) => type === 'number' || type === 'money')
        .flatMap((field) =>
          ['sum', 'average', 'least', 'most'].map((total) => (
            <Dropdown.OptionItem key={`${field.name} ${total}`} selected={now?.field === field.name && now.total === total} onSelect={() => put({ field: field.name, total })}>
              {`${totalWords(total, field)}: ${word(field.words)}`}
            </Dropdown.OptionItem>
          )),
        )}
    </Dropdown.Section>
  );
};

/** Which groups there are, and which of them show. */
const GroupsPage = ({ go }: { go: Go }) => {
  const { kind, view, set } = useList();
  const groups = view.groups;
  const by = groups ? fieldOf(kind, groups.by) : undefined;
  const [dragged, setDragged] = useState<string | null>();
  const change = (more: Partial<Groups>) => groups && set({ groups: { ...groups, ...more } });
  const every = by ? everyGroup(by) : [];
  const shown = groups?.shown ?? every;
  const nameOf = (key: string | null) => (key === null ? t`No Value` : by?.type === 'flag' ? (key === 'true' ? t`True` : t`False`) : wordOf(by?.choices?.find(({ is }) => is === key) ?? { is: key }));
  const total = groups?.total && fieldOf(kind, groups.total.field ?? '');

  return (
    <>
      <Back words={t`Group`} go={go} />
      <Dropdown.Section>
        <Dropdown.ActionItem closeOnClick={false} hasSubmenu startIcon={<IconLayoutList />} description={by && word(by.words)} onClick={() => go('by')}>{t`Group by`}</Dropdown.ActionItem>
        {by && (by.type === 'date' || by.type === 'time') &&
          (['day', 'week', 'month', 'quarter', 'year'] as const).map((per) => (
            <Dropdown.OptionItem key={per} selected={(groups?.per ?? 'day') === per} closeOnSelect={false} onSelect={() => change({ per })}>
              {{ day: t`Day`, week: t`Week`, month: t`Month`, quarter: t`Quarter`, year: t`Year` }[per]}
            </Dropdown.OptionItem>
          ))}
        {by && view.looks === 'board' && (
          <Dropdown.ActionItem closeOnClick={false} hasSubmenu description={groups?.total ? `${totalWords(groups.total.total, total ?? { type: 'number' })}${total ? ` ${word(total.words)}` : ''}` : t`Count all`} onClick={() => go('total')}>{t`Calculate`}</Dropdown.ActionItem>
        )}
        {by && (
          <Dropdown.OptionItem selected={groups?.hide_empty ?? false} indicator="checkbox" closeOnSelect={false} onSelect={() => change({ hide_empty: !groups?.hide_empty })}>{t`Hide empty groups`}</Dropdown.OptionItem>
        )}
        {groups && view.looks !== 'board' && <Dropdown.ActionItem closeOnClick={false} startIcon={<IconTrash />} onClick={() => { set({ groups: null }); go(undefined); }}>{t`Remove grouping`}</Dropdown.ActionItem>}
      </Dropdown.Section>
      {every.length > 0 && (
        <Dropdown.Section label={t`Visible groups`}>
          {shown.map((key) => (
            <div
              key={String(key)}
              draggable
              onDragStart={() => setDragged(key)}
              onDragOver={(event) => dragged !== undefined && event.preventDefault()}
              onDrop={() => {
                const rest = shown.filter((one) => one !== dragged);
                if (dragged !== undefined && dragged !== key) change({ shown: rest.toSpliced(rest.indexOf(key), 0, dragged) });
                setDragged(undefined);
              }}
            >
              <Dropdown.ActionItem closeOnClick={false} actions={<><IconEyeOff size={14} aria-label={t`Hide`} onClick={() => change({ shown: shown.filter((one) => one !== key) })} /><IconGripVertical size={14} /></>}>
                {nameOf(key)}
              </Dropdown.ActionItem>
            </div>
          ))}
        </Dropdown.Section>
      )}
      {every.some((key) => !shown.includes(key)) && (
        <Dropdown.Section label={t`Hidden`}>
          {every.filter((key) => !shown.includes(key)).map((key) => (
            <Dropdown.ActionItem key={String(key)} closeOnClick={false} startIcon={<IconEye />} onClick={() => change({ shown: [...shown, key] })}>
              {nameOf(key)}
            </Dropdown.ActionItem>
          ))}
        </Dropdown.Section>
      )}
    </>
  );
};

/** What a list looks like, which columns and groups it has, and the trash. */
export const Options = () => {
  const { place, kind, view, kept, set, tryOut, trashed, isOther, mayKeep, keep, reset } = useList();
  const [page, go] = useState<Page>();
  const { copyToClipboard } = useCopyToClipboard();
  const LooksIcon = LOOKS[view.looks];
  const by = view.groups ? fieldOf(kind, view.groups.by) : undefined;
  const dates = kind.fields.filter(({ type }) => type === 'date' || type === 'time');
  const groupable = kind.fields.filter((field) => mayGroup(field));

  const look = (looks: Looks) => {
    const usual = looks === 'calendar' ? dates.find(({ common }) => !common) ?? dates[0] : groupable.find(({ type }) => type === 'choice') ?? groupable[0];
    const keeps = by && (looks === 'calendar' ? dates.includes(by) : looks !== 'board' || groupable.includes(by));
    if ((looks === 'calendar' || looks === 'board') && !usual) return;
    set({ looks, ...(!keeps && { groups: looks === 'table' || looks === 'list' ? null : { by: usual.name, ...(looks === 'calendar' && { per: 'month' }) } }) });
  };

  const pages = {
    looks: (
      <>
        <Back words={t`Layout`} go={go} />
        <Dropdown.Section>
          {(Object.keys(LOOKS) as Looks[]).map((one) => {
            const Icon = LOOKS[one];
            return (
              <Dropdown.OptionItem key={one} selected={one === view.looks} closeOnSelect={false} startIcon={<Icon />} onSelect={() => look(one)}>
                {looksWords(one)}
              </Dropdown.OptionItem>
            );
          })}
        </Dropdown.Section>
        {view.looks === 'calendar' && view.groups && (
          <>
            <Dropdown.Section label={t`Date field`}>
              {dates.map((field) => (
                <Dropdown.OptionItem key={field.name} selected={field.name === view.groups?.by} closeOnSelect={false} onSelect={() => set({ groups: { per: 'month', ...view.groups, by: field.name } })}>
                  {word(field.words)}
                </Dropdown.OptionItem>
              ))}
            </Dropdown.Section>
            <Dropdown.Section label={t`Calendar view`}>
              {(['day', 'week', 'month'] as const).map((per) => (
                <Dropdown.OptionItem key={per} selected={(view.groups?.per ?? 'month') === per} closeOnSelect={false} onSelect={() => view.groups && set({ groups: { ...view.groups, per } })}>
                  {{ day: t`Day`, week: t`Week`, month: t`Month` }[per]}
                </Dropdown.OptionItem>
              ))}
            </Dropdown.Section>
          </>
        )}
        {(view.looks === 'calendar' || view.looks === 'board') && view.groups && (
          <Dropdown.Section>
            <Dropdown.OptionItem selected={view.groups.compact ?? false} indicator="checkbox" closeOnSelect={false} onSelect={() => view.groups && set({ groups: { ...view.groups, compact: !view.groups.compact } })}>{t`Compact view`}</Dropdown.OptionItem>
          </Dropdown.Section>
        )}
      </>
    ),
    fields: <FieldsPage go={go} />,
    more: (
      <>
        <Back to="fields" words={t`Hidden Fields`} go={go} />
        <FieldChoices
          kind={kind}
          fields={shownFields(kind).filter(({ name }) => !view.columns.some(({ field }) => field === name))}
          onPick={({ name }) => set({ columns: [...view.columns, { field: name }] })}
        />
      </>
    ),
    groups: <GroupsPage go={go} />,
    by: (
      <>
        <Back to="groups" words={t`Group by`} go={go} />
        <FieldChoices kind={kind} fields={groupable} picked={by?.name} onPick={({ name, type }) => { set({ groups: { ...view.groups, shown: undefined, per: type === 'date' || type === 'time' ? 'month' : undefined, by: name } }); go('groups'); }} />
      </>
    ),
    total: (
      <>
        <Back to="groups" words={t`Calculate`} go={go} />
        <GroupTotals />
      </>
    ),
    all: (
      <>
        <Back words={t`Change for everybody`} go={go} />
        <Says>{t`Everybody who opens ${viewName(kept, kind.words)} will see it as you have it now.`}</Says>
        <Dropdown.ActionItem startIcon={<IconDeviceFloppy />} onClick={() => void keep()}>{t`Change for everybody`}</Dropdown.ActionItem>
      </>
    ),
  };

  return (
    <DropdownRoot dropdownId={`${place}-options`} type="picker" onOpenChange={(open) => !open && go(undefined)}>
      <Dropdown.Trigger render={<LightButton>{t`Options`}</LightButton>} />
      <DropdownContent align="end" sideOffset={8}>
        {page ? (
          pages[page]
        ) : (
          <Dropdown.Section>
            <Dropdown.ActionItem closeOnClick={false} hasSubmenu startIcon={<LooksIcon />} description={looksWords(view.looks)} onClick={() => go('looks')}>{t`Layout`}</Dropdown.ActionItem>
            <Dropdown.ActionItem closeOnClick={false} hasSubmenu startIcon={<IconListDetails />} description={t`${columnsOf(kind, view).length} selected`} onClick={() => go('fields')}>{t`Fields`}</Dropdown.ActionItem>
            {view.looks !== 'calendar' && view.looks !== 'list' && (
              <Dropdown.ActionItem closeOnClick={false} hasSubmenu startIcon={<IconLayoutList />} description={by && word(by.words)} onClick={() => go('groups')}>{t`Group`}</Dropdown.ActionItem>
            )}
            <Dropdown.ActionItem startIcon={<IconCopy />} onClick={() => copyToClipboard(window.location.href, t`Link copied to clipboard`)}>{t`Copy link to view`}</Dropdown.ActionItem>
            {isOther && <Dropdown.ActionItem startIcon={<IconRefresh />} onClick={reset}>{t`Reset`}</Dropdown.ActionItem>}
            {isOther && mayKeep && !kept.owner && (
              <Dropdown.ActionItem closeOnClick={false} hasSubmenu startIcon={<IconDeviceFloppy />} onClick={() => go('all')}>{t`Change for everybody`}</Dropdown.ActionItem>
            )}
            <Dropdown.ActionItem startIcon={trashed ? <IconLayout /> : <IconTrash />} onClick={() => tryOut({ trashed: !trashed })}>
              {trashed ? t`Hide deleted` : t`Deleted records`}
            </Dropdown.ActionItem>
          </Dropdown.Section>
        )}
      </DropdownContent>
    </DropdownRoot>
  );
};
