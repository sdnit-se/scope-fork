import { styled } from '@linaria/react';
import { plural } from '@lingui/core/macro';
import { useLingui } from '@lingui/react/macro';
import { useState } from 'react';
import {
  useLocation,
  useNavigate,
  useParams,
  useSearchParams,
} from 'react-router-dom';
import { type Id, scope, sentence, type Step } from 'scope';
import { SettingsPath } from 'twenty-shared/types';
import { getSettingsPath } from 'twenty-shared/utils';
import { useToast } from 'twenty-ui/components/feedback';
import { Section } from 'twenty-ui/components/layout';
import {
  IconArchive,
  IconArchiveOff,
  IconDecimal,
  IconFileText,
  IconKey,
  IconRelationOneToMany,
  IconSearch,
  IconTrash,
  useIcons,
} from 'twenty-ui/icon';
import { Button } from 'twenty-ui/primitives/input';
import { Card } from 'twenty-ui/primitives/surfaces';
import { themeCssVariables } from 'twenty-ui/theme';

import { INNER } from '@/records/kinds';
import { SettingsPageLayout } from '@/settings/components/layout/SettingsPageLayout';
import { SaveAndCancelButtons } from '@/settings/components/SaveAndCancelButtons/SaveAndCancelButtons';
import { SettingsOptionCardContentCounter } from '@/settings/components/SettingsOptions/SettingsOptionCardContentCounter';
import { SettingsOptionCardContentSelect } from '@/settings/components/SettingsOptions/SettingsOptionCardContentSelect';
import { SettingsOptionCardContentSwitch } from '@/settings/components/SettingsOptions/SettingsOptionCardContentSwitch';
import { SettingsPageContainer } from '@/settings/components/SettingsPageContainer';
import { IconPicker } from '@/ui/input/components/IconPicker';
import { Select } from '@/ui/input/components/Select';
import { SettingsTextInput } from '@/ui/input/components/SettingsTextInput';
import { TextArea } from '@/ui/input/components/TextArea';
import { ConfirmationDialog } from '@/ui/layout/dialog/components/ConfirmationDialog';
import { useDialog } from '@/ui/layout/dialog/hooks/useDialog';
import { word } from '~/areas/word';
import { useNavigateSettings } from '~/hooks/useNavigateSettings';
import { Choices, kept, type Written, written } from './Choices';
import {
  type FieldRow,
  isOwn,
  kindAt,
  type KindRow,
  nameOf,
  type Shape,
  useShape,
} from './shape';
import { SORTS, sortOf } from './types';
import { NotFound } from '~/pages/not-found/NotFound';

const DELETE = 'delete-field';
const TAKE_AWAY = 'take-choices-away';

const StyledRow = styled.div`
  display: flex;
  gap: ${themeCssVariables.spacing[2]};

  > div:last-child {
    flex: 1;
  }
`;

const StyledDanger = styled.div`
  display: flex;
  gap: ${themeCssVariables.spacing[2]};
`;

const StyledNote = styled.div`
  color: ${themeCssVariables.font.color.tertiary};
  font-size: ${themeCssVariables.font.size.sm};
`;

type Draft = Pick<FieldRow, 'icon' | 'words' | 'description' | 'links'> & {
  shown: Record<string, unknown>;
  choices: Written[];
  one: boolean;
  searched: boolean;
};

const draftOf = (field: FieldRow): Draft => ({
  icon: field.icon,
  words: word(field.words ?? ''),
  description: field.description,
  links: field.links,
  shown: field.shown ?? {},
  choices: written(field.choices),
  one: field.one === true,
  searched: field.searched === true,
});

/** What goes away with choices, once the server has said so. */
type Going = { steps: Step[]; id: Id; seen?: string | null; said: string };

const Form = ({
  kind,
  shape,
  field,
}: {
  kind: KindRow;
  shape: Shape;
  /** What is there already, or nothing for a new one. */
  field?: FieldRow;
}) => {
  const { t } = useLingui();
  const { getIcon } = useIcons();
  const { enqueueToast } = useToast();
  const { openDialog, closeDialog } = useDialog();
  const navigate = useNavigate();
  const navigateSettings = useNavigateSettings();
  const { kinds: objectNamePlural = '' } = useParams();
  const location = useLocation();
  const [params] = useSearchParams();
  const wanted = params.get('newOption');
  const sort = field
    ? sortOf(field)
    : (SORTS.find(({ is }) => is === params.get('type')) ?? SORTS[0]);
  const isText = ['text', 'prose', 'email', 'emails'].includes(sort.type);
  const isChoice = sort.type === 'choice' || sort.type === 'choices';
  // What stood there when somebody began, which may not be what stands there when they save.
  const [was] = useState(field);
  const [draft, setDraft] = useState<Draft>(() => {
    const was = field && draftOf(field);
    const start: Draft = was ?? {
      icon: null,
      words: '',
      description: null,
      links: sort.links ?? null,
      shown: sort.as ? { as: sort.as } : {},
      choices: [],
      one: false,
      searched: isText,
    };
    // Somebody who typed a value that is not there comes here with it, to add it.
    return wanted && isChoice
      ? {
          ...start,
          choices: [
            ...start.choices,
            { key: wanted, is: '', words: wanted, color: 'gray' },
          ],
        }
      : start;
  });
  const [changed, setChanged] = useState(!field || wanted !== null);
  const [busy, setBusy] = useState(false);
  const [going, setGoing] = useState<Going>();

  const set = (change: Partial<Draft>) => {
    setDraft((now) => ({ ...now, ...change }));
    setChanged(true);
  };
  const look = (change: Record<string, unknown>) =>
    set({ shown: { ...draft.shown, ...change } });

  const back = () => {
    const from: unknown = location.state?.returnTo;
    if (typeof from === 'string' && /^\/(?!\/)/.test(from))
      navigate(from, { replace: true });
    else navigateSettings(SettingsPath.ObjectDetail, { objectNamePlural });
  };

  const during = async (work: () => Promise<unknown>) => {
    setBusy(true);
    await work().catch((e) =>
      enqueueToast({ status: 'error', children: sentence(e) }),
    );
    setBusy(false);
  };

  const save = () =>
    during(async () => {
      const id = field?.id ?? crypto.randomUUID();
      const words = draft.words?.trim() ?? '';
      const choices = kept(draft.choices);
      const next = {
        icon: draft.icon,
        // Words that came in English and are shown in Swedish stay as they are until somebody writes others.
        words:
          field?.words && word(field.words) === words ? field.words : words,
        description: draft.description?.trim() || null,
        shown: Object.keys(draft.shown).length > 0 ? draft.shown : null,
        one: draft.one,
        searched: draft.searched,
        // One without a list takes any words, and with an empty list it would take none.
        ...(isChoice &&
          (was?.choices !== null || choices.length > 0) && { choices }),
      };
      if (!field || !was) {
        await scope.make(
          'field',
          {
            ...next,
            kind: kind.name,
            name: nameOf(
              next.words,
              shape.fields
                .filter((one) => one.kind === kind.name)
                .map(({ name }) => name),
            ),
            type: sort.type,
            links: draft.links,
            closed: false,
          },
          id,
        );
        return back();
      }
      const keys = (Object.keys(next) as (keyof typeof next)[]).filter(
        (key) =>
          JSON.stringify(next[key] ?? null) !==
          JSON.stringify(
            was[key] ?? (typeof next[key] === 'boolean' ? false : null),
          ),
      );
      const gone = isChoice
        ? (was.choices ?? []).filter(
            ({ is }) => !draft.choices.some((one) => one.is === is),
          )
        : [];
      const { choices: chosen, ...others } = Object.fromEntries(
        keys.map((key) => [key, next[key]]),
      );
      const change = (set: object, from?: object): Step => ({
        do: 'change',
        with: { changes: [{ kind: 'field', id, set, from }] },
      });
      const first =
        Object.keys(others).length > 0 ? others : { words: was.words };
      const steps: Step[] = [
        // What a colleague has changed since is found out before anything is taken away.
        change(
          first,
          Object.fromEntries(
            [...new Set([...keys, ...(Object.keys(first) as typeof keys)])].map(
              (key) => [key, was[key] ?? null],
            ),
          ),
        ),
        ...gone.map(({ is }) => ({
          do: 'choice.drop',
          with: { kind: kind.name, field: field.name, is },
        })),
        ...(chosen === undefined ? [] : [change({ choices: chosen })]),
      ];
      if (keys.length === 0) return back();
      const call = crypto.randomUUID();
      if (gone.length > 0) {
        // What it takes along is looked at first, and exactly that is done.
        const { answers, seen } = await scope.call(steps, {
          id: call,
          preview: true,
        });
        const drops: { records: number; changed: string[]; private: number }[] =
          answers.slice(1, gone.length + 1);
        const records = drops.reduce((sum, one) => sum + one.records, 0);
        const changes = [...new Set(drops.flatMap((one) => one.changed))];
        const hidden = drops.reduce((sum, one) => sum + one.private, 0);
        if (records + changes.length + hidden > 0) {
          const names = gone.map((one) => one.words ?? one.is).join(', ');
          const places = [
            ...changes,
            ...(hidden > 0
              ? [
                  plural(hidden, {
                    one: "a view of somebody's own",
                    other: "# views of somebody's own",
                  }),
                ]
              : []),
          ].join(', ');
          setGoing({
            steps,
            id: call,
            seen,
            said: [
              t`${names} will be gone for good.`,
              records > 0 &&
                plural(records, {
                  one: 'It is taken off one record.',
                  other: 'It is taken off # records.',
                }),
              places !== '' && t`These go by it and are changed: ${places}.`,
            ]
              .filter(Boolean)
              .join(' '),
          });
          openDialog(TAKE_AWAY);
          return;
        }
      }
      await scope.call(steps, { id: call });
      back();
    });

  const turn = (steps: Step[]) =>
    during(async () => {
      await scope.call(steps);
      closeDialog(DELETE);
      navigateSettings(SettingsPath.ObjectDetail, { objectNamePlural });
    });
  const thrown = (trash: boolean): Step => ({
    do: 'change',
    with: { changes: [{ kind: 'field', id: field?.id, trash }] },
  });

  const kindWords = word(kind.words ?? '');
  const title = field ? word(field.words ?? '') : t`2. Configure field`;
  const isTheName = kind.label === field?.name;

  return (
    <>
      <SettingsPageLayout
        title={title}
        links={[
          {
            children: t`Workspace`,
            href: getSettingsPath(SettingsPath.General),
          },
          { children: t`Objects`, href: getSettingsPath(SettingsPath.Objects) },
          {
            children: kindWords,
            href: getSettingsPath(SettingsPath.ObjectDetail, {
              objectNamePlural,
            }),
          },
          { children: field ? title : t`New Field` },
        ]}
        actionButton={
          <SaveAndCancelButtons
            isLoading={busy}
            isSaveDisabled={
              busy ||
              !changed ||
              !draft.words?.trim() ||
              (sort.type === 'link' && !draft.links)
            }
            isCancelDisabled={busy}
            onCancel={back}
            onSave={() => void save()}
          />
        }
      >
        <SettingsPageContainer>
          <Section.Root>
            <Section.Header
              title={t`Icon and Name`}
              description={t`The name and icon of this field`}
            />
            <StyledRow>
              <IconPicker
                selectedIconKey={draft.icon ?? undefined}
                onChange={({ iconKey }) => set({ icon: iconKey })}
              />
              <SettingsTextInput
                instanceId="field-words"
                placeholder={t`Employees`}
                value={draft.words ?? ''}
                onChange={(words) => set({ words })}
                maxLength={63}
                autoFocusOnMount={!field}
                fullWidth
              />
            </StyledRow>
          </Section.Root>
          <Section.Root>
            <Section.Header
              title={t`Values`}
              description={`${word(sort.words)}${field ? ` · ${field.name}` : ''}`}
            />
            {field && (field.program || field.reads) && (
              <StyledNote>
                {field.reads
                  ? t`Scope works this out from other fields, so nobody writes it.`
                  : t`Scope fills this in, so nobody else writes it.`}
              </StyledNote>
            )}
            <Card.Root>
              {isChoice && (
                <Choices
                  value={draft.choices}
                  several={sort.type === 'choices'}
                  onChange={(choices) => set({ choices })}
                />
              )}
              {!isChoice && (
                <Card.Content>
                  {sort.type === 'link' && !sort.links && (
                    <SettingsOptionCardContentSelect
                      Icon={IconRelationOneToMany}
                      title={t`Leads to`}
                      description={t`The kind of record that it links to`}
                      divider
                    >
                      <Select
                        dropdownId="field-links"
                        disabled={field !== undefined}
                        withSearchInput
                        value={draft.links ?? undefined}
                        onChange={(links) => set({ links })}
                        options={shape.kinds
                          .filter(
                            ({ name, off }) =>
                              !off &&
                              (!INNER.has(name ?? '') || name === 'member'),
                          )
                          .map((one) => ({
                            value: one.name ?? '',
                            label: word(one.words ?? ''),
                            Icon: getIcon(one.icon),
                          }))}
                      />
                    </SettingsOptionCardContentSelect>
                  )}
                  {sort.type === 'number' && (
                    <SettingsOptionCardContentCounter
                      Icon={IconDecimal}
                      title={t`Number of decimals`}
                      description={t`How many are shown`}
                      value={Number(draft.shown.decimals ?? 0)}
                      minValue={0}
                      maxValue={6}
                      onChange={(decimals) => look({ decimals })}
                    />
                  )}
                  {sort.type === 'money' && (
                    <SettingsOptionCardContentSelect
                      Icon={IconDecimal}
                      title={t`Format`}
                      description={t`Choose between Short and Full`}
                      divider
                    >
                      <Select
                        dropdownId="field-money"
                        value={draft.shown.as === 'full' ? 'full' : 'short'}
                        onChange={(as) => look({ as })}
                        options={[
                          { value: 'short', label: t`Short` },
                          { value: 'full', label: t`Full` },
                        ]}
                      />
                    </SettingsOptionCardContentSelect>
                  )}
                  {(sort.type === 'date' || sort.type === 'time') && (
                    <SettingsOptionCardContentSwitch
                      title={t`Relative date`}
                      description={t`Written as the time from now, such as 3 days ago`}
                      checked={draft.shown.as === 'relative'}
                      divider
                      onChange={(yes) =>
                        look({ as: yes ? 'relative' : undefined })
                      }
                    />
                  )}
                  {isText && (
                    <SettingsOptionCardContentSwitch
                      Icon={IconSearch}
                      title={t`Found by search`}
                      description={t`Whether a record is found by what stands here`}
                      checked={draft.searched}
                      divider
                      onChange={(searched) => set({ searched })}
                    />
                  )}
                  {['text', 'number', 'email', 'date'].includes(sort.type) &&
                    !field?.reads && (
                      <SettingsOptionCardContentSwitch
                        Icon={IconKey}
                        title={t`Unique`}
                        description={t`No two records may share this value`}
                        checked={draft.one}
                        onChange={(one) => set({ one })}
                      />
                    )}
                  {['prose', 'flag', 'data'].includes(sort.type) && (
                    <SettingsOptionCardContentSelect
                      Icon={IconFileText}
                      title={word(sort.words)}
                    />
                  )}
                </Card.Content>
              )}
            </Card.Root>
          </Section.Root>
          <Section.Root>
            <Section.Header
              title={t`Description`}
              description={t`The description of this field`}
            />
            <TextArea
              textAreaId="field-description"
              placeholder={t`Write a description`}
              minRows={4}
              value={draft.description ?? ''}
              onChange={(description) => set({ description })}
            />
          </Section.Root>
          {field && !isTheName && (
            <Section.Root>
              <Section.Header
                title={t`Danger zone`}
                description={t`Deactivate this field`}
              />
              <StyledDanger>
                <Button
                  startIcon={field.off ? <IconArchiveOff /> : <IconArchive />}
                  size="sm"
                  variant="outline"
                  disabled={busy}
                  onClick={() => void turn([thrown(!field.off)])}
                >
                  {field.off ? t`Activate` : t`Deactivate`}
                </Button>
                {isOwn(field.name) && (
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
          )}
        </SettingsPageContainer>
      </SettingsPageLayout>
      <ConfirmationDialog
        dialogId={DELETE}
        title={t`Delete ${title} field?`}
        subtitle={t`This will permanently delete the field and all its data from ${kindWords}. Type "yes" to confirm.`}
        confirmButtonText={t`Delete`}
        confirmationValue="yes"
        confirmationPlaceholder="yes"
        loading={busy}
        onClose={() => closeDialog(DELETE)}
        onConfirmClick={() =>
          void turn([thrown(true), { do: 'erase', with: { id: field?.id } }])
        }
      />
      <ConfirmationDialog
        dialogId={TAKE_AWAY}
        title={t`Take options away?`}
        subtitle={going?.said ?? ''}
        confirmButtonText={t`Take away`}
        loading={busy}
        onClose={() => closeDialog(TAKE_AWAY)}
        onConfirmClick={() =>
          going &&
          void during(async () => {
            const { steps, id, seen } = going;
            await scope
              .call(steps, { id, expect: seen })
              .then(back)
              .finally(() => closeDialog(TAKE_AWAY));
          })
        }
      />
    </>
  );
};

/** A field: what it is called, what it holds and which choices it has. */
const FieldPage = () => {
  const { kinds: address, field: name } = useParams();
  const shape = useShape();
  const kind = kindAt(shape, address);
  const field = shape?.fields.find(
    (one) => one.kind === kind?.name && one.name === name,
  );

  if (!shape) return;

  return kind && (field || !name) ? (
    <Form key={field?.id ?? 'new'} kind={kind} shape={shape} field={field} />
  ) : (
    <NotFound />
  );
};

export default FieldPage;
