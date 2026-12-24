import { styled } from '@linaria/react';
import { type ReactNode } from 'react';
import { Navigate } from 'react-router-dom';
import { type Kind, type Linked } from 'scope';
import { AppPath } from 'twenty-shared/types';
import { getAppPath } from 'twenty-shared/utils';

import { RecordPageSidePanelCommandMenu } from '@/command-menu-item/components/RecordPageSidePanelCommandMenu';
import { RecordPageSidePanelPinnedCommandMenuItems } from '@/command-menu-item/components/RecordPageSidePanelPinnedCommandMenuItems';
import { RecordShowCommandMenu } from '@/command-menu-item/components/RecordShowCommandMenu';
import { CommandMenuComponentInstanceContext } from '@/command-menu/states/contexts/CommandMenuComponentInstanceContext';
import { isLayoutCustomizationModeEnabledState } from '@/layout-customization/states/isLayoutCustomizationModeEnabledState';
import { RecordComponentInstanceContextsWrapper } from '@/object-record/components/RecordComponentInstanceContextsWrapper';
import { RecordShowContainerContextStoreTargetedRecordsEffect } from '@/object-record/record-show/components/RecordShowContainerContextStoreTargetedRecordsEffect';
import { computeRecordShowComponentInstanceId } from '@/object-record/record-show/utils/computeRecordShowComponentInstanceId';
import { useKind } from '@/records/kinds';
import { Breadcrumb } from '@/records/page/Breadcrumb';
import { RecordPage } from '@/records/page/RecordPage';
import { Trashed } from '@/records/page/Trashed';
import { Who } from '@/records/page/Who';
import { useRow } from '@/records/seen';
import { nameOf, type Row } from '@/records/values';
import { SidePanelToggleButton } from '@/side-panel/components/SidePanelToggleButton';
import { useWorkspaceSurface } from '@/ui/layout/hooks/useWorkspaceSurface';
import { useWorkspaceSurfaceScopedComponentInstanceId } from '@/ui/layout/hooks/useWorkspaceSurfaceScopedComponentInstanceId';
import { PageCardHeader } from '@/ui/layout/page/components/PageCardHeader';
import { PageCardLayout } from '@/ui/layout/page/components/PageCardLayout';
import { WorkspaceRouteUnavailable } from '@/ui/layout/page/components/WorkspaceRouteUnavailable';
import { SidePanelFooter } from '@/ui/layout/side-panel/components/SidePanelFooter';
import { PageTitle } from '@/ui/utilities/page-title/components/PageTitle';
import { useAtomStateValue } from '@/ui/utilities/state/jotai/hooks/useAtomStateValue';
import { word } from '~/areas/word';

const StyledPage = styled.div`
  display: flex;
  flex: 1;
  flex-direction: column;
  min-height: 0;
  overflow: hidden;
  width: 100%;
`;

/** What a page may say otherwise than the page of any record. */
type Own = {
  /** Buttons beside those of every record. */
  buttons?: ReactNode;
  /** What stands under the name instead of the page that the company has arranged. */
  children?: (record: { kind: Kind; row: Row }) => ReactNode;
};

type FrameProps = { kind: Kind; row: Row } & Own;

const Frame = ({ kind, row, buttons, children }: FrameProps) => {
  const isBeside = useWorkspaceSurface().type === 'side-panel';
  const isArranging = useAtomStateValue(isLayoutCustomizationModeEnabledState);
  const instanceId = useWorkspaceSurfaceScopedComponentInstanceId(
    computeRecordShowComponentInstanceId(row.id),
  );
  const single = word(kind.single ?? kind.words);
  const name = nameOf(kind, row).trim();

  return (
    <RecordComponentInstanceContextsWrapper componentInstanceId={instanceId}>
      <CommandMenuComponentInstanceContext.Provider value={{ instanceId }}>
        <RecordShowContainerContextStoreTargetedRecordsEffect
          recordId={row.id}
        />
        <PageTitle title={name ? `${name} - ${single}` : single} />
        <PageCardLayout
          header={
            isBeside ? (
              <PageCardHeader title={<Who kind={kind} row={row} isBeside />} />
            ) : (
              <PageCardHeader
                breadcrumb={<Breadcrumb kind={kind} row={row} />}
                actionButton={
                  <>
                    <RecordShowCommandMenu />
                    {buttons}
                    {!isArranging && <SidePanelToggleButton />}
                  </>
                }
              />
            )
          }
        >
          <StyledPage>
            {Boolean(row.trashed_at) && <Trashed kind={kind} row={row} />}
            {children?.({ kind, row }) ?? <RecordPage kind={kind} row={row} />}
            {isBeside && (
              <SidePanelFooter
                actions={[
                  <RecordPageSidePanelCommandMenu key="options" />,
                  <RecordPageSidePanelPinnedCommandMenuItems key="pinned" />,
                ]}
              />
            )}
          </StyledPage>
        </PageCardLayout>
      </CommandMenuComponentInstanceContext.Provider>
    </RecordComponentInstanceContextsWrapper>
  );
};

type RecordFrameProps = { kindName: string; id: string } & Own;

/** A record by its kind and id, as a page or in the panel beside a list. It is read and stays true for as long as it is open. */
export const RecordFrame = ({ kindName, id, ...own }: RecordFrameProps) => {
  const kind = useKind(kindName);
  const { row, sorry } = useRow(
    kindName,
    id,
    (kind?.fields ?? [])
      .filter(({ type }) => type !== 'secret')
      .map(({ name }) => name),
  );

  if (kind === undefined || row === null || (row === undefined && sorry)) {
    return <WorkspaceRouteUnavailable />;
  }

  // An address in a mail or in Slack leads to what the record is now.
  const merged = row?.trashed_at
    ? (row.merged_into as Linked | null | undefined)
    : undefined;
  if (merged) {
    return (
      <Navigate
        replace
        to={getAppPath(AppPath.RecordShowPage, {
          objectNameSingular: kindName,
          objectRecordId: merged.id,
        })}
      />
    );
  }

  return row && <Frame key={id} kind={kind} row={row} {...own} />;
};
