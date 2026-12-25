import { styled } from '@linaria/react';
import { useLingui } from '@lingui/react/macro';
import { useAtom, useAtomValue } from 'jotai';
import { atomWithStorage, createJSONStorage } from 'jotai/utils';
import { lazy, Suspense, useEffect, useEffectEvent, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { type Id, Refused, scope, sentence } from 'scope';
import { NavigationMenuItemType } from 'twenty-shared/types';
import { fastDeepEqual } from 'twenty-shared/utils';
import { useToast } from 'twenty-ui/components/feedback';
import { Dropdown } from 'twenty-ui/components/navigation';
import {
  IconCalendarEvent,
  IconChevronDown,
  IconChevronUp,
  IconCopy,
  IconDotsVertical,
  IconHeart,
  IconHeartOff,
  IconPencil,
  IconPlus,
  IconPrinter,
  IconTrash,
  useIcons,
} from 'twenty-ui/icon';
import { Button } from 'twenty-ui/primitives';
import { themeCssVariables } from 'twenty-ui/theme';

import { useChangeMenu } from '@/navigation-menu-item/common/hooks/useChangeMenu';
import { useFavourites } from '@/navigation-menu-item/common/hooks/useFavourites';
import { kindOf, kindsState } from '@/records/kinds';
import { Waiting } from '@/records/page/Waiting';
import { useRow, useRows } from '@/records/seen';
import { Select } from '@/ui/input/components/Select';
import { DropdownContent } from '@/ui/layout/dropdown/components/DropdownContent';
import { DropdownRoot } from '@/ui/layout/dropdown/components/DropdownRoot';
import { PageCardHeader } from '@/ui/layout/page/components/PageCardHeader';
import { PageCardLayout } from '@/ui/layout/page/components/PageCardLayout';
import { TabList } from '@/ui/layout/tab-list/components/TabList';
import { TabListRoot } from '@/ui/layout/tab-list/components/TabListRoot';
import { activeTabIdComponentState } from '@/ui/layout/tab-list/states/activeTabIdComponentState';
import { PageTitle } from '@/ui/utilities/page-title/components/PageTitle';
import { useAtomComponentState } from '@/ui/utilities/state/jotai/hooks/useAtomComponentState';
import { Chart, StyledSaid } from '~/areas/dashboards/Chart';
import { Grid } from '~/areas/dashboards/Grid';
import {
  type Block,
  type Chart as ChartBlock,
  hasPeriod,
  keptPeriod,
  type Layout,
  layoutOf,
  type Period,
  PERIODS,
  type Tab,
} from '~/areas/dashboards/layout';
import { Table } from '~/areas/dashboards/Table';
import { wholeTest } from '~/areas/dashboards/Tests';
import { usePeriodNames } from '~/areas/dashboards/usePeriodNames';
import { Web } from '~/areas/dashboards/Web';
import { word } from '~/areas/word';

// The editor is large, and nobody arranges a page every day.
const Text = lazy(() =>
  import('~/areas/dashboards/Text').then(({ Text: page }) => ({
    default: page,
  })),
);
const Settings = lazy(() =>
  import('~/areas/dashboards/Settings').then(({ Settings: panel }) => ({
    default: panel,
  })),
);

const StyledBeside = styled.div`
  display: flex;
  flex: 1;
  min-height: 0;
`;

const StyledPage = styled.div`
  flex: 1;
  min-width: 0;
  overflow-y: auto;

  @media print {
    overflow: visible;
  }
`;

const StyledTabs = styled.div`
  display: flex;
  padding: 0 ${themeCssVariables.spacing[2]};
  position: relative;

  > :first-child {
    flex: 1;
  }
`;

const StyledCount = styled.span`
  color: ${themeCssVariables.font.color.light};
  font-weight: ${themeCssVariables.font.weight.regular};
`;

/** The period that a reader has chosen on each dashboard. It stays in their own browser and changes nothing for others. */
const chosenState = atomWithStorage<Record<Id, Period>>(
  'dashboard-periods',
  {},
  undefined,
  { getOnInit: true },
);

type Draft = Layout & {
  name: string;
  /** What stood there when somebody began to arrange it. */
  saw: { name: string; layout: unknown };
  /** The tabs that they began with. One with nothing on it gets its first by itself. */
  began: Tab[];
};

/** Dashboards that are being arranged and not saved yet. Whoever looks at another page meanwhile, or loads this one again, goes on from there. */
const draftsState = atomWithStorage<Record<Id, Draft>>(
  'dashboard-drafts',
  {},
  createJSONStorage(() => sessionStorage),
  { getOnInit: true },
);

/** Whether anything has been done in it. Whoever only pressed Edit finds the dashboard as it is when they come back. */
const isChanged = ({ name, tabs, saw, began }: Draft) =>
  name !== saw.name || !fastDeepEqual(tabs, began);

const asFilledIn = (chart: ChartBlock): ChartBlock => ({
  ...chart,
  ask: { ...chart.ask, where: wholeTest(chart.ask.where ?? undefined) },
  share: wholeTest(chart.share),
});

const BlockBody = ({
  block,
  period,
  onWrite,
}: {
  block: Block;
  period?: Period;
  onWrite?: (body: unknown) => void;
}) => {
  switch (block.type) {
    case 'chart':
      return (
        <Chart
          // What nobody has filled in yet is not asked for.
          chart={onWrite ? asFilledIn(block) : block}
          period={period}
          still={onWrite !== undefined}
        />
      );
    case 'table':
      return <Table table={block} still={onWrite !== undefined} />;
    case 'text':
      return (
        <Suspense fallback={<Waiting />}>
          <Text id={block.id} body={block.body} onWrite={onWrite} />
        </Suspense>
      );
    case 'web':
      return <Web web={block} />;
    default:
      return null;
  }
};

const FIELDS = ['name', 'layout', 'trashed_at'];

/** A dashboard: tabs of charts, lists and text. Whoever may change it can arrange it here, and everybody sees it as it is then saved. */
export default function Dashboard() {
  const { id = '' } = useParams();
  const { t } = useLingui();
  const { enqueueToast } = useToast();
  const { getIcon } = useIcons();
  const navigate = useNavigate();
  const periods = usePeriodNames();
  const { items: favourites, add } = useFavourites();
  const changeMenu = useChangeMenu();
  const favourite = favourites.find(({ record }) => record?.id === id);
  const [chosen, setChosen] = useAtom(chosenState);
  const kinds = useAtomValue(kindsState);
  const kind = kindOf(kinds, 'dashboard');
  const isClosed = kinds.length > 0 && !kind;
  const { row, sorry } = useRow('dashboard', id, FIELDS);
  const { rows: all = [] } = useRows('dashboard', {
    fields: ['name'],
    // As in their list.
    order: ['-made_at'],
    limit: 200,
  });
  const [drafts, setDrafts] = useAtom(draftsState);
  const draft: Draft | undefined = drafts[id];
  const setDraft = (next: (was: Draft | undefined) => Draft | undefined) =>
    setDrafts(({ [id]: was, ...others }) => {
      const now = next(was);

      return now ? { ...others, [id]: now } : others;
    });
  useEffect(
    () => () =>
      setDrafts(({ [id]: was, ...others }) =>
        was && isChanged(was) ? { ...others, [id]: was } : others,
      ),
    [id, setDrafts],
  );
  const [picked, setPicked] = useState<string>();
  const [saving, setSaving] = useState(false);
  const tabList = `dashboard-${id}`;
  const [activeTab, setActiveTab] = useAtomComponentState(
    activeTabIdComponentState,
    tabList,
  );

  const name = typeof row?.name === 'string' ? row.name : '';
  const isArranging = draft !== undefined;
  const kept = layoutOf(row?.layout);
  const layout = isArranging ? draft : kept;
  const tab = layout.tabs.find((one) => one.id === activeTab) ?? layout.tabs[0];
  // Whoever began before it had come would arrange an empty one, and save that over what stands there.
  const may = (right: string) =>
    kind?.may.includes(right) === true && !!row && !row.trashed_at;
  const saved = keptPeriod(kept);
  const at = all.findIndex((one) => one.id === id);

  const tell = (error: unknown) =>
    enqueueToast({ status: 'error', children: word(sentence(error)) });
  const stop = () => {
    setDraft(() => undefined);
    setPicked(undefined);
  };
  const change = (next: Partial<Draft>) =>
    setDraft((was) => was && { ...was, ...next });
  const changeTab = (next: Partial<Tab>) =>
    setDraft(
      (was) =>
        was && {
          ...was,
          tabs: was.tabs.map((one) =>
            one.id === tab?.id ? { ...one, ...next } : one,
          ),
        },
    );
  const changeBlock = (one: string, next: Partial<Block>) =>
    setDraft(
      (was) =>
        was && {
          ...was,
          tabs: was.tabs.map((some) => ({
            ...some,
            blocks: some.blocks.map((block) =>
              block.id === one ? ({ ...block, ...next } as Block) : block,
            ),
          })),
        },
    );
  const addTab = () => {
    const one = { id: crypto.randomUUID(), title: t`New tab`, blocks: [] };
    change({ tabs: [...layout.tabs, one] });
    setActiveTab(one.id);
    setPicked(undefined);
  };

  const arrange = () => {
    setPicked(undefined);
    const first = { id: crypto.randomUUID(), title: t`Tab 1`, blocks: [] };
    const tabs = kept.tabs.length === 0 ? [first] : kept.tabs;
    setDraft(() => ({
      name,
      saw: { name, layout: row?.layout },
      began: tabs,
      tabs,
    }));
  };
  // One with nothing on it has nothing to show, so whoever may put something there begins with that.
  const isBare = kept.tabs.length === 0 && may('change');
  const begin = useEffectEvent(() => {
    if (!isArranging) arrange();
  });
  useEffect(() => {
    if (isBare) begin();
  }, [id, isBare]);
  const save = async () => {
    if (!draft) return;
    setSaving(true);
    try {
      const { tabs, name: called, saw } = draft;
      await scope.set(
        'dashboard',
        id,
        {
          name: called,
          layout: {
            tabs: tabs.map((one) => ({
              ...one,
              blocks: one.blocks.map((block) =>
                block.type === 'chart' ? asFilledIn(block) : block,
              ),
            })),
          },
        },
        saw,
      );
      stop();
    } catch (error) {
      tell(error);
      // Whoever has read that a colleague was first, and presses once more, means it.
      if (error instanceof Refused && error.refusal.code === 'moved')
        change({ saw: { name, layout: row?.layout } });
    } finally {
      setSaving(false);
    }
  };
  const copy = async () => {
    try {
      const made = crypto.randomUUID();
      await scope.make(
        'dashboard',
        { name: t`${name} (copy)`, layout: row?.layout },
        made,
      );
      navigate(`/object/dashboard/${made}`);
    } catch (error) {
      tell(error);
    }
  };
  const keep = () =>
    (favourite
      ? changeMenu({ gone: [favourite.id] })
      : add([
          {
            type: NavigationMenuItemType.RECORD,
            kind: 'dashboard',
            record: { id, name },
          },
        ])
    ).catch(tell);
  const throwAway = async (trash: boolean) => {
    try {
      await scope.change([{ kind: 'dashboard', id, trash }]);
      if (trash) {
        navigate('/objects/dashboards');
        enqueueToast({
          status: 'success',
          children: t`The dashboard is in the trash.`,
          action: (
            <Button size="sm" onClick={() => void throwAway(false)}>
              {t`Undo`}
            </Button>
          ),
        });
      }
    } catch (error) {
      tell(error);
    }
  };

  const step = (by: number) =>
    all[at + by] && `/object/dashboard/${all[at + by].id}`;

  return (
    <>
      <PageTitle title={name || t`Dashboard`} />
      <PageCardLayout
        header={
          <PageCardHeader
            links={[
              {
                children: word(kind?.words ?? 'Dashboards'),
                href: '/objects/dashboards',
              },
              {
                children: (
                  <>
                    {isArranging ? draft.name : name}{' '}
                    {at >= 0 && (
                      <StyledCount>
                        ({at + 1}/{all.length})
                      </StyledCount>
                    )}
                  </>
                ),
              },
            ]}
            actionButton={
              isArranging ? (
                <>
                  <Button size="sm" onClick={stop}>{t`Cancel`}</Button>
                  <Button
                    size="sm"
                    variant="solid"
                    color="accent"
                    loading={saving}
                    onClick={() => void save()}
                  >{t`Save`}</Button>
                </>
              ) : (
                <>
                  {may('change') && (
                    <Button
                      size="sm"
                      startIcon={<IconPencil />}
                      onClick={arrange}
                    >{t`Edit`}</Button>
                  )}
                  {[
                    {
                      by: -1,
                      label: t`Previous dashboard`,
                      Icon: IconChevronUp,
                    },
                    { by: 1, label: t`Next dashboard`, Icon: IconChevronDown },
                  ].map(({ by, label, Icon }) => (
                    <Button
                      key={by}
                      size="sm"
                      aria-label={label}
                      disabled={!step(by)}
                      startIcon={<Icon />}
                      onClick={() => navigate(step(by) || '')}
                    />
                  ))}
                  <DropdownRoot dropdownId="dashboard-more" type="menu">
                    <Dropdown.Trigger
                      render={
                        <Button
                          size="sm"
                          aria-label={t`More options`}
                          startIcon={<IconDotsVertical />}
                        />
                      }
                    />
                    <DropdownContent align="end">
                      <Dropdown.Section>
                        <Dropdown.ActionItem
                          startIcon={
                            favourite ? <IconHeartOff /> : <IconHeart />
                          }
                          onClick={() => void keep()}
                        >
                          {favourite
                            ? t`Remove from favorites`
                            : t`Add to favorites`}
                        </Dropdown.ActionItem>
                        {may('make') && (
                          <Dropdown.ActionItem
                            startIcon={<IconCopy />}
                            onClick={() => void copy()}
                          >{t`Duplicate`}</Dropdown.ActionItem>
                        )}
                        <Dropdown.ActionItem
                          startIcon={<IconPrinter />}
                          onClick={() => window.print()}
                        >{t`Print`}</Dropdown.ActionItem>
                        {may('trash') && (
                          <Dropdown.ActionItem
                            color="danger"
                            startIcon={<IconTrash />}
                            onClick={() => void throwAway(true)}
                          >{t`Delete`}</Dropdown.ActionItem>
                        )}
                      </Dropdown.Section>
                    </DropdownContent>
                  </DropdownRoot>
                </>
              )
            }
          />
        }
      >
        {isClosed || row === null ? (
          <StyledSaid>{t`This dashboard is gone, or closed to you.`}</StyledSaid>
        ) : row === undefined ? (
          sorry ? (
            <StyledSaid role="alert">{word(sorry)}</StyledSaid>
          ) : (
            <Waiting />
          )
        ) : (
          <>
            {row.trashed_at !== null && row.trashed_at !== undefined && (
              <StyledSaid style={{ height: 'auto', padding: 8, gap: 8 }}>
                {t`This dashboard is in the trash.`}
                {kind?.may.includes('trash') && (
                  <Button size="sm" onClick={() => void throwAway(false)}>
                    {t`Restore`}
                  </Button>
                )}
              </StyledSaid>
            )}
            {(layout.tabs.length > 1 || isArranging || hasPeriod(kept)) && (
              <StyledTabs>
                <TabListRoot
                  componentInstanceId={tabList}
                  enabled={isArranging}
                >
                  <TabList
                    aria-label={t`Tabs`}
                    componentInstanceId={tabList}
                    behaveAsLinks={!isArranging}
                    onClickTab={() => setPicked(undefined)}
                    tabs={layout.tabs.map((one) => ({
                      id: one.id,
                      title: one.title,
                      Icon: one.icon ? getIcon(one.icon) : undefined,
                    }))}
                    rightComponent={
                      isArranging ? (
                        <Button
                          size="sm"
                          variant="ghost"
                          startIcon={<IconPlus />}
                          onClick={addTab}
                        >{t`New tab`}</Button>
                      ) : (
                        hasPeriod(kept) && (
                          <Select
                            dropdownId={`dashboard-period-${id}`}
                            value={chosen[id] ?? saved ?? null}
                            options={(Object.keys(PERIODS) as Period[]).map(
                              (value) => ({
                                value,
                                label: periods[value],
                                Icon: IconCalendarEvent,
                              }),
                            )}
                            pinnedOption={
                              saved
                                ? undefined
                                : {
                                    value: null,
                                    label: t`As saved`,
                                    Icon: IconCalendarEvent,
                                  }
                            }
                            selectSizeVariant="small"
                            dropdownWidth={160}
                            onChange={(value) =>
                              setChosen(({ [id]: _, ...others }) =>
                                value === null
                                  ? others
                                  : { ...others, [id]: value as Period },
                              )
                            }
                          />
                        )
                      )
                    }
                  />
                </TabListRoot>
              </StyledTabs>
            )}
            <StyledBeside>
              <StyledPage>
                {tab === undefined ||
                (tab.blocks.length === 0 && !isArranging) ? (
                  <StyledSaid>
                    {may('change')
                      ? t`Nothing stands here yet. Press Edit to add a chart.`
                      : t`Nothing stands here yet.`}
                  </StyledSaid>
                ) : (
                  <Grid
                    key={`${id}-${tab.id}`}
                    blocks={tab.blocks}
                    show={(block) => (
                      <BlockBody
                        block={block}
                        period={isArranging ? undefined : chosen[id]}
                        onWrite={
                          isArranging
                            ? (body) => changeBlock(block.id, { body })
                            : undefined
                        }
                      />
                    )}
                    arranging={
                      isArranging
                        ? {
                            picked,
                            onPick: setPicked,
                            onPlace: (places) =>
                              tab.blocks.some(
                                (one) =>
                                  JSON.stringify(places[one.id]) !==
                                  JSON.stringify(one.at),
                              ) &&
                              changeTab({
                                blocks: tab.blocks.map((one) => ({
                                  ...one,
                                  at: places[one.id] ?? one.at,
                                })),
                              }),
                          }
                        : undefined
                    }
                  />
                )}
              </StyledPage>
              {isArranging && tab && (
                <Suspense fallback={null}>
                  <Settings
                    name={draft.name}
                    onName={(next) => change({ name: next })}
                    tabs={draft.tabs}
                    onTabs={(tabs) => change({ tabs })}
                    tab={tab}
                    onTab={changeTab}
                    block={tab.blocks.find((one) => one.id === picked)}
                    onBlock={(next) => picked && changeBlock(picked, next)}
                    onPick={setPicked}
                  />
                </Suspense>
              )}
            </StyledBeside>
          </>
        )}
      </PageCardLayout>
    </>
  );
}
