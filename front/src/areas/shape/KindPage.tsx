import { styled } from '@linaria/react';
import { useLingui } from '@lingui/react/macro';
import { type ReactNode, useState } from 'react';
import { useParams } from 'react-router-dom';
import { scope, sentence, type Step } from 'scope';
import { AppPath, SettingsPath } from 'twenty-shared/types';
import { getAppPath, getSettingsPath } from 'twenty-shared/utils';
import { useToast } from 'twenty-ui/components/feedback';
import { SearchInput } from 'twenty-ui/components/input';
import { Section } from 'twenty-ui/components/layout';
import {
  IconArchive,
  IconArrowUpRight,
  IconChevronRight,
  IconListDetails,
  IconPlus,
  IconSettings,
  IconTag,
  IconTrash,
  useIcons,
} from 'twenty-ui/icon';
import { Button } from 'twenty-ui/primitives/input';
import { Card } from 'twenty-ui/primitives/surfaces';
import { themeCssVariables, useTheme } from 'twenty-ui/theme';
import { normalizeSearchText } from 'twenty-ui/utilities';

import { many } from '@/records/kinds';
import { SettingsPageLayout } from '@/settings/components/layout/SettingsPageLayout';
import { SettingsTabBar } from '@/settings/components/layout/SettingsTabBar';
import { SaveAndCancelButtons } from '@/settings/components/SaveAndCancelButtons/SaveAndCancelButtons';
import { SettingsNameCellSecondaryLabel } from '@/settings/components/SettingsNameCellSecondaryLabel';
import { SettingsOptionCardContentSelect } from '@/settings/components/SettingsOptions/SettingsOptionCardContentSelect';
import { SettingsPageContainer } from '@/settings/components/SettingsPageContainer';
import { NavigationButton } from '@/ui/input/components/NavigationButton';
import { Select } from '@/ui/input/components/Select';
import { ConfirmationDialog } from '@/ui/layout/dialog/components/ConfirmationDialog';
import { useDialog } from '@/ui/layout/dialog/hooks/useDialog';
import { activeTabIdComponentState } from '@/ui/layout/tab-list/states/activeTabIdComponentState';
import { Table } from '@/ui/layout/table/components/Table';
import { TableCell } from '@/ui/layout/table/components/TableCell';
import { TableHeader } from '@/ui/layout/table/components/TableHeader';
import { TableRow } from '@/ui/layout/table/components/TableRow';
import { useAtomComponentStateValue } from '@/ui/utilities/state/jotai/hooks/useAtomComponentStateValue';
import { word } from '~/areas/word';
import { useNavigateSettings } from '~/hooks/useNavigateSettings';
import { type About, KindAbout } from './KindAbout';
import {
  type FieldRow,
  isOwn,
  kindAt,
  type KindRow,
  type Shape,
  useShape,
  useUses,
} from './shape';
import { sortOf } from './types';
import { NotFound } from '~/pages/not-found/NotFound';

const COLUMNS = 'minmax(0, 1fr) 148px 190px 36px';
const TABS = 'shape-kind';
const DELETE = 'delete-kind';

const StyledParts = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${themeCssVariables.spacing[8]};
`;

const StyledEnd = styled.div`
  display: flex;
  gap: ${themeCssVariables.spacing[2]};
  justify-content: flex-end;
  padding-top: ${themeCssVariables.spacing[2]};
`;

const StyledDanger = styled.div`
  display: flex;
  gap: ${themeCssVariables.spacing[2]};
`;

const StyledName = styled.span`
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
`;

/** From so many records on it says something that a field is empty in nearly all of them. */
const ENOUGH = 100;

const Fields = ({
  kind,
  shape,
  fields,
  uses,
}: {
  kind: KindRow;
  shape: Shape;
  fields: FieldRow[];
  uses: ReturnType<typeof useUses>;
}) => {
  const { t } = useLingui();
  const theme = useTheme();
  const { getIcon } = useIcons();

  return (
    <Table>
      <TableRow gridTemplateColumns={COLUMNS}>
        <TableHeader>{t`Name`}</TableHeader>
        <TableHeader>{t`Type`}</TableHeader>
        <TableHeader>{t`Data type`}</TableHeader>
        <TableHeader />
      </TableRow>
      {fields.map((field) => {
        const Icon = getIcon(field.icon);
        const sort = sortOf(field);
        const use = uses?.fields.find((one) => one.field === field.name);
        const leads = shape.kinds.find(({ name }) => name === field.links);
        return (
          <TableRow
            key={field.id}
            gridTemplateColumns={COLUMNS}
            to={getSettingsPath(SettingsPath.ObjectFieldEdit, {
              objectNamePlural: many(kind.name ?? ''),
              fieldName: field.name ?? '',
            })}
          >
            <TableCell
              color={themeCssVariables.font.color.primary}
              gap={themeCssVariables.spacing[2]}
            >
              <Icon size={theme.icon.size.md} stroke={theme.icon.stroke.sm} />
              <StyledName>{word(field.words ?? '')}</StyledName>
              {field.off ? (
                <SettingsNameCellSecondaryLabel>{t`Deactivated`}</SettingsNameCellSecondaryLabel>
              ) : (
                uses &&
                use &&
                uses.records >= ENOUGH &&
                use.filled < uses.records * 0.05 && (
                  <SettingsNameCellSecondaryLabel>{t`Mostly empty`}</SettingsNameCellSecondaryLabel>
                )
              )}
            </TableCell>
            <TableCell>
              {isOwn(field.name)
                ? t`Custom`
                : field.reads || field.program
                  ? t`Filled in by Scope`
                  : t`Standard`}
            </TableCell>
            <TableCell gap={themeCssVariables.spacing[2]}>
              <sort.Icon size={theme.icon.size.sm} />
              <StyledName>
                {leads ? word(leads.words ?? '') : word(sort.words)}
              </StyledName>
            </TableCell>
            <TableCell align="center">
              <IconChevronRight
                size={theme.icon.size.md}
                stroke={theme.icon.stroke.sm}
                color={theme.font.color.tertiary}
              />
            </TableCell>
          </TableRow>
        );
      })}
    </Table>
  );
};

const FieldsTab = ({ kind, shape }: { kind: KindRow; shape: Shape }) => {
  const { t } = useLingui();
  const uses = useUses(kind.name ?? '');
  const [search, setSearch] = useState('');
  const objectNamePlural = many(kind.name ?? '');
  const mine = shape.fields.filter((field) => field.kind === kind.name);
  const isLink = ({ type }: FieldRow) =>
    ['link', 'links', 'any'].includes(type ?? '');
  const shown = mine.filter(
    (field) =>
      !isLink(field) &&
      normalizeSearchText(word(field.words ?? '')).includes(
        normalizeSearchText(search),
      ),
  );
  const one = word(kind.single ?? kind.words ?? '');

  return (
    <StyledParts>
      <Section.Root>
        <Section.Header
          title={t`Relations`}
          description={t`Relation between this object and other objects`}
        />
        <Fields
          kind={kind}
          shape={shape}
          uses={uses}
          fields={mine.filter(isLink)}
        />
        <StyledEnd>
          <NavigationButton
            to={getSettingsPath(
              SettingsPath.ObjectNewFieldConfigure,
              { objectNamePlural },
              { type: 'link' },
            )}
            startIcon={<IconPlus />}
            size="sm"
            variant="outline"
          >{t`Add relation`}</NavigationButton>
        </StyledEnd>
      </Section.Root>
      <Section.Root>
        <Section.Header
          title={t`Fields`}
          description={t`Customise the fields available in the ${one} views and their display order in the ${one} detail view and menus.`}
        />
        <SearchInput
          placeholder={t`Search a field...`}
          value={search}
          onValueChange={setSearch}
        />
        <Fields kind={kind} shape={shape} uses={uses} fields={shown} />
        <StyledEnd>
          <NavigationButton
            to={getSettingsPath(SettingsPath.ObjectNewFieldSelect, {
              objectNamePlural,
            })}
            startIcon={<IconPlus />}
            size="sm"
            variant="outline"
          >{t`Add Field`}</NavigationButton>
        </StyledEnd>
      </Section.Root>
    </StyledParts>
  );
};

type Settings = About & { label: string; opens: string };

const settingsOf = (kind: KindRow): Settings => ({
  icon: kind.icon ?? '',
  single: word(kind.single ?? ''),
  words: word(kind.words ?? ''),
  description: kind.description ?? '',
  label: kind.label ?? '',
  opens: kind.opens ?? '',
});

const SettingsTab = ({
  kind,
  shape,
  value,
  onChange,
}: {
  kind: KindRow;
  shape: Shape;
  value: Settings;
  onChange: (next: Settings) => void;
}) => {
  const { t } = useLingui();
  const { getIcon } = useIcons();
  const navigate = useNavigateSettings();
  const { enqueueToast } = useToast();
  const { openDialog, closeDialog } = useDialog();
  const [busy, setBusy] = useState(false);
  const words = word(kind.words ?? '');

  const away = async (steps: Step[]) => {
    setBusy(true);
    await scope.call(steps).then(
      () => navigate(SettingsPath.Objects),
      (e) => {
        enqueueToast({ status: 'error', children: word(sentence(e)) });
        setBusy(false);
      },
    );
    closeDialog(DELETE);
  };
  const off: Step = {
    do: 'change',
    with: { changes: [{ kind: 'kind', id: kind.id, trash: true }] },
  };

  return (
    <StyledParts>
      <Section.Root>
        <Section.Header
          title={t`About`}
          description={t`Name in both singular (e.g., 'Invoice') and plural (e.g., 'Invoices') forms.`}
        />
        <KindAbout
          value={value}
          onChange={(about) => onChange({ ...value, ...about })}
        />
      </Section.Root>
      <Section.Root>
        <Section.Header
          title={t`Options`}
          description={t`Choose the fields that will identify your records`}
        />
        <Card.Root>
          <Card.Content>
            <SettingsOptionCardContentSelect
              Icon={IconTag}
              title={t`Named by`}
              description={t`Will be used as an identifier for records`}
              divider
            >
              <Select
                dropdownId="kind-label"
                value={value.label}
                onChange={(label) => onChange({ ...value, label })}
                options={shape.fields
                  .filter(
                    (field) =>
                      field.kind === kind.name &&
                      !field.off &&
                      ['text', 'email'].includes(field.type ?? ''),
                  )
                  .map((field) => ({
                    value: field.name ?? '',
                    label: word(field.words ?? ''),
                    Icon: getIcon(field.icon),
                  }))}
              />
            </SettingsOptionCardContentSelect>
            <SettingsOptionCardContentSelect
              Icon={IconArrowUpRight}
              title={t`Open record in`}
              description={t`Where a click on a record leads`}
            >
              <Select
                dropdownId="kind-opens"
                value={value.opens}
                onChange={(opens) => onChange({ ...value, opens })}
                options={[
                  { value: '', label: t`As each person prefers` },
                  { value: 'beside', label: t`Side panel` },
                  { value: 'page', label: t`Record page` },
                ]}
              />
            </SettingsOptionCardContentSelect>
          </Card.Content>
        </Card.Root>
      </Section.Root>
      <Section.Root>
        <Section.Header
          title={t`Danger zone`}
          description={t`Deactivate object`}
        />
        <StyledDanger>
          <Button
            startIcon={<IconArchive />}
            size="sm"
            variant="outline"
            disabled={busy}
            onClick={() => void away([off])}
          >{t`Deactivate`}</Button>
          {isOwn(kind.name) && (
            <Button
              startIcon={<IconTrash />}
              size="sm"
              variant="outline"
              color="danger"
              onClick={() => openDialog(DELETE)}
            >{t`Delete`}</Button>
          )}
        </StyledDanger>
      </Section.Root>
      <ConfirmationDialog
        dialogId={DELETE}
        title={t`Delete ${words} object?`}
        subtitle={t`This will permanently delete the object and all its records. Type "yes" to confirm.`}
        confirmButtonText={t`Delete`}
        confirmationValue="yes"
        confirmationPlaceholder="yes"
        loading={busy}
        onClose={() => closeDialog(DELETE)}
        onConfirmClick={() =>
          void away([off, { do: 'erase', with: { id: kind.id } }])
        }
      />
    </StyledParts>
  );
};

const Shown = ({ kind, shape }: { kind: KindRow; shape: Shape }) => {
  const { t } = useLingui();
  const { getIcon } = useIcons();
  const theme = useTheme();
  const { enqueueToast } = useToast();
  const tab = useAtomComponentStateValue(activeTabIdComponentState, TABS);
  const [changed, setChanged] = useState<Settings>();
  // What stood there when somebody began to change it.
  const [began, setBegan] = useState(kind);
  const [busy, setBusy] = useState(false);
  const Icon = getIcon(kind.icon);
  const words = word(kind.words ?? '');
  const was = settingsOf(changed ? began : kind);
  const onSettings = tab === 'settings';

  const save = async () => {
    if (!changed) return;
    setBusy(true);
    const keys = (Object.keys(was) as (keyof Settings)[]).filter(
      (key) => changed[key] !== was[key],
    );
    const of = (value: (key: keyof Settings) => string | null) =>
      Object.fromEntries(keys.map((key) => [key, value(key)]));
    await scope
      .set(
        'kind',
        kind.id,
        of((key) => changed[key].trim() || null),
        of((key) => began[key]),
      )
      .then(
        () => setChanged(undefined),
        (e) => enqueueToast({ status: 'error', children: word(sentence(e)) }),
      );
    setBusy(false);
  };

  const buttons: ReactNode = changed ? (
    <SaveAndCancelButtons
      isLoading={busy}
      isSaveDisabled={busy || !changed.single.trim() || !changed.words.trim()}
      onCancel={() => setChanged(undefined)}
      onSave={() => void save()}
    />
  ) : (
    <>
      <NavigationButton
        startIcon={<IconArrowUpRight />}
        size="sm"
        to={getAppPath(AppPath.RecordIndexPage, {
          objectNamePlural: many(kind.name ?? ''),
        })}
        variant="ghost"
      >{t`See records`}</NavigationButton>
      {!onSettings && (
        <NavigationButton
          to={getSettingsPath(SettingsPath.ObjectNewFieldSelect, {
            objectNamePlural: many(kind.name ?? ''),
          })}
          size="sm"
          startIcon={<IconPlus />}
          variant="solid"
          color="accent"
        >{t`New Field`}</NavigationButton>
      )}
    </>
  );

  return (
    <SettingsPageLayout
      title={words}
      icon={<Icon size={theme.icon.size.md} />}
      links={[
        { children: t`Workspace`, href: getSettingsPath(SettingsPath.General) },
        { children: t`Objects`, href: getSettingsPath(SettingsPath.Objects) },
        { children: words },
      ]}
      actionButton={buttons}
      secondaryBar={
        <SettingsTabBar
          aria-label={t`Object settings`}
          componentInstanceId={TABS}
          tabs={[
            { id: 'fields', title: t`Fields`, Icon: IconListDetails },
            { id: 'settings', title: t`Settings`, Icon: IconSettings },
          ]}
        />
      }
    >
      <SettingsPageContainer>
        {onSettings ? (
          <SettingsTab
            kind={kind}
            shape={shape}
            value={changed ?? was}
            onChange={(now) => {
              if (!changed) setBegan(kind);
              setChanged(now);
            }}
          />
        ) : (
          <FieldsTab kind={kind} shape={shape} />
        )}
      </SettingsPageContainer>
    </SettingsPageLayout>
  );
};

/** One kind of record: its fields, and what it is called. */
const KindPage = () => {
  const { kinds: address } = useParams();
  const shape = useShape();
  const kind = kindAt(shape, address);

  if (!shape) return;

  return kind ? <Shown key={kind.id} kind={kind} shape={shape} /> : <NotFound />;
};

export default KindPage;
