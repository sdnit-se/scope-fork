import { t } from '@lingui/core/macro';
import { useLingui } from '@lingui/react/macro';
import { useAtomValue } from 'jotai';
import { type Field } from 'scope';
import { SettingsPath } from 'twenty-shared/types';
import { LightIconButton } from 'twenty-ui/components/input';
import { Dropdown } from 'twenty-ui/components/navigation';
import { IconArrowLeft, IconArrowRight, IconDotsVertical, IconEyeOff, IconPlus, IconSettings } from 'twenty-ui/icon';

import { fieldOf, kindOf, kindsState } from '@/records/kinds';
import { lookOf } from '@/records/values';
import { DropdownContent } from '@/ui/layout/dropdown/components/DropdownContent';
import { DropdownRoot } from '@/ui/layout/dropdown/components/DropdownRoot';
import { Edge } from '@/lists/Edge';
import { Figure } from '@/lists/Foot';
import { everyGroup, type Part, PartName } from '@/lists/groups';
import { GroupTotals } from '@/lists/Options';
import { useList } from '@/lists/useList';
import { type Groups } from '@/lists/view';
import { useMenuOpen } from '@/lists/Views';
import { many } from '@/start/kinds';
import { useNavigateSettings } from '~/hooks/useNavigateSettings';

/** What a column is carried as when it is dragged by its name to another place. */
export const LANE = 'application/x-lane';
export const LANE_WIDTH = 200;

type LaneHeadProps = { part: Part; by: Field; groups: Groups; onNew?: () => void; onHold: (width?: number) => void };

/** What stands above a column of a board: which group it is, a figure of it, and what one can do with the column. */
export const LaneHead = ({ part, by, groups, onNew, onHold }: LaneHeadProps) => {
  const { i18n } = useLingui();
  const { place, kind, set } = useList();
  const navigate = useNavigateSettings();
  const mayShape = kindOf(useAtomValue(kindsState), 'field')?.may.includes('change');
  const id = `${place}-lane-${part.key}`;
  const openMenu = useMenuOpen(id);
  const keys = groups.shown ?? everyGroup(by);
  const at = keys.indexOf(part.key);
  const rest = keys.toSpliced(at, 1);
  const put = (shown: Groups['shown']) => set({ groups: { ...groups, shown } });
  const { total } = groups;
  const field = total?.field ? fieldOf(kind, total.field) : undefined;
  const name = <PartName field={by} groups={groups} part={part} locale={i18n.locale} />;

  return (
    <header
      draggable={at >= 0}
      onDragStart={(event) => {
        event.dataTransfer.effectAllowed = 'move';
        event.dataTransfer.setData(LANE, JSON.stringify(part.key));
      }}
    >
      {at < 0 ? (
        name
      ) : (
        <DropdownRoot dropdownId={id} type="menu">
          <Dropdown.Trigger nativeButton={false} render={<div style={{ cursor: 'pointer', minWidth: 0, overflow: 'hidden' }} />}>
            {name}
          </Dropdown.Trigger>
          <DropdownContent aria-label={t`Column options`} align="start" sideOffset={10}>
            <Dropdown.Section>
              {mayShape && (
                <Dropdown.ActionItem startIcon={<IconSettings />} onClick={() => navigate(SettingsPath.ObjectFieldEdit, { objectNamePlural: many(kind.name), fieldName: by.name })}>{t`Edit`}</Dropdown.ActionItem>
              )}
              {at < keys.length - 1 && (
                <Dropdown.ActionItem closeOnClick={false} startIcon={<IconArrowRight />} onClick={() => put(rest.toSpliced(at + 1, 0, part.key))}>{t`Move right`}</Dropdown.ActionItem>
              )}
              {at > 0 && (
                <Dropdown.ActionItem closeOnClick={false} startIcon={<IconArrowLeft />} onClick={() => put(rest.toSpliced(at - 1, 0, part.key))}>{t`Move left`}</Dropdown.ActionItem>
              )}
              <Dropdown.ActionItem startIcon={<IconEyeOff />} onClick={() => put(rest)}>{t`Hide`}</Dropdown.ActionItem>
            </Dropdown.Section>
          </DropdownContent>
        </DropdownRoot>
      )}
      <DropdownRoot dropdownId={`${id}-total`} type="picker">
        <Dropdown.Trigger render={<button type="button" style={{ background: 'none', border: 0, color: 'inherit', cursor: 'pointer', font: 'inherit', overflow: 'hidden', padding: 0, textOverflow: 'ellipsis' }} />}>
          {part.group?.count ? (
            <Figure field={field && { ...field, shown: { as: 'short', ...lookOf(field) } }} column={{ field: total?.field ?? '', total: total?.total ?? 'count' }} group={part.group} />
          ) : total?.total === 'sum' ? (
            '0'
          ) : (
            '-'
          )}
        </Dropdown.Trigger>
        <DropdownContent align="start" sideOffset={8}>
          <GroupTotals />
        </DropdownContent>
      </DropdownRoot>
      <span>
        {at >= 0 && (
          <LightIconButton emphasis="subtle" aria-label={t`More options`} onClick={() => openMenu(true)}>
            <IconDotsVertical />
          </LightIconButton>
        )}
        {onNew && (
          <LightIconButton emphasis="subtle" aria-label={t`Add new`} onClick={onNew}>
            <IconPlus />
          </LightIconButton>
        )}
      </span>
      <Edge width={groups.width ?? LANE_WIDTH} least={150} most={400} onHold={onHold} onDone={(width) => set({ groups: { ...groups, width } })} />
    </header>
  );
};
