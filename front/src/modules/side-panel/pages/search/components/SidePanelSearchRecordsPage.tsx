import { Face } from '@/file/components/Face';
import { useCloseCommandMenu } from '@/command-menu-item/hooks/useCloseCommandMenu';
import { CommandMenuItem } from '@/command-menu/components/CommandMenuItem';
import { SIDE_PANEL_FOCUS_ID } from '@/side-panel/constants/SidePanelFocusId';
import { SidePanelGroup } from '@/side-panel/components/SidePanelGroup';
import { SidePanelList } from '@/side-panel/components/SidePanelList';
import { useOpenRecordInSidePanel } from '@/side-panel/hooks/useOpenRecordInSidePanel';
import { SidePanelSearchRecordPreviewCard } from '@/side-panel/pages/search/components/SidePanelSearchRecordPreviewCard';
import { SIDE_PANEL_SEARCH_RECORD_PREVIEW_WIDTH } from '@/side-panel/pages/search/constants/SidePanelSearchRecordPreviewWidth';
import { useSearch } from '@/side-panel/pages/search/hooks/useSearch';
import { kindOf, kindsState } from '@/records/kinds';
import { shapeOf } from '@/records/values';
import { sidePanelSearchState } from '@/side-panel/states/sidePanelSearchState';
import { sidePanelSearchObjectFilterState } from '@/side-panel/states/sidePanelSearchObjectFilterState';
import { useAtomStateValue } from '@/ui/utilities/state/jotai/hooks/useAtomStateValue';
import { useAtomValue } from 'jotai';
import { word } from '~/areas/word';
import { useSidePanelSearchRecordPreviewItem } from '@/side-panel/pages/search/hooks/useSidePanelSearchRecordPreviewItem';
import { useHotkeysOnFocusedElement } from '@/ui/utilities/hotkey/hooks/useHotkeysOnFocusedElement';
import { SelectableListItem } from '@/ui/layout/selectable-list/components/SelectableListItem';
import { useIsMobile } from 'twenty-ui/utilities';
import { css } from '@linaria/core';
import { useLingui } from '@lingui/react/macro';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { type Hit } from 'scope';
import { Key } from 'ts-key-enum';
import { AppPath, CoreObjectNameSingular } from 'twenty-shared/types';
import { getAppPath, isDefined } from 'twenty-shared/utils';
import { Tooltip } from 'twenty-ui/primitives/surfaces';
import { themeCssVariables } from 'twenty-ui/theme';

// The card brings its own surface, so the tooltip only contributes the shadow.
const previewTooltipClass = css`
  background: transparent;
  border-radius: ${themeCssVariables.border.radius.md};
  box-shadow: ${themeCssVariables.boxShadow.strong};
  padding: 0;
`;

/** Hears Enter while there is no line that does. */
const EnterAhead = ({ onEnter }: { onEnter: () => void }) => {
  useHotkeysOnFocusedElement({
    keys: Key.Enter,
    callback: onEnter,
    focusId: SIDE_PANEL_FOCUS_ID,
    dependencies: [onEnter],
  });

  return null;
};

export const SidePanelSearchRecordsPage = () => {
  const { t } = useLingui();
  const words = useAtomStateValue(sidePanelSearchState);
  const { hits, isLooking, sorry } = useSearch(
    words,
    useAtomStateValue(sidePanelSearchObjectFilterState),
  );
  const kinds = useAtomValue(kindsState);
  const { openRecordInSidePanel } = useOpenRecordInSidePanel();
  const { closeCommandMenu } = useCloseCommandMenu();
  const navigate = useNavigate();
  const isMobile = useIsMobile();

  const selectableItemIds = useMemo(() => hits.map(({ id }) => id), [hits]);

  const previewAnchorRef = useRef<HTMLDivElement>(null);

  const previewedItem = useSidePanelSearchRecordPreviewItem(hits);

  const open = ({ id, kind }: Hit) => {
    if (kind === 'task' || kind === 'note') {
      openRecordInSidePanel({
        recordId: id,
        objectNameSingular: kind as CoreObjectNameSingular,
      });
    } else {
      closeCommandMenu();
      navigate(
        getAppPath(AppPath.RecordShowPage, {
          objectNameSingular: kind,
          objectRecordId: id,
        }),
      );
    }
  };

  // What stands there until the answer comes is for other words. Whoever has typed a name and pressed Enter by then means the first of those that
  // it finds.
  const [entered, setEntered] = useState<string>();
  useEffect(() => {
    if (entered === undefined || (entered === words && isLooking)) return;
    setEntered(undefined);
    if (entered === words && hits[0]) open(hits[0]);
  });

  const shouldDisplayPreview = !isMobile && isDefined(previewedItem);

  return (
    <>
      {isLooking && hits.length === 0 && (
        <EnterAhead onEnter={() => setEntered(words)} />
      )}
      <SidePanelList
        selectableItemIds={selectableItemIds}
        loading={isLooking && hits.length === 0}
        noResults={hits.length === 0}
      >
        {sorry && <SidePanelGroup heading={word(sorry)}>{null}</SidePanelGroup>}
        {hits.length > 0 && (
          <SidePanelGroup heading={t`Results`}>
            {hits.map((item) => {
              const handleClick = () => open(item);

              return (
                <SelectableListItem
                  key={item.id}
                  itemId={item.id}
                  onEnter={() =>
                    isLooking ? setEntered(words) : handleClick()
                  }
                >
                  <div
                    ref={
                      previewedItem?.id === item.id
                        ? previewAnchorRef
                        : undefined
                    }
                  >
                    <CommandMenuItem
                      id={item.id}
                      label={item.name}
                      description={word(
                        kindOf(kinds, item.kind)?.single ?? item.kind,
                      )}
                      onClick={handleClick}
                      LeftComponent={
                        <Face
                          shape={shapeOf(item.kind)}
                          colorSeed={item.id}
                          name={item.name}
                        />
                      }
                    />
                  </div>
                </SelectableListItem>
              );
            })}
          </SidePanelGroup>
        )}
      </SidePanelList>

      {shouldDisplayPreview && (
        <Tooltip.Root key={previewedItem.id} open>
          <Tooltip.Portal>
            <Tooltip.Positioner
              anchor={previewAnchorRef}
              side="left"
              align="start"
              sideOffset={16}
            >
              <Tooltip.Popup
                maxWidth={SIDE_PANEL_SEARCH_RECORD_PREVIEW_WIDTH}
                className={previewTooltipClass}
              >
                <SidePanelSearchRecordPreviewCard
                  key={previewedItem.id}
                  hit={previewedItem}
                />
              </Tooltip.Popup>
            </Tooltip.Positioner>
          </Tooltip.Portal>
        </Tooltip.Root>
      )}
    </>
  );
};
