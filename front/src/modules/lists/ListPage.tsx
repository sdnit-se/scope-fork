import { useAtomValue, useStore } from 'jotai';
import pluralize from 'pluralize';
import { useEffect, useLayoutEffect, useMemo } from 'react';
import { Navigate, useParams, useSearchParams } from 'react-router-dom';
import { type Kind } from 'scope';

import { RecordIndexCommandMenu } from '@/command-menu-item/components/RecordIndexCommandMenu';
import { getCommandMenuIdFromRecordIndexId } from '@/command-menu-item/utils/getCommandMenuIdFromRecordIndexId';
import { CommandMenuComponentInstanceContext } from '@/command-menu/states/contexts/CommandMenuComponentInstanceContext';
import { contextStoreNumberOfSelectedRecordsComponentState } from '@/context-store/states/contextStoreNumberOfSelectedRecordsComponentState';
import { contextStoreTargetedRecordsRuleComponentState } from '@/context-store/states/contextStoreTargetedRecordsRuleComponentState';
import { useNumberFormat } from '@/localization/hooks/useNumberFormat';
import { lastVisitedViewPerObjectMetadataItemState } from '@/navigation/states/lastVisitedViewPerObjectMetadataItemState';
import { ObjectMetadataIcon } from '@/object-metadata/components/ObjectMetadataIcon';
import { useObjectMetadataItems } from '@/object-metadata/hooks/useObjectMetadataItems';
import { RecordComponentInstanceContextsWrapper } from '@/object-record/components/RecordComponentInstanceContextsWrapper';
import { kindsState } from '@/records/kinds';
import { nameNow } from '@/records/oldNames';
import { SidePanelPageTitleSyncEffect } from '@/side-panel/components/SidePanelPageTitleSyncEffect';
import { SidePanelToggleButton } from '@/side-panel/components/SidePanelToggleButton';
import { many } from '@/start/kinds';
import { useWorkspaceSurface } from '@/ui/layout/hooks/useWorkspaceSurface';
import { PageCardHeader } from '@/ui/layout/page/components/PageCardHeader';
import { PageCardLayout } from '@/ui/layout/page/components/PageCardLayout';
import { PageContainer } from '@/ui/layout/page/components/PageContainer';
import { PageTitle } from '@/ui/utilities/page-title/components/PageTitle';
import { useAtomComponentStateCallbackState } from '@/ui/utilities/state/jotai/hooks/useAtomComponentStateCallbackState';
import { useAtomStateValue } from '@/ui/utilities/state/jotai/hooks/useAtomStateValue';
import { fromAddress } from '@/lists/address';
import { Bar } from '@/lists/Bar';
import { Board } from '@/lists/Board';
import { Calendar } from '@/lists/Calendar';
import { listHere } from '@/lists/many/target';
import { Picked } from '@/lists/Picked';
import { Table } from '@/lists/Table';
import { useTotals } from '@/lists/totals';
import { cameFrom, ListContext, picksIn, useList, useListOf, usePicks, useTryOutIn, useViews } from '@/lists/useList';
import { type View } from '@/lists/view';
import { viewName } from '@/lists/Views';
import { word } from '~/areas/word';

/** The records of a kind at `/objects/companies`, as a table, a board or a calendar. */
export const ListPage = () => {
  const { objectNamePlural = '' } = useParams<{ objectNamePlural: string }>();
  const [search] = useSearchParams();
  const kinds = useAtomValue(kindsState);
  const kind = kinds.find(({ name }) => many(name) === objectNamePlural);
  // What it was called in the old program, whose addresses stand in mail and Slack for ever.
  const once = kinds.find(({ name }) => name === nameNow(pluralize.singular(objectNamePlural)));
  const isBeside = useWorkspaceSurface().type === 'side-panel';

  if (!kind && once) return <Navigate replace to={`/objects/${many(once.name)}?${search}`} />;
  const page = kind && <OneKind key={kind.name} kind={kind} />;
  return isBeside ? page : <PageContainer>{page}</PageContainer>;
};

const OneKind = ({ kind }: { kind: Kind }) => {
  const views = useViews(kind);
  const [search] = useSearchParams();
  const last = useAtomStateValue(lastVisitedViewPerObjectMetadataItemState)?.[kind.name];
  const asked = search.get('viewId') ?? last;
  const view = views?.find(({ id }) => id === asked) ?? views?.[0];
  return view && views && <OneView key={view.id} kind={kind} views={views} view={view} />;
};

const OneView = ({ kind, views, view }: { kind: Kind; views: View[]; view: View }) => {
  const surface = useWorkspaceSurface();
  const place = `${surface.type}-${kind.name}`;
  const list = useListOf(place, kind, views, view);
  const [search, setSearch] = useSearchParams();
  const tryOut = useTryOutIn(`${place}:${view.id}`);

  // Tests and an order in the address are tried once, and the address says no more of them.
  useEffect(() => {
    const said = fromAddress(search, kind);
    if (!said) return;
    tryOut((was) => ({ ...was, ...said.tried }));
    setSearch(said.rest, { replace: true });
  }, [kind, search, setSearch, tryOut]);

  return (
    <ListContext.Provider value={list}>
      <RecordComponentInstanceContextsWrapper componentInstanceId={place}>
        <CommandMenuComponentInstanceContext.Provider value={{ instanceId: getCommandMenuIdFromRecordIndexId(place) }}>
          <Whole />
        </CommandMenuComponentInstanceContext.Provider>
      </RecordComponentInstanceContextsWrapper>
    </ListContext.Provider>
  );
};

const Whole = () => {
  const list = useList();
  const { place, kind, view, kept, where, trashed, order } = list;
  const store = useStore();
  const picks = usePicks(place);
  const surface = useWorkspaceSurface();
  const { formatNumber } = useNumberFormat();
  const { objectMetadataItems } = useObjectMetadataItems();
  const total = useTotals({ kind: kind.name, where, trashed, columns: [] });
  const count = total && (total[0]?.count ?? 0);
  const picked = picks.all ? Math.max(0, (count ?? 0) - picks.ids.length) : picks.ids.length;
  const title = word(kind.words);
  const item = objectMetadataItems.find(({ nameSingular }) => nameSingular === kind.name);

  // The buttons above go by what is picked, and a record that is opened goes through the list it came from.
  const rule = useAtomComponentStateCallbackState(contextStoreTargetedRecordsRuleComponentState);
  const number = useAtomComponentStateCallbackState(contextStoreNumberOfSelectedRecordsComponentState);
  useLayoutEffect(() => {
    store.set(rule, picks.all ? { mode: 'exclusion', excludedRecordIds: picks.ids } : { mode: 'selection', selectedRecordIds: picks.ids });
    store.set(number, picked);
  }, [store, rule, number, picks.all, picks.ids, picked]);
  const question = useMemo(() => JSON.stringify([where, trashed, view.id]), [where, trashed, view.id]);
  // Another question is another list, and what was picked in the one before is not picked in it.
  useEffect(() => () => store.set(picksIn(place), { all: false, ids: [] }), [store, place, question]);
  useLayoutEffect(() => {
    store.set(listHere, { place, kind, where, trashed, order, columns: view.columns, count: count ?? 0, view: `${place}:${kept.id}` });
    return () => store.set(listHere, null);
  }, [store, place, kind, where, trashed, order, view.columns, count, kept.id]);
  const [name, by] = [kept.name, view.looks === 'calendar' ? undefined : view.groups?.by];
  useEffect(() => store.set(cameFrom(kind.name), { kind: kind.name, where, order, name, by }), [store, kind.name, where, order, name, by]);

  const looks = view.looks === 'board' && view.groups ? <Board /> : view.looks === 'calendar' && view.groups ? <Calendar /> : <Table />;

  return (
    <>
      <PageTitle title={view.name ? viewName(view, kind.words) : title} />
      <SidePanelPageTitleSyncEffect pageTitle={title} />
      <PageCardLayout
        header={
          <PageCardHeader
            icon={item && <ObjectMetadataIcon objectMetadataItem={item} />}
            title={picked === 0 ? title : <Picked title={title} said={formatNumber(picked)} />}
            actionButton={
              <>
                <RecordIndexCommandMenu />
                {surface.type === 'main' && <SidePanelToggleButton />}
              </>
            }
          />
        }
        secondaryBar={<Bar count={count} />}
      >
        <div style={{ height: '100%', overflow: 'hidden', width: '100%' }}>{looks}</div>
      </PageCardLayout>
    </>
  );
};
