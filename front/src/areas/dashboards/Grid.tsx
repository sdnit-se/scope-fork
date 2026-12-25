import { styled } from '@linaria/react';
import { t } from '@lingui/core/macro';
import { type ReactNode } from 'react';
import ReactGridLayout, {
  useContainerWidth,
  verticalCompactor,
} from 'react-grid-layout';
// The corner and the edges that a block is made larger by have no size without it.
import 'react-grid-layout/css/styles.css';
import { IconGripVertical } from 'twenty-ui/icon';
import { MOBILE_VIEWPORT, themeCssVariables } from 'twenty-ui/theme';

import { type At, type Block, COLUMNS } from '~/areas/dashboards/layout';

const ROW = 55;
const GAP = 8;

const StyledGrid = styled.div`
  box-sizing: border-box;
  display: grid;
  gap: ${GAP}px;
  grid-auto-rows: ${ROW}px;
  grid-template-columns: repeat(${COLUMNS}, minmax(0, 1fr));
  padding: ${GAP}px;

  @media (max-width: ${MOBILE_VIEWPORT}px) {
    grid-template-columns: minmax(0, 1fr);

    > * {
      grid-column: auto !important;
      grid-row-start: auto !important;
    }
  }

  @media print {
    > * {
      break-inside: avoid;
    }
  }
`;

const StyledArranging = styled.div`
  box-sizing: border-box;
  padding: ${GAP}px;
  user-select: none;

  .react-grid-placeholder {
    background: ${themeCssVariables.color.blue7} !important;
    border-radius: ${themeCssVariables.border.radius.md};
  }

  [data-picked='true'] {
    border-color: ${themeCssVariables.color.blue};
  }
`;

const StyledCard = styled.section`
  background: ${themeCssVariables.background.secondary};
  border: 1px solid ${themeCssVariables.border.color.light};
  border-radius: ${themeCssVariables.border.radius.md};
  box-sizing: border-box;
  container: block / size;
  height: 100%;
  min-width: 0;
  position: relative;
`;

const StyledInner = styled.div`
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  gap: ${themeCssVariables.spacing[2]};
  height: 100%;
  padding: ${themeCssVariables.spacing[2]};

  header {
    align-items: center;
    color: ${themeCssVariables.font.color.primary};
    display: flex;
    flex-shrink: 0;
    font-weight: ${themeCssVariables.font.weight.medium};
    gap: ${themeCssVariables.spacing[1]};
    min-height: 24px;
  }

  header h3 {
    flex: 1;
    font: inherit;
    margin: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  > div {
    flex: 1;
    min-height: 0;
    min-width: 0;
    padding: ${themeCssVariables.spacing[2]};
  }

  /* On one row a figure stands beside its title. */
  @container block (max-height: 72px) {
    &:has(h2) {
      align-items: center;
      flex-direction: row;
    }

    &:has(h2) header {
      flex: 1;
      min-width: 0;
    }

    &:has(h2) > div {
      flex: 0 1 auto;
      padding: 0 ${themeCssVariables.spacing[2]};
    }
  }
`;

type GridProps = {
  blocks: Block[];
  show: (block: Block) => ReactNode;
  /** Set while somebody arranges the tab. */
  arranging?: {
    picked?: string;
    onPick: (id: string) => void;
    onPlace: (places: Record<string, At>) => void;
  };
};

const Card = ({
  block,
  handle,
  picked,
  children,
}: {
  block: Block;
  handle?: ReactNode;
  picked?: boolean;
  children: ReactNode;
}) => (
  <StyledCard data-picked={picked} aria-label={block.title}>
    <StyledInner>
      {(block.type !== 'text' || handle) && (
        <header>
          {handle}
          <h3 title={block.title}>{block.type !== 'text' && block.title}</h3>
        </header>
      )}
      <div>{children}</div>
    </StyledInner>
  </StyledCard>
);

const Arranging = ({
  blocks,
  show,
  arranging: { picked, onPick, onPlace },
}: Required<GridProps>) => {
  const { width, containerRef, mounted } = useContainerWidth();

  return (
    <StyledArranging>
      <div ref={containerRef}>
        {mounted && (
          <ReactGridLayout
            width={width}
            layout={blocks.map(({ id, at }) => ({
              i: id,
              x: at.column,
              y: at.row,
              w: at.columns,
              h: at.rows,
            }))}
            gridConfig={{
              cols: COLUMNS,
              rowHeight: ROW,
              margin: [GAP, GAP],
              containerPadding: [0, 0],
            }}
            compactor={verticalCompactor}
            dragConfig={{ enabled: true, handle: '[data-handle]' }}
            resizeConfig={{ enabled: true, handles: ['se', 'e', 's'] }}
            onLayoutChange={(places) =>
              onPlace(
                Object.fromEntries(
                  places.map(({ i, x, y, w, h }) => [
                    i,
                    { row: y, column: x, rows: h, columns: w },
                  ]),
                ),
              )
            }
          >
            {blocks.map((block) => (
              <div key={block.id} onClickCapture={() => onPick(block.id)}>
                <Card
                  block={block}
                  picked={picked === block.id}
                  handle={
                    <IconGripVertical
                      data-handle
                      size={16}
                      aria-label={t`Move`}
                      style={{ cursor: 'grab' }}
                    />
                  }
                >
                  {show(block)}
                </Card>
              </div>
            ))}
          </ReactGridLayout>
        )}
      </div>
    </StyledArranging>
  );
};

/** The blocks of a tab where they stand. On a phone they stand under each other. */
export const Grid = ({ blocks, show, arranging }: GridProps) =>
  arranging ? (
    <Arranging blocks={blocks} show={show} arranging={arranging} />
  ) : (
    <StyledGrid>
      {[...blocks]
        .sort((a, b) => a.at.row - b.at.row || a.at.column - b.at.column)
        .map((block) => {
          const { row, column, rows, columns } = block.at;

          return (
            <div
              key={block.id}
              style={{
                gridRow: `${row + 1} / span ${rows}`,
                gridColumn: `${column + 1} / span ${columns}`,
              }}
            >
              <Card block={block}>{show(block)}</Card>
            </div>
          );
        })}
    </StyledGrid>
  );
