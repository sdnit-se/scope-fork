import { useAtomValue } from 'jotai';
import { type ComponentType, Suspense } from 'react';
import { ErrorBoundary } from 'react-error-boundary';
import { type Kind } from 'scope';
import { useIsMobile } from 'twenty-ui/utilities';

import { Cell } from '@/records/Cell';
import { handleAppError } from '@/error-handler/utils/handleAppError';
import { fieldOf, kindOf, kindsState } from '@/records/kinds';
import { BlockFrame } from '@/records/page/BlockFrame';
import { Failed } from '@/records/page/Failed';
import { FieldsBlock } from '@/records/page/FieldsBlock';
import {
  type Block as Kept,
  type FieldBlock,
  type FieldsBlock as Fields,
} from '@/records/page/layout';
import { LinkBlock, LinkedBlock } from '@/records/page/LinkedBlock';
import { Waiting } from '@/records/page/Waiting';
import { useWorkspaceSurface } from '@/ui/layout/hooks/useWorkspaceSurface';
import { areas } from '~/areas/all';
import { type BlockProps } from '~/areas/area';
import { word } from '~/areas/word';
import { soon } from '~/utils/soon';

const ProseBlock = soon(
  () => import('@/records/page/ProseBlock'),
  undefined,
  { isFirst: true },
);

const FROM_AREAS: Record<string, ComponentType<BlockProps>> = Object.assign(
  {},
  ...areas.map(({ blocks }) => blocks),
);

/** One field by itself, whatever it holds. */
const OneField = ({ kind, row, block }: BlockProps) => {
  const one = block as FieldBlock;
  const field = fieldOf(kind, one.field);
  if (field === undefined) return null;

  return field.type === 'links' ? (
    <LinkedBlock kind={kind} row={row} block={one} field={field} />
  ) : one.looks === 'cards' && field.type === 'link' ? (
    <LinkBlock kind={kind} row={row} block={one} field={field} />
  ) : one.looks === 'editor' ? (
    <ProseBlock kind={kind} row={row} block={one} />
  ) : (
    <Cell
      key={row.id}
      kind={kind}
      field={field}
      row={row}
      place={block.id}
      lines={100}
    />
  );
};

const OWN: Record<string, ComponentType<BlockProps>> = {
  fields: ({ kind, row, block }) => (
    <FieldsBlock kind={kind} row={row} block={block as Fields} />
  ),
  field: OneField,
};

export const hasBlock = (type: string) => type in OWN || type in FROM_AREAS;

/** What a block shows, where it is of other kinds than the record. A mail that somebody keeps from their own Gmail is a note. */
const SHOWS: Record<string, string[]> = {
  notes: ['note'],
  tasks: ['task'],
  mail: ['message', 'note'],
  files: ['file'],
};

/**
 * Whether there is anything to show in a block, for this reader and on this screen. The panel is as narrow as a phone. Whoever may not see
 * notes would read that there are none.
 */
export const useIsShown = (kind: Kind) => {
  const kinds = useAtomValue(kindsState);
  const isBeside = useWorkspaceSurface().type === 'side-panel';
  const isNarrow = useIsMobile() || isBeside;

  return (block: Kept) =>
    (block.only === undefined || (block.only === 'phone') === isNarrow) &&
    (SHOWS[block.type]?.some((name) => kindOf(kinds, name)) ?? true) &&
    (block.type === 'field'
      ? fieldOf(kind, (block as FieldBlock).field) !== undefined
      : hasBlock(block.type));
};

type FramedProps = BlockProps & {
  /** Whether it stands by itself, so that the tab's title is title enough. */
  isAlone: boolean;
};

/** A block of a page with its title. One that fails does not take the page with it. */
export const Block = ({ block, kind, row, isAlone, onBlock }: FramedProps) => {
  const Content = FROM_AREAS[block.type] ?? OWN[block.type];
  // What links to the record has more to do beside its title than to say what it is.
  const field = fieldOf(kind, (block as FieldBlock).field);
  const isLinked = field?.type === 'links';
  const title = block.title || (isLinked ? field.words : undefined);
  const isTitled = Boolean(title) && (!isAlone || isLinked);
  if (Content === undefined) return null;

  return (
    <BlockFrame
      name={block.type}
      title={isTitled ? word(title ?? '') : undefined}
    >
      <ErrorBoundary
        FallbackComponent={Failed}
        // Part of it may be fetched only now, and is gone when Scope has been released since. Then the page is loaded anew.
        onError={(error) => void handleAppError({ error })}
        resetKeys={[row.id, block]}
      >
        <Suspense fallback={<Waiting />}>
          <Content block={block} kind={kind} row={row} onBlock={onBlock} />
        </Suspense>
      </ErrorBoundary>
    </BlockFrame>
  );
};
