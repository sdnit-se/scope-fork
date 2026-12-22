import { isString } from '@sniptt/guards';
import { useContext, useEffect, useState } from 'react';
import { FieldMetadataType } from 'twenty-shared/types';
import { isDefined } from 'twenty-shared/utils';

import { OBJECT_RECORD_OPERATION_BROWSER_EVENT_NAME } from '@/browser-event/constants/ObjectRecordOperationBrowserEventName';
import { type ObjectRecordOperationBrowserEventDetail } from '@/browser-event/types/ObjectRecordOperationBrowserEventDetail';
import { dateLocaleState } from '@/localization/states/dateLocaleState';
import { useObjectMetadataItems } from '@/object-metadata/hooks/useObjectMetadataItems';
import { type EnrichedObjectMetadataItem } from '@/object-metadata/types/EnrichedObjectMetadataItem';
import { type FieldMetadataItem } from '@/object-metadata/types/FieldMetadataItem';
import { formatDateString } from '@/object-record/record-field/ui/utils/formatDateString';
import { formatDateTimeString } from '@/object-record/record-field/ui/utils/formatDateTimeString';
import { getTargetObjectMetadataIdsFromField } from '@/object-record/record-field/ui/utils/junction/getTargetObjectMetadataIdsFromField';
import { resolveJunctionConfig } from '@/object-record/record-field/ui/utils/junction/resolveJunctionConfig';
import { type ScopeListRow } from '@/scope-list/types/ScopeListRow';
import { buildScopeListCell } from '@/scope-list/utils/buildScopeListCell';
import { callScope, ScopeForbiddenError } from '@/scope-list/utils/callScope';
import {
  findAllScopeRecords,
  MOST_ANSWERS_PER_LIST,
  ScopeListTooLargeError,
} from '@/scope-list/utils/findAllScopeRecords';
import { mergeScopeListChanges } from '@/scope-list/utils/mergeScopeListChanges';
import { useAtomStateValue } from '@/ui/utilities/state/jotai/hooks/useAtomStateValue';
import { UserContext } from '@/users/contexts/UserContext';
import { type Filter, type FoundRecords } from '~/generated/scope';

const POLL_INTERVAL_IN_MS = 5_000;
const RELATION_POLL_INTERVAL_IN_MS = 60_000;
const POLL_OVERLAP_IN_MS = 10_000;
const ROWS_PER_POLL = 2000;
const ROWS_IN_FIRST_ANSWER = 100;

export type ScopeListRowsState =
  | { status: 'loading' }
  | { status: 'failed'; request: string }
  | {
      status: 'loaded';
      rows: ScopeListRow[];
      revision: number;
      isComplete: boolean;
      filterKey: string;
    };

const LOADING: ScopeListRowsState = { status: 'loading' };

export const useScopeListRows = ({
  objectMetadataItem,
  fieldMetadataItems,
  extraFields = [],
  filters,
  isSorted = false,
}: {
  objectMetadataItem: EnrichedObjectMetadataItem;
  fieldMetadataItems: FieldMetadataItem[];
  extraFields?: FieldMetadataItem[];
  filters: Filter[];
  isSorted?: boolean;
}): ScopeListRowsState => {
  const { dateFormat, timeFormat, timeZone } = useContext(UserContext);
  const { objectMetadataItems } = useObjectMetadataItems();
  const { localeCatalog } = useAtomStateValue(dateLocaleState);
  const [state, setState] = useState<ScopeListRowsState>(LOADING);

  const drawn = new Set(fieldMetadataItems.map((field) => field.name));
  const fieldNames = [...drawn].join(',');
  const hidden = extraFields
    .map((field) => field.name)
    .filter((name) => !drawn.has(name))
    .join(',');
  const filterKey = `${objectMetadataItem.nameSingular}:${JSON.stringify(filters)}`;
  const request = `${filterKey}:${fieldNames}:${hidden}`;
  const current =
    state.status === 'loaded' && state.filterKey !== filterKey
      ? LOADING
      : state;
  const hasRows = current.status === 'loaded' && current.rows.length > 0;
  const hasFailed = state.status === 'failed' && state.request === request;

  useEffect(() => {
    if (hasFailed) {
      return;
    }

    const controller = new AbortController();
    const { signal } = controller;
    const object = objectMetadataItem.nameSingular;

    const viewFields = objectMetadataItem.fields.filter(
      (field) =>
        drawn.has(field.name) || hidden.split(',').includes(field.name),
    );
    const fields = [
      ...new Set([...viewFields.map((field) => field.name), 'updatedAt']),
    ];
    const relatedObjectIds = new Set(
      viewFields.flatMap((field) => {
        if (!isDefined(field.relation)) {
          return [];
        }

        const junctionConfig = resolveJunctionConfig({
          settings: field.settings,
          relationObjectMetadataId: field.relation.targetObjectMetadata.id,
          relationTargetFieldMetadataId: field.relation.targetFieldMetadata.id,
          sourceObjectMetadataId: objectMetadataItem.id,
          objectMetadataItems,
        });

        return [
          field.relation.targetObjectMetadata.id,
          ...(junctionConfig?.targetFields ?? []).flatMap(
            getTargetObjectMetadataIdsFromField,
          ),
        ];
      }),
    );

    const formatDate = (
      isoDate: string,
      fieldMetadataItem: FieldMetadataItem,
    ) => {
      const format =
        fieldMetadataItem.type === FieldMetadataType.DATE
          ? formatDateString
          : formatDateTimeString;

      return format({
        value: isoDate,
        timeZone,
        dateFormat,
        timeFormat,
        dateFieldSettings: fieldMetadataItem.settings ?? undefined,
        localeCatalog,
      });
    };

    const toRow = (record: FoundRecords['rows'][number]): ScopeListRow => {
      readById.set(record.id, JSON.stringify(record));

      const cells = viewFields.map(
        (fieldMetadataItem) =>
          [
            fieldMetadataItem.name,
            buildScopeListCell({
              value: record[fieldMetadataItem.name],
              fieldMetadataItem,
              formatDate,
            }),
          ] as const,
      );

      return {
        id: record.id,
        updatedAt: isString(record.updatedAt) ? record.updatedAt : '',
        cellByFieldName: Object.fromEntries(cells),
        searchText: cells
          .filter(([name]) => drawn.has(name))
          .map(([, cell]) => cell.text)
          .join(' ')
          .toLocaleLowerCase(),
      };
    };

    let rows: ScopeListRow[] = [];
    let loaded = false;
    const readById = new Map<string, string>();
    const knownUpdatedAtById = new Map<string, string>();
    let since = new Date(0).toISOString();
    let relatedSince = since;
    let timer: number | undefined;
    let isPolling = true;
    let isReloadDue = false;
    let isPollDue = false;

    const show = (nextRows: ScopeListRow[], isComplete = true) => {
      if (
        loaded &&
        nextRows.length === rows.length &&
        nextRows.every((row, index) => row === rows[index])
      ) {
        return;
      }

      rows = nextRows;
      loaded = isComplete;
      nextRows.forEach((row) => knownUpdatedAtById.set(row.id, row.updatedAt));
      setState((previous) => ({
        status: 'loaded',
        rows: nextRows,
        isComplete,
        filterKey,
        revision:
          previous.status === 'loaded'
            ? previous.revision + Number(previous.isComplete)
            : 0,
      }));
    };

    const load = async (relatedFrom?: string) => {
      const { rows: records, asOf } = await findAllScopeRecords(
        { object, fields, filters, short: true, relatedSince: relatedFrom },
        signal,
        MOST_ANSWERS_PER_LIST,
      );
      relatedSince = asOf;
      if (isDefined(relatedFrom) && records.length === 0) return;

      const heldRowById = new Map(rows.map((row) => [row.id, row]));
      const refreshed = records.map((record) => {
        const heldRow = heldRowById.get(record.id);

        return isDefined(heldRow) &&
          readById.get(record.id) === JSON.stringify(record)
          ? heldRow
          : toRow(record);
      });
      if (isDefined(relatedFrom)) {
        const byId = new Map(refreshed.map((row) => [row.id, row]));
        show(rows.map((row) => byId.get(row.id) ?? row));
      } else {
        show(refreshed);
        since = asOf;
      }
    };

    const poll = async () => {
      if (isReloadDue) {
        isReloadDue = false;

        return load().catch((error) => {
          isReloadDue = true;
          throw error;
        });
      }

      const from = new Date(
        Date.parse(since) - POLL_OVERLAP_IN_MS,
      ).toISOString();
      const changedSince = {
        field: 'updatedAt',
        operand: 'IS_AFTER',
        value: from,
      };

      const changes = await findAllScopeRecords(
        {
          object,
          fields: ['updatedAt'],
          filters: [changedSince],
          deletedSince: from,
        },
        signal,
      );

      if (changes.deleted?.length === ROWS_PER_POLL) {
        return load();
      }

      const changed = changes.rows.filter(
        (change) => knownUpdatedAtById.get(change.id) !== change.updatedAt,
      );
      const changedIds = new Set(changed.map((change) => change.id));
      const heldIds = new Set(rows.map((row) => row.id));
      const deletedIds = new Set(
        (changes.deleted ?? []).filter((id) => heldIds.has(id)),
      );

      const found =
        changedIds.size === 0
          ? undefined
          : await callScope(
              'records.find',
              {
                object,
                fields,
                filters: [...filters, changedSince],
                limit: ROWS_PER_POLL,
                short: true,
              },
              signal,
            );

      const merged = isDefined(found?.next)
        ? 'reload'
        : mergeScopeListChanges({
            rows,
            changedIds,
            deletedIds,
            changedRecords: (found?.rows ?? []).filter((record) =>
              changedIds.has(record.id),
            ),
            toRow,
          });

      if (merged === 'reload') {
        await load();
      } else {
        since = changes.asOf;
        show(merged);
      }

      changed.forEach(
        (change) =>
          isString(change.updatedAt) &&
          knownUpdatedAtById.set(change.id, change.updatedAt),
      );

      if (
        relatedObjectIds.size > 0 &&
        Date.parse(since) - Date.parse(relatedSince) >=
          RELATION_POLL_INTERVAL_IN_MS
      ) {
        await load(
          new Date(Date.parse(relatedSince) - POLL_OVERLAP_IN_MS).toISOString(),
        );
      }
    };

    const pollNow = () => {
      if (
        isPolling ||
        signal.aborted ||
        document.visibilityState !== 'visible'
      ) {
        return;
      }

      isPolling = true;
      isPollDue = false;
      window.clearTimeout(timer);

      poll()
        .then(
          () => (isReloadDue || isPollDue ? 0 : POLL_INTERVAL_IN_MS),
          (error) => {
            if (
              !(error instanceof ScopeListTooLargeError) &&
              !(error instanceof ScopeForbiddenError)
            ) {
              return POLL_INTERVAL_IN_MS;
            }

            if (!signal.aborted) {
              setState({ status: 'failed', request });
            }
          },
        )
        .then((delay) => {
          isPolling = false;

          if (isDefined(delay) && !signal.aborted) {
            timer = window.setTimeout(pollNow, delay);
          }
        });
    };

    const pollOnOwnEdit = (event: Event) => {
      const { detail } =
        event as CustomEvent<ObjectRecordOperationBrowserEventDetail>;

      if (relatedObjectIds.has(detail.objectMetadataItem.id)) {
        isReloadDue = true;
      }

      if (
        isReloadDue ||
        detail.objectMetadataItem.id === objectMetadataItem.id
      ) {
        isPollDue = true;
        pollNow();
      }
    };

    document.addEventListener('visibilitychange', pollNow);
    window.addEventListener('focus', pollNow);
    window.addEventListener(
      OBJECT_RECORD_OPERATION_BROWSER_EVENT_NAME,
      pollOnOwnEdit,
    );

    const loadFirst = async () => {
      const { asOf } = await findAllScopeRecords(
        { object, fields, filters, short: true },
        signal,
        MOST_ANSWERS_PER_LIST,
        {
          firstLimit: ROWS_IN_FIRST_ANSWER,
          onAnswer: (records, isLast) =>
            show([...rows, ...records.map(toRow)], isLast),
        },
      );
      since = asOf;
      relatedSince = asOf;
    };

    (isSorted || hasRows ? load() : loadFirst())
      .then(() => {
        isPolling = false;
        timer = window.setTimeout(pollNow, isPollDue ? 0 : POLL_INTERVAL_IN_MS);
      })
      .catch(() => !signal.aborted && setState({ status: 'failed', request }));

    return () => {
      controller.abort();
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', pollNow);
      window.removeEventListener('focus', pollNow);
      window.removeEventListener(
        OBJECT_RECORD_OPERATION_BROWSER_EVENT_NAME,
        pollOnOwnEdit,
      );
    };
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, [
    objectMetadataItem,
    objectMetadataItems,
    fieldNames,
    filters,
    filterKey,
    request,
    hasFailed,
    dateFormat,
    timeFormat,
    timeZone,
    localeCatalog,
  ]);

  return current.status === 'failed' && !hasFailed ? LOADING : current;
};
