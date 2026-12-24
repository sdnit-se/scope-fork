import { useEffect } from 'react';

import { MAIN_CONTEXT_STORE_INSTANCE_ID } from '@/context-store/constants/MainContextStoreInstanceId';
import { useContextStoreInstanceId } from '@/context-store/hooks/useContextStoreInstanceId';
import { contextStoreCurrentObjectMetadataItemIdComponentState } from '@/context-store/states/contextStoreCurrentObjectMetadataItemIdComponentState';
import { contextStoreCurrentPageTypeComponentState } from '@/context-store/states/contextStoreCurrentPageTypeComponentState';
import { contextStoreCurrentViewIdComponentState } from '@/context-store/states/contextStoreCurrentViewIdComponentState';
import { contextStoreCurrentViewTypeComponentState } from '@/context-store/states/contextStoreCurrentViewTypeComponentState';
import { getPageType } from '@/context-store/utils/getPageType';
import { getViewType } from '@/context-store/utils/getViewType';
import { lastVisitedViewPerObjectMetadataItemState } from '@/navigation/states/lastVisitedViewPerObjectMetadataItemState';
import { isStandIn } from '@/start/arrangement';
import { useAtomComponentState } from '@/ui/utilities/state/jotai/hooks/useAtomComponentState';
import { useSetAtomComponentState } from '@/ui/utilities/state/jotai/hooks/useSetAtomComponentState';
import { useSetAtomState } from '@/ui/utilities/state/jotai/hooks/useSetAtomState';
import { type View } from '@/views/types/View';

type RouteContextStoreProviderEffectProps = {
  view?: View;
  kind?: string;
  isRecordIndexPage: boolean;
  isRecordShowPage: boolean;
  isStandalonePage: boolean;
  isSettingsPage: boolean;
};

export const RouteContextStoreProviderEffect = ({
  view,
  kind,
  isRecordIndexPage,
  isRecordShowPage,
  isStandalonePage,
  isSettingsPage,
}: RouteContextStoreProviderEffectProps) => {
  const isMainSurface =
    useContextStoreInstanceId() === MAIN_CONTEXT_STORE_INSTANCE_ID;

  const viewId = view?.id;
  const setLastVisitedView = useSetAtomState(
    lastVisitedViewPerObjectMetadataItemState,
  );

  const [contextStoreCurrentViewId, setContextStoreCurrentViewId] =
    useAtomComponentState(contextStoreCurrentViewIdComponentState);

  const [contextStoreCurrentViewType, setContextStoreCurrentViewType] =
    useAtomComponentState(contextStoreCurrentViewTypeComponentState);

  const [contextStoreCurrentPageType, setContextStoreCurrentPageType] =
    useAtomComponentState(contextStoreCurrentPageTypeComponentState);

  const setContextStoreCurrentObjectMetadataItemId = useSetAtomComponentState(
    contextStoreCurrentObjectMetadataItemIdComponentState,
  );

  useEffect(() => {
    setContextStoreCurrentObjectMetadataItemId(kind);
  }, [kind, setContextStoreCurrentObjectMetadataItemId]);

  useEffect(() => {
    // The menu leads each kind to the view that was open last. One in the side panel does not count.
    if (!isMainSurface || !kind || !viewId || isStandIn(viewId)) return;
    setLastVisitedView((last) =>
      last?.[kind] === viewId ? last : { ...last, [kind]: viewId },
    );
  }, [isMainSurface, kind, viewId, setLastVisitedView]);

  useEffect(() => {
    if (isSettingsPage) {
      setContextStoreCurrentViewId(undefined);
      return;
    }

    if (contextStoreCurrentViewId !== viewId) {
      setContextStoreCurrentViewId(viewId);
    }
  }, [
    contextStoreCurrentViewId,
    isSettingsPage,
    setContextStoreCurrentViewId,
    viewId,
  ]);

  useEffect(() => {
    const viewType = getViewType({
      isRecordIndexPage,
      view,
    });

    if (contextStoreCurrentViewType !== viewType) {
      setContextStoreCurrentViewType(viewType);
    }
  }, [
    contextStoreCurrentViewType,
    setContextStoreCurrentViewType,
    view,
    isRecordIndexPage,
  ]);

  useEffect(() => {
    const pageType = getPageType({
      isSettingsPage,
      isRecordShowPage,
      isRecordIndexPage,
      isStandalonePage,
    });

    if (contextStoreCurrentPageType !== pageType) {
      setContextStoreCurrentPageType(pageType);
    }
  }, [
    contextStoreCurrentPageType,
    setContextStoreCurrentPageType,
    isSettingsPage,
    isRecordShowPage,
    isRecordIndexPage,
    isStandalonePage,
  ]);

  return null;
};
