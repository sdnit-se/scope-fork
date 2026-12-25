import { styled } from '@linaria/react';
import { t } from '@lingui/core/macro';
import { useStore } from 'jotai';
import { lazy, Suspense, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { type Kind } from 'scope';
import { LightButton, LightIconButton } from 'twenty-ui/components/input';
import { IconPencil, IconPlus, useIcons } from 'twenty-ui/icon';
import { themeCssVariables } from 'twenty-ui/theme';
import { useIsMobile } from 'twenty-ui/utilities';

import { offerText } from '@/activities/writeOnIn';
import { isLayoutCustomizationModeEnabledState } from '@/layout-customization/states/isLayoutCustomizationModeEnabledState';
import { type Picked } from '@/records/arrange/Arrange';
import { moved, withTab } from '@/records/arrange/changes';
import { MadeAt, Who } from '@/records/page/Who';
import { Block, hasBlock, useIsShown } from '@/records/page/Block';
import { type Layout, seenBy, type Tab } from '@/records/page/layout';
import { fieldOf } from '@/records/kinds';
import { draftsState, pageKey, tabsOf, useLayout } from '@/records/page/pages';
import { isWrittenApart, type Row } from '@/records/values';
import { DraggableItem } from '@/ui/layout/draggable-list/components/DraggableItem';
import { DraggableList } from '@/ui/layout/draggable-list/components/DraggableList';
import { useWorkspaceSurface } from '@/ui/layout/hooks/useWorkspaceSurface';
import { TabList } from '@/ui/layout/tab-list/components/TabList';
import { activeTabIdComponentState } from '@/ui/layout/tab-list/states/activeTabIdComponentState';
import { ScrollWrapper } from '@/ui/utilities/scroll/components/ScrollWrapper';
import { useAtomComponentState } from '@/ui/utilities/state/jotai/hooks/useAtomComponentState';
import { useAtomStateValue } from '@/ui/utilities/state/jotai/hooks/useAtomStateValue';
import { word } from '~/areas/word';

const Arrange = lazy(() =>
  import('@/records/arrange/Arrange').then(({ Arrange: panel }) => ({
    default: panel,
  })),
);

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

const StyledBody = styled.div<{ hasLeft: boolean; isArranging: boolean }>`
  display: grid;
  flex: 1;
  grid-template-columns: ${({ hasLeft, isArranging }) =>
    `${hasLeft ? `${LEFT}px ` : ''}minmax(0, 1fr)${isArranging ? ' 320px' : ''}`};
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

/* Blocks that are being arranged are pressed and dragged, and what is in them waits. */
const StyledArranged = styled.div<{ isPicked: boolean; mayWrite: boolean }>`
  background: ${themeCssVariables.background.primary};
  border-radius: ${themeCssVariables.border.radius.md};
  cursor: pointer;
  margin: ${themeCssVariables.spacing[2]};
  min-height: ${themeCssVariables.spacing[12]};
  outline: 1px solid
    ${({ isPicked }) =>
      isPicked
        ? themeCssVariables.color.blue
        : themeCssVariables.border.color.medium};

  > * {
    pointer-events: ${({ mayWrite }) => (mayWrite ? 'auto' : 'none')};
  }
`;

const StyledUnseen = styled.div`
  color: ${themeCssVariables.font.color.light};
  padding: ${themeCssVariables.spacing[4]};
`;

type ArrangedProps = {
  tab: Tab;
  kind: Kind;
  row: Row;
  picked: string | undefined;
  onTab: (next: Tab) => void;
  onPick: (block: string) => void;
};

/** The blocks of a tab while somebody arranges it. */
const Arranged = ({ tab, kind, row, picked, onTab, onPick }: ArrangedProps) => (
  <DraggableList
    onDragEnd={({ source, destination }) =>
      destination &&
      onTab({
        ...tab,
        blocks: moved(tab.blocks, source.index, destination.index),
      })
    }
    draggableItems={tab.blocks.map((block, at) => (
      <DraggableItem
        key={block.id}
        draggableId={block.id}
        index={at}
        itemComponent={
          <StyledArranged
            isPicked={block.id === picked}
            mayWrite={block.id === picked && block.type === 'text'}
            onClick={() => onPick(block.id)}
          >
            {hasBlock(block.type) ? (
              <Block
                block={block}
                kind={kind}
                row={row}
                isAlone={false}
                onBlock={(next) =>
                  onTab({
                    ...tab,
                    blocks: tab.blocks.with(at, { ...block, ...next }),
                  })
                }
              />
            ) : (
              <StyledUnseen>{word(block.title ?? block.type)}</StyledUnseen>
            )}
          </StyledArranged>
        }
      />
    ))}
  />
);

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

type RecordPageProps = {
  kind: Kind;
  row: Row;
  /** For a page that says itself at the top whose it is. */
  isNameHidden?: boolean;
};

/** Everything about one record, under its name: what stands to the left all the time, and the rest in tabs. */
export const RecordPage = ({ kind, row, isNameHidden }: RecordPageProps) => {
  const { getIcon } = useIcons();
  const store = useStore();
  const navigate = useNavigate();
  const isMobile = useIsMobile();
  const isBeside = useWorkspaceSurface().type === 'side-panel';
  const isNarrow = isMobile || isBeside;
  const isShown = useIsShown(kind);
  const isArranging =
    useAtomStateValue(isLayoutCustomizationModeEnabledState) && !isNarrow;
  const layout = useLayout(kind);
  const [picked, setPicked] = useState<Picked>();
  const tabList = tabsOf(kind.name, row.id, isBeside);
  const [active, setActive] = useAtomComponentState(
    activeTabIdComponentState,
    tabList,
  );

  const { tabs, opens } = isArranging ? layout : seenBy(layout, isShown);
  const [left, ...others] = tabs;
  const hasLeft = !isNarrow && others.length > 0 && layout.left !== false;
  const listed = hasLeft ? others : tabs;
  const open =
    listed.find(({ id }) => id === active) ??
    listed.find(({ id }) => isNarrow && id === opens) ??
    listed[0];
  const hasBar = !isNarrow && !isNameHidden;

  const arrange = (next: Layout) =>
    store.set(draftsState, (was) => ({
      ...was,
      [pageKey('record', kind.name)]: next,
    }));
  // A tab has an address of its own, which says which one is open.
  const show = (tab: string) => {
    setActive(tab);
    void navigate({ hash: tab }, { replace: true });
  };
  const text = listed.find(({ blocks }) =>
    blocks.some((block) => {
      const field = fieldOf(kind, String(block.field));

      return field !== undefined && isWrittenApart(kind, field);
    }),
  )?.id;
  useEffect(
    () => (text ? offerText(row.id, () => show(text)) : undefined),
    // Only which tab it is and whose decides what it opens.
    // oxlint-disable-next-line react-hooks/exhaustive-deps
    [text, row.id],
  );
  const pick = (next: Picked) => {
    setPicked(next);
    if (listed.some(({ id }) => id === next.tab)) show(next.tab);
  };
  const addTab = () => {
    const id = crypto.randomUUID();
    arrange({
      ...layout,
      tabs: [...tabs, { id, title: t`New tab`, blocks: [] }],
    });
    setPicked({ tab: id });
    show(id);
  };

  const list = (listed.length > 1 || isArranging) && (
    <TabList
      aria-label={word(kind.single ?? kind.words)}
      componentInstanceId={tabList}
      defaultActiveTabId={isNarrow ? opens : undefined}
      onClickTab={isArranging ? (tab) => pick({ tab }) : undefined}
      rightComponent={
        isArranging && (
          <LightIconButton aria-label={t`New tab`} onClick={addTab}>
            <IconPlus />
          </LightIconButton>
        )
      }
      tabs={listed.map(({ id, title, icon }) => ({
        id,
        title: word(title),
        Icon: icon ? getIcon(icon) : undefined,
      }))}
    />
  );
  const blocks = (tab: Tab, isLeft: boolean) =>
    isArranging ? (
      <Arranged
        tab={tab}
        kind={kind}
        row={row}
        picked={picked?.block}
        onTab={(next) => arrange(withTab(layout, tab.id, () => [next]))}
        onPick={(block) => pick({ tab: tab.id, block })}
      />
    ) : (
      <Blocks tab={tab} kind={kind} row={row} isNarrow={isLeft || isNarrow} />
    );

  return (
    <StyledPage data-record-show-page-body="" data-page-of={row.id}>
      {hasBar && (
        <StyledBar hasLeft={hasLeft}>
          <StyledWho hasLeft={hasLeft}>
            <Who kind={kind} row={row} />
            {isArranging && hasLeft && (
              <LightButton
                startIcon={<IconPencil />}
                onClick={() => pick({ tab: left.id })}
              >
                {word(left.title)}
              </LightButton>
            )}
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
      <StyledBody hasLeft={hasLeft} isArranging={isArranging}>
        {hasLeft && left && (
          <StyledLeft>
            <ScrollWrapper
              componentInstanceId={`${tabList}-left`}
              defaultEnableXScroll={false}
            >
              {blocks(left, true)}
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
                {blocks(open, false)}
              </ScrollWrapper>
            )}
          </StyledRest>
        </StyledMain>
        {isArranging && (
          <Suspense fallback={null}>
            <Arrange
              kind={kind}
              layout={layout}
              picked={picked ?? { tab: open?.id ?? '' }}
              onLayout={arrange}
              onPick={pick}
            />
          </Suspense>
        )}
      </StyledBody>
    </StyledPage>
  );
};
