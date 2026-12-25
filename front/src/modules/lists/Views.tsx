import { styled } from '@linaria/react';
import { t } from '@lingui/core/macro';
import { useState } from 'react';
import { Dropdown } from 'twenty-ui/components/navigation';
import { IconCalendar, IconChevronDown, IconGripVertical, IconLayoutKanban, IconLayoutList, IconList, IconPencil, IconPlus, IconTable, IconTrash, useIcons } from 'twenty-ui/icon';
import { Button } from 'twenty-ui/primitives/input';
import { OverflowingTextWithTooltip } from 'twenty-ui/primitives/typography';
import { themeCssVariables } from 'twenty-ui/theme';

import { useNumberFormat } from '@/localization/hooks/useNumberFormat';
import { IconPicker } from '@/ui/input/components/IconPicker';
import { DropdownContent } from '@/ui/layout/dropdown/components/DropdownContent';
import { DropdownRoot } from '@/ui/layout/dropdown/components/DropdownRoot';
import { useCloseDropdown } from '@/ui/layout/dropdown/hooks/useCloseDropdown';
import { useAtomComponentStateValue } from '@/ui/utilities/state/jotai/hooks/useAtomComponentStateValue';
import { isDropdownOpenComponentState } from '@/ui/layout/dropdown/states/isDropdownOpenComponentState';
import { useSetAtomComponentState } from '@/ui/utilities/state/jotai/hooks/useSetAtomComponentState';
import { useList } from '@/lists/useList';
import { moved } from '@/records/arrange/changes';
import { useViewActions } from '@/lists/useViewActions';
import { type Groups, isKept, type Looks, mayGroup, type View } from '@/lists/view';
import { word } from '~/areas/word';

export const LOOKS = { table: IconTable, board: IconLayoutKanban, calendar: IconCalendar, list: IconLayoutList };
export const looksWords = (looks: Looks) => ({ table: t`Table`, board: t`Kanban`, calendar: t`Calendar`, list: t`List` })[looks];

/** The name of a view. The one of all records has none of its own, so it is called what they are. */
export const viewName = ({ name }: View, words: string) => {
  const objectLabelPlural = word(words).toLocaleLowerCase();
  return name ? word(name) : t`All ${objectLabelPlural}`;
};

/** Opens a menu of the list from somewhere else than its own button. */
export const useMenuOpen = (id: string) => useSetAtomComponentState(isDropdownOpenComponentState, id);

const Name = styled.button`
  align-items: center;
  background: none;
  border: none;
  border-radius: ${themeCssVariables.border.radius.sm};
  color: ${themeCssVariables.font.color.secondary};
  cursor: pointer;
  display: flex;
  font: inherit;
  gap: ${themeCssVariables.spacing[1]};
  height: 24px;
  max-width: 320px;
  min-width: 0;
  padding: 0 ${themeCssVariables.spacing[1]};
  white-space: nowrap;

  &:hover {
    background: ${themeCssVariables.background.transparent.light};
  }

  & > small {
    align-items: center;
    color: ${themeCssVariables.grayScale.gray8};
    display: flex;
    flex-shrink: 0;
    font-size: inherit;
    gap: ${themeCssVariables.spacing[1]};
  }
`;

const Row = styled.div`
  align-items: center;
  display: flex;
  gap: ${themeCssVariables.spacing[1]};
  padding: ${themeCssVariables.spacing[1]};

  & > :has(input) {
    flex: 1;
    min-width: 0;
    padding: 0;
  }
`;

/** A few words in a menu, before somebody does what cannot be seen from it. */
export const Says = styled.div`
  color: ${themeCssVariables.font.color.tertiary};
  max-width: 240px;
  padding: ${themeCssVariables.spacing[2]};
`;

const NameAndIcon = ({ name, icon, onName, onIcon, onEnter }: { name: string; icon: string | null; onName: (name: string) => void; onIcon: (icon: string) => void; onEnter: () => void }) => (
  <Row>
    <IconPicker selectedIconKey={icon ?? 'IconList'} onChange={({ iconKey }) => onIcon(iconKey)} />
    <Dropdown.Search autoFocus value={name} placeholder={t`View name`} aria-label={t`View name`} onValueChange={onName} onKeyDown={({ key }) => key === 'Enter' && onEnter()} />
  </Row>
);

/** Removing a view takes nothing out of the lists, but it may take something away from others, so it says what first. */
const Remove = ({ view, onDone }: { view: View; onDone: () => void }) => {
  const list = useList();
  const { uses, remove } = useViewActions(list);
  const [used, setUsed] = useState<string[]>();
  const press = async () => {
    const all = used ?? (await uses(view.id));
    if (used === undefined && all.length > 0) return setUsed(all);
    await remove(view.id);
    onDone();
  };
  return (
    <>
      {used && (
        <Says>
          {t`It is used by:`} {used.join(', ')}
        </Says>
      )}
      <Dropdown.ActionItem closeOnClick={false} color="danger" startIcon={<IconTrash />} onClick={() => void press()}>
        {used ? t`Delete it anyway` : t`Delete view`}
      </Dropdown.ActionItem>
    </>
  );
};

const Edited = ({ view, onDone }: { view: View; onDone: () => void }) => {
  const list = useList();
  const { rename, share } = useViewActions(list);
  const [name, setName] = useState(viewName(view, list.kind.words));
  const finish = () => {
    if (name.trim() !== '') rename(view.id, { name: name.trim() });
    onDone();
  };
  return (
    <>
      <NameAndIcon name={name} icon={view.icon} onName={setName} onIcon={(icon) => rename(view.id, { icon })} onEnter={finish} />
      <Dropdown.Separator />
      <Dropdown.Section>
        <Dropdown.OptionItem selected={!view.owner} closeOnSelect={false} onSelect={() => void share(view.id, true)}>{t`Everybody`}</Dropdown.OptionItem>
        <Dropdown.OptionItem selected={Boolean(view.owner)} closeOnSelect={false} onSelect={() => void share(view.id, false)}>{t`Only me`}</Dropdown.OptionItem>
        {list.views.length > 1 && <Remove view={view} onDone={onDone} />}
      </Dropdown.Section>
      <Row>
        <Button size="sm" color="accent" onClick={finish}>{t`Save`}</Button>
      </Row>
    </>
  );
};

const New = ({ onDone }: { onDone: () => void }) => {
  const list = useList();
  const { kind, view } = list;
  const actions = useViewActions(list);
  const [name, setName] = useState('');
  const [icon, setIcon] = useState<string | null>(null);
  const [looks, setLooks] = useState<Looks>(view.looks);
  const [by, setBy] = useState<string | undefined>(view.groups?.by);
  const [isShared, setIsShared] = useState(false);
  const fields = kind.fields.filter((field) => (looks === 'calendar' ? field.type === 'date' || field.type === 'time' : mayGroup(field) && (!field.common || field.name === view.groups?.by)));
  const needsField = looks === 'board' || looks === 'calendar';
  const chosen = fields.some((field) => field.name === by) ? by : fields[0]?.name;
  const isAsNow = looks === view.looks && (!needsField || chosen === view.groups?.by);
  const groups: Groups | null = isAsNow ? view.groups : !needsField || !chosen ? null : { by: chosen, ...(looks === 'calendar' && { per: 'month' as const }) };
  const isReady = name.trim() !== '' && (!needsField || groups !== null);
  const finish = () => {
    void actions.make({ name: name.trim(), icon, isShared, looks, groups });
    onDone();
  };

  return (
    <>
      <NameAndIcon name={name} icon={icon} onName={setName} onIcon={setIcon} onEnter={() => isReady && finish()} />
      <Dropdown.Separator />
      <Dropdown.Section label={t`View type`}>
        {(Object.keys(LOOKS) as Looks[]).map((one) => {
          const Icon = LOOKS[one];
          return (
            <Dropdown.OptionItem key={one} selected={one === looks} closeOnSelect={false} startIcon={<Icon />} onSelect={() => setLooks(one)}>
              {looksWords(one)}
            </Dropdown.OptionItem>
          );
        })}
      </Dropdown.Section>
      {needsField && (
        <Dropdown.Section label={looks === 'calendar' ? t`Date field` : t`Group by`}>
          {fields.map((field) => (
            <Dropdown.OptionItem key={field.name} selected={field.name === chosen} closeOnSelect={false} onSelect={() => setBy(field.name)}>
              {word(field.words)}
            </Dropdown.OptionItem>
          ))}
        </Dropdown.Section>
      )}
      <Dropdown.Section label={t`Visibility`}>
        <Dropdown.OptionItem selected={isShared} closeOnSelect={false} onSelect={() => setIsShared(true)}>{t`Everybody`}</Dropdown.OptionItem>
        <Dropdown.OptionItem selected={!isShared} closeOnSelect={false} onSelect={() => setIsShared(false)}>{t`Only me`}</Dropdown.OptionItem>
      </Dropdown.Section>
      <Row>
        <Button size="sm" color="accent" disabled={!isReady} onClick={finish}>{t`Create`}</Button>
      </Row>
    </>
  );
};

/** The view that shows, with the way to the others, to a new one, and to changing them. */
export const Views = ({ count, isNew, onNew }: { count?: number; isNew: boolean; onNew: (isNew: boolean) => void }) => {
  const list = useList();
  const { place, kind, view, views } = list;
  const { show, arrange } = useViewActions(list);
  const [edited, setEdited] = useState<string>();
  const [dragged, setDragged] = useState<string>();
  const { getIcon } = useIcons();
  const { formatNumber } = useNumberFormat();
  const { closeDropdown } = useCloseDropdown();
  const id = `${place}-views`;
  const isOpen = useAtomComponentStateValue(isDropdownOpenComponentState, id);
  const Icon = view.icon ? getIcon(view.icon) : LOOKS[view.looks];
  const done = () => {
    setEdited(undefined);
    onNew(false);
    closeDropdown(id);
  };
  const editing = views.find((one) => one.id === edited);
  const line = (one: View) => {
    const Icon = one.icon ? getIcon(one.icon) : LOOKS[one.looks];
    return (
      <div
        key={one.id}
        draggable={isKept(one)}
        onDragStart={() => setDragged(one.id)}
        onDragOver={(event) => dragged && event.preventDefault()}
        onDrop={() => {
          const ids = views.map((each) => each.id);
          if (dragged && dragged !== one.id) void arrange(moved(ids, ids.indexOf(dragged), ids.indexOf(one.id)));
          setDragged(undefined);
        }}
      >
        <Dropdown.OptionItem
          selected={one.id === view.id}
          startIcon={<Icon />}
          onSelect={() => show(one.id)}
          actions={
            isKept(one) ? (
              <>
                <IconPencil size={14} aria-label={t`Edit view`} onClick={(event) => { event.stopPropagation(); setEdited(one.id); }} />
                <IconGripVertical size={14} />
              </>
            ) : undefined
          }
          actionsVisibility="hover"
        >
          {viewName(one, kind.words)}
        </Dropdown.OptionItem>
      </div>
    );
  };
  const [shared, own] = [views.filter(({ owner }) => !owner), views.filter(({ owner }) => owner)];

  return (
    <DropdownRoot dropdownId={id} type="picker" onOpenChange={(open) => { if (!open) { setEdited(undefined); onNew(false); } }}>
      <Dropdown.Trigger
        render={
          <Name type="button" aria-expanded={isOpen}>
            <Icon size={16} style={{ flexShrink: 0 }} />
            <OverflowingTextWithTooltip text={viewName(view, kind.words)} />
            <small>
              {count !== undefined && `· ${formatNumber(count)}`}
              <IconChevronDown size={14} />
            </small>
          </Name>
        }
      />
      <DropdownContent align="start" sideOffset={8}>
        {isNew ? (
          <New onDone={done} />
        ) : editing ? (
          <Edited key={editing.id} view={editing} onDone={done} />
        ) : (
          <>
            <Dropdown.Section label={own.length > 0 ? t`Everybody’s views` : undefined}>{shared.map(line)}</Dropdown.Section>
            {own.length > 0 && <Dropdown.Section label={t`My views`}>{own.map(line)}</Dropdown.Section>}
            <Dropdown.Separator />
            <Dropdown.ActionItem closeOnClick={false} startIcon={<IconPlus />} onClick={() => onNew(true)}>{t`Add view`}</Dropdown.ActionItem>
          </>
        )}
      </DropdownContent>
    </DropdownRoot>
  );
};
