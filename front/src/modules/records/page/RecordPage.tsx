import { styled } from '@linaria/react';
import { useMemo } from 'react';
import { type Kind } from 'scope';
import { useAtomValue } from 'jotai';
import { useIcons } from 'twenty-ui/icon';
import { themeCssVariables } from 'twenty-ui/theme';
import { useIsMobile } from 'twenty-ui/utilities';

import { MadeAt, Who } from '@/records/page/Who';
import { kindsState } from '@/records/kinds';
import { Block, useIsShown } from '@/records/page/Block';
import { layoutOf, seenBy, type Tab, usual } from '@/records/page/layout';
import { useRows } from '@/records/seen';
import { type Row } from '@/records/values';
import { useWorkspaceSurface } from '@/ui/layout/hooks/useWorkspaceSurface';
import { TabList } from '@/ui/layout/tab-list/components/TabList';
import { activeTabIdComponentState } from '@/ui/layout/tab-list/states/activeTabIdComponentState';
import { ScrollWrapper } from '@/ui/utilities/scroll/components/ScrollWrapper';
import { useAtomComponentStateValue } from '@/ui/utilities/state/jotai/hooks/useAtomComponentStateValue';
import { word } from '~/areas/word';

const LEFT = 348;

const StyledPage = styled.div`
  background: ${themeCssVariables.background.primary};
  display: flex;
  flex-direction: column;
  height: 100%;
  min-height: 0;
  width: 100%;

  @media print {
    display: block;
    height: auto;
  }
`;

const StyledBar = styled.div<{ hasLeft: boolean }>`
  align-items: stretch;
  background: ${themeCssVariables.background.secondary};
  box-shadow: inset 0 -1px 0 ${themeCssVariables.border.color.light};
  box-sizing: border-box;
  display: grid;
  flex-shrink: 0;
  grid-template-columns: ${({ hasLeft }) =>
    hasLeft ? `${LEFT}px minmax(0, 1fr)` : 'minmax(0, 1fr) auto'};
  height: 40px;
  width: 100%;
`;

const StyledWho = styled.div<{ hasLeft: boolean }>`
  align-items: center;
  border-right: ${({ hasLeft }) =>
    hasLeft ? `1px solid ${themeCssVariables.border.color.medium}` : 'none'};
  box-sizing: border-box;
  display: flex;
  gap: ${themeCssVariables.spacing[2]};
  justify-content: space-between;
  min-width: 0;
  padding: 0 ${themeCssVariables.spacing[2]} 0 ${themeCssVariables.spacing[3]};
`;

const StyledBody = styled.div<{ hasLeft: boolean }>`
  display: grid;
  flex: 1;
  grid-template-columns: ${({ hasLeft }) =>
    hasLeft ? `${LEFT}px minmax(0, 1fr)` : 'minmax(0, 1fr)'};
  grid-template-rows: minmax(0, 1fr);
  min-height: 0;

  @media print {
    display: block;
  }
`;

const StyledLeft = styled.div`
  --record-card-background-color: ${themeCssVariables.background.secondary};

  background: var(--record-card-background-color);
  border-right: 1px solid ${themeCssVariables.border.color.medium};
  box-sizing: border-box;
  min-height: 0;
`;

const StyledMain = styled.div`
  display: flex;
  flex-direction: column;
  min-height: 0;
  min-width: 0;
`;

const StyledRest = styled.div`
  flex: 1;
  min-height: 0;
`;

const StyledBlocks = styled.div<{ isDivided: boolean }>`
  display: flex;
  flex-direction: column;
  min-height: 100%;

  > *:not(:last-child) {
    border-bottom: ${({ isDivided }) =>
      isDivided ? `1px solid ${themeCssVariables.border.color.light}` : 'none'};
  }

  /* Room for the menu that floats at the bottom of a phone. */
  @media (max-width: 768px) {
    padding-bottom: ${themeCssVariables.spacing[20]};
  }
`;

type BlocksProps = { tab: Tab; kind: Kind; row: Row; isNarrow: boolean };

const Blocks = ({ tab, kind, row, isNarrow }: BlocksProps) => (
  <StyledBlocks isDivided={isNarrow}>
    {tab.blocks.map((block) => (
      <Block
        key={block.id}
        block={block}
        kind={kind}
        row={row}
        isAlone={tab.blocks.length === 1 && !isNarrow}
      />
    ))}
  </StyledBlocks>
);

/** How the company has arranged the page of a kind, or how it is when nobody has. */
export const useLayout = (kind: Kind) => {
  const kinds = useAtomValue(kindsState);
  const { rows, sorry } = useRows('page', {
    fields: ['name', 'layout'],
    where: {
      all: [
        { field: 'sort', is: 'record' },
        { field: 'kind', is: kind.name },
      ],
    },
    order: ['made_at'],
    limit: 1,
  });
  const page = rows?.[0];
  const isKnown =
    page !== undefined || rows !== undefined || sorry !== undefined;

  return {
    page,
    layout: useMemo(
      () =>
        isKnown ? (layoutOf(page?.layout) ?? usual(kind, kinds)) : undefined,
      [isKnown, page?.layout, kind, kinds],
    ),
  };
};

type RecordPageProps = {
  kind: Kind;
  row: Row;
  /** For a page that says itself at the top whose it is. */
  isNameHidden?: boolean;
};

/** Everything about one record, under its name: what stands to the left all the time, and the rest in tabs. */
export const RecordPage = ({ kind, row, isNameHidden }: RecordPageProps) => {
  const { getIcon } = useIcons();
  const isMobile = useIsMobile();
  const isBeside = useWorkspaceSurface().type === 'side-panel';
  const isNarrow = isMobile || isBeside;
  const isShown = useIsShown(kind);
  const { layout } = useLayout(kind);
  const tabList = `record-page-${kind.name}-${row.id}${isBeside ? '-beside' : ''}`;
  const active = useAtomComponentStateValue(activeTabIdComponentState, tabList);

  if (layout === undefined) return null;
  const { tabs, opens } = seenBy(layout, isShown);
  const [left, ...others] = tabs;
  const hasLeft = !isNarrow && others.length > 0;
  const listed = hasLeft ? others : tabs;
  const open =
    listed.find(({ id }) => id === active) ??
    listed.find(({ id }) => isNarrow && id === opens) ??
    listed[0];
  const hasBar = !isNarrow && !isNameHidden;

  const list = listed.length > 1 && (
    <TabList
      aria-label={word(kind.single ?? kind.words)}
      componentInstanceId={tabList}
      defaultActiveTabId={isNarrow ? opens : undefined}
      tabs={listed.map(({ id, title, icon }) => ({
        id,
        title: word(title),
        Icon: icon ? getIcon(icon) : undefined,
      }))}
    />
  );

  return (
    <StyledPage data-record-show-page-body="">
      {hasBar && (
        <StyledBar hasLeft={hasLeft}>
          <StyledWho hasLeft={hasLeft}>
            <Who kind={kind} row={row} />
          </StyledWho>
          {hasLeft ? (
            <div>{list}</div>
          ) : (
            <StyledWho hasLeft={false}>
              <MadeAt row={row} />
            </StyledWho>
          )}
        </StyledBar>
      )}
      <StyledBody hasLeft={hasLeft}>
        {hasLeft && left && (
          <StyledLeft>
            <ScrollWrapper
              componentInstanceId={`${tabList}-left`}
              defaultEnableXScroll={false}
            >
              <Blocks tab={left} kind={kind} row={row} isNarrow />
            </ScrollWrapper>
          </StyledLeft>
        )}
        <StyledMain>
          {!(hasBar && hasLeft) && list}
          <StyledRest>
            {open !== undefined && (
              <ScrollWrapper
                key={open.id}
                componentInstanceId={`${tabList}-${open.id}`}
                defaultEnableXScroll={false}
              >
                <Blocks tab={open} kind={kind} row={row} isNarrow={isNarrow} />
              </ScrollWrapper>
            )}
          </StyledRest>
        </StyledMain>
      </StyledBody>
    </StyledPage>
  );
};
