import { t } from '@lingui/core/macro';
import { useAtomValue } from 'jotai';
import { lazy, Suspense } from 'react';
import { type Kind } from 'scope';
import {
  IconArrowDown,
  IconArrowUp,
  IconChevronLeft,
  IconChevronRight,
  IconCopy,
  IconTrash,
} from 'twenty-ui/icon';
import { Button } from 'twenty-ui/primitives/input';

import { copyOf, moved, withBlock, withTab } from '@/records/arrange/changes';
import { TitleInput } from '@/records/arrange/TitleInput';
import { FieldsEditor } from '@/records/arrange/FieldsEditor';
import { fieldOf, kindOf, kindsState } from '@/records/kinds';
import { hasBlock } from '@/records/page/Block';
import {
  type Block,
  EVERY,
  type FieldBlock,
  type FieldsBlock,
  fieldsFor,
  groupsOf,
  type Layout,
} from '@/records/page/layout';
import { comesFrom, usualColumns } from '@/records/page/linked';
import { IconPicker } from '@/ui/input/components/IconPicker';
import {
  Pick,
  StyledPanel,
  StyledRow,
  Turn,
  Write,
} from '~/areas/dashboards/Panel';
import { word } from '~/areas/word';

const ChartSettings = lazy(() => import('~/areas/dashboards/ChartOnPage'));

/** What of a page somebody has pressed. */
export type Picked = { tab: string; block?: string };

/** The blocks that every kind can have beside its fields, by the words that they are known by. */
const TITLES: Record<string, string> = {
  timeline: 'Timeline',
  tasks: 'Tasks',
  notes: 'Notes',
  files: 'Files',
  mail: 'Emails',
  chart: 'Chart',
  text: 'Text',
  web: 'Web page',
};

type SettingsProps<T extends Block = Block> = {
  kind: Kind;
  block: T;
  onBlock: (next: Partial<T>) => void;
};

const FieldsSettings = ({
  kind,
  block,
  onBlock,
}: SettingsProps<FieldsBlock>) => {
  const { groups, more } = groupsOf(block, kind);
  const shown = groups.flatMap(({ fields }) => fields);

  return (
    <>
      <Pick
        label={t`Fields that do not show`}
        value={block.rest ?? 'more'}
        options={[
          { value: 'more', label: t`Stand under More` },
          { value: 'shown', label: t`Stand under More, but new ones show` },
          { value: 'none', label: t`Are not on the page` },
        ]}
        onPick={(rest = 'more') => onBlock({ rest })}
      />
      <FieldsEditor
        kind={kind}
        isTitled
        groups={groups}
        hidden={fieldsFor(kind).filter((name) => !shown.includes(name))}
        onChange={({ groups, hidden }) =>
          onBlock({
            groups,
            rest: block.rest ?? 'more',
            more: hidden.filter(
              (name) =>
                [...shown, ...more].includes(name) ||
                (block.rest !== 'none' && !EVERY.includes(name)),
            ),
          })
        }
      />
    </>
  );
};

const FieldSettings = ({ kind, block, onBlock }: SettingsProps<FieldBlock>) => {
  const kinds = useAtomValue(kindsState);
  const field = fieldOf(kind, block.field);
  const isMany = field?.type === 'links';
  const from = isMany ? comesFrom(kind, field) : undefined;
  const of = kindOf(kinds, from?.of ?? field?.links);
  const columns =
    block.columns?.map((column) => column.field) ??
    (of ? usualColumns(of, from?.by ?? '', isMany ? 6 : 10) : []);
  if (of === undefined) return null;

  return (
    <>
      <Pick
        label={t`Looks`}
        value={block.looks}
        none={isMany ? undefined : t`Its name`}
        options={[
          { value: 'cards' as const, label: isMany ? t`Cards` : t`Card` },
          ...(isMany ? [{ value: 'table' as const, label: t`Table` }] : []),
        ]}
        onPick={(looks) => onBlock({ looks })}
      />
      {block.looks !== undefined && (
        <FieldsEditor
          kind={of}
          groups={[{ fields: columns }]}
          hidden={fieldsFor(of).filter((name) => !columns.includes(name))}
          onChange={({ groups }) =>
            onBlock({
              columns: groups
                .flatMap(({ fields }) => fields)
                .map(
                  (name) =>
                    block.columns?.find((column) => column.field === name) ?? {
                      field: name,
                    },
                ),
            })
          }
        />
      )}
    </>
  );
};

/** What can be put on a page: what every kind has, what links to it, and its fields one by one. */
const useNewBlocks = (kind: Kind) => {
  const common = Object.keys(TITLES).filter(hasBlock);
  const name = (type: string) => word(TITLES[type]);

  return {
    options: [
      { value: 'fields', label: t`Group of fields` },
      ...common.map((type) => ({ value: type, label: name(type) })),
      ...[
        ...kind.fields.filter(
          ({ type }) => type === 'links' || type === 'prose',
        ),
        ...fieldsFor(kind).flatMap((one) => fieldOf(kind, one) ?? []),
      ].map((field) => ({
        value: `field:${field.name}`,
        label: word(field.words),
      })),
    ],
    make: (value: string): Omit<Block, 'id'> & { type: string } => {
      const [type, one] = value.split(':');
      const field = fieldOf(kind, one ?? '');

      return field === undefined
        ? {
            type,
            title: TITLES[type] ?? 'Fields',
            ...(type === 'chart' && {
              looks: 'number',
              ask: { kind: kind.name },
            }),
          }
        : {
            type: 'field',
            field: field.name,
            title: field.words,
            looks:
              field.type === 'links'
                ? 'table'
                : field.type === 'prose'
                  ? 'editor'
                  : field.type === 'link'
                    ? 'cards'
                    : undefined,
          };
    },
    valueOf: (block: Block) =>
      block.type === 'field'
        ? `field:${(block as FieldBlock).field}`
        : block.type,
  };
};

type ArrangeProps = {
  kind: Kind;
  layout: Layout;
  picked: Picked;
  onLayout: (next: Layout) => void;
  onPick: (picked: Picked) => void;
};

/** What stands beside a page while somebody arranges it: the block they pressed, or else its tab and what can be put on it. */
export const Arrange = ({
  kind,
  layout,
  picked,
  onLayout,
  onPick,
}: ArrangeProps) => {
  const blocks = useNewBlocks(kind);
  const { tabs } = layout;
  const at = Math.max(
    0,
    tabs.findIndex(({ id }) => id === picked.tab),
  );
  const tab = tabs[at];
  const place = tab.blocks.findIndex(({ id }) => id === picked.block);
  const block = tab.blocks[place];

  const change = (next: Partial<typeof tab>) =>
    onLayout(withTab(layout, tab.id, (was) => [{ ...was, ...next }]));
  const moveTab = (by: number) =>
    onLayout({ ...layout, tabs: moved(tabs, at, at + by) });

  if (block !== undefined) {
    const edit = (next: Partial<Block>) =>
      onLayout(withBlock(layout, block.id, (was) => [{ ...was, ...next }]));
    const settings = { kind, onBlock: edit };
    const move = (by: number) =>
      change({ blocks: moved(tab.blocks, place, place + by) });

    return (
      <StyledPanel aria-label={t`Settings of the block`}>
        <StyledRow>
          <Button
            size="sm"
            variant="ghost"
            startIcon={<IconChevronLeft />}
            onClick={() => onPick({ tab: tab.id })}
          >{t`The tab`}</Button>
          <span />
          <Button
            size="sm"
            variant="ghost"
            aria-label={t`Move up`}
            disabled={place === 0}
            startIcon={<IconArrowUp />}
            onClick={() => move(-1)}
          />
          <Button
            size="sm"
            variant="ghost"
            aria-label={t`Move down`}
            disabled={place === tab.blocks.length - 1}
            startIcon={<IconArrowDown />}
            onClick={() => move(1)}
          />
          <Button
            size="sm"
            variant="ghost"
            aria-label={t`Duplicate`}
            startIcon={<IconCopy />}
            onClick={() => {
              const copy = copyOf(block);
              onLayout(withBlock(layout, block.id, (was) => [was, copy]));
              onPick({ tab: tab.id, block: copy.id });
            }}
          />
          <Button
            size="sm"
            variant="ghost"
            color="danger"
            aria-label={t`Remove`}
            startIcon={<IconTrash />}
            onClick={() => {
              onLayout(withBlock(layout, block.id, () => []));
              onPick({ tab: tab.id });
            }}
          />
        </StyledRow>
        <TitleInput
          fullWidth
          label={t`Title`}
          aria-label={t`Title`}
          title={block.title}
          onTitle={(title) => edit({ title: title || undefined })}
        />
        <Pick
          label={t`Shows`}
          value={blocks.valueOf(block)}
          options={blocks.options}
          onPick={(value) =>
            value &&
            onLayout(
              withBlock(layout, block.id, ({ id, only }) => [
                { ...blocks.make(value), id, only },
              ]),
            )
          }
        />
        <Pick
          label={t`On`}
          value={block.only}
          none={t`Every screen`}
          options={[
            { value: 'screen', label: t`Large screens only` },
            { value: 'phone', label: t`Phones only` },
          ]}
          onPick={(only) => edit({ only })}
        />
        {tabs.length > 1 && (
          <Pick
            label={t`Tab`}
            value={tab.id}
            options={tabs.map(({ id, title }) => ({
              value: id,
              label: word(title),
            }))}
            onPick={(to) => {
              if (to === undefined || to === tab.id) return;
              onLayout(
                withTab(
                  withBlock(layout, block.id, () => []),
                  to,
                  (was) => [{ ...was, blocks: [...was.blocks, block] }],
                ),
              );
              onPick({ tab: to, block: block.id });
            }}
          />
        )}
        {block.type === 'fields' && (
          <FieldsSettings {...settings} block={block as FieldsBlock} />
        )}
        {block.type === 'field' && (
          <FieldSettings {...settings} block={block as FieldBlock} />
        )}
        {block.type === 'web' && (
          <Write
            label={t`Address`}
            type="url"
            value={block.address as string | undefined}
            onWrite={(address) => edit({ address })}
          />
        )}
        {block.type === 'chart' && (
          <Suspense fallback={null}>
            <ChartSettings block={block} onBlock={edit} />
          </Suspense>
        )}
        {block.type === 'text' && t`Write in the block itself.`}
      </StyledPanel>
    );
  }

  return (
    <StyledPanel aria-label={t`Settings of the tab`}>
      <h4>{t`This tab`}</h4>
      <StyledRow>
        <IconPicker
          selectedIconKey={tab.icon ?? undefined}
          onChange={({ iconKey }) => change({ icon: iconKey })}
        />
        <TitleInput
          fullWidth
          title={tab.title}
          onTitle={(title) => change({ title })}
        />
      </StyledRow>
      <StyledRow>
        <Button
          size="sm"
          aria-label={t`Move left`}
          disabled={at === 0}
          startIcon={<IconChevronLeft />}
          onClick={() => moveTab(-1)}
        />
        <Button
          size="sm"
          aria-label={t`Move right`}
          disabled={at === tabs.length - 1}
          startIcon={<IconChevronRight />}
          onClick={() => moveTab(1)}
        />
        <span />
        <Button
          size="sm"
          aria-label={t`Duplicate`}
          startIcon={<IconCopy />}
          onClick={() => {
            const copy = {
              ...tab,
              id: crypto.randomUUID(),
              blocks: tab.blocks.map(copyOf),
            };
            onLayout(withTab(layout, tab.id, (was) => [was, copy]));
            onPick({ tab: copy.id });
          }}
        />
        <Button
          size="sm"
          color="danger"
          aria-label={t`Remove`}
          disabled={tabs.length === 1}
          startIcon={<IconTrash />}
          onClick={() => {
            onLayout(withTab(layout, tab.id, () => []));
            onPick({ tab: tabs[at === 0 ? 1 : at - 1].id });
          }}
        />
      </StyledRow>
      {at === 0 && (
        <Turn
          on={layout.left !== false}
          onTurn={(on) => {
            const { left: _, ...rest } = layout;
            onLayout(on ? rest : { ...rest, left: false });
          }}
        >{t`Stands to the left of the others`}</Turn>
      )}
      <Turn
        on={layout.opens === tab.id}
        onTurn={(on) => onLayout({ ...layout, opens: on ? tab.id : undefined })}
      >{t`Is open first on a phone and in the panel`}</Turn>
      <Pick
        label={t`Put on it`}
        value={undefined}
        none={t`Pick a block`}
        options={blocks.options}
        onPick={(value) => {
          if (value === undefined) return;
          const made = {
            ...blocks.make(value),
            id: crypto.randomUUID(),
          } as Block;
          change({ blocks: [...tab.blocks, made] });
          onPick({ tab: tab.id, block: made.id });
        }}
      />
    </StyledPanel>
  );
};
