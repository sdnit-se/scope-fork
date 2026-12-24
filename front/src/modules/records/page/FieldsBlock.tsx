import { styled } from '@linaria/react';
import { t } from '@lingui/core/macro';
import { useAtom } from 'jotai';
import { atomWithStorage } from 'jotai/utils';
import { type ReactNode } from 'react';
import { type Kind } from 'scope';
import { Collapsible } from 'twenty-ui/primitives/layout';
import { IconChevronDown } from 'twenty-ui/icon';
import { themeCssVariables, useTheme } from 'twenty-ui/theme';

import { FieldDescriptionTooltipProvider } from '@/object-record/record-field/ui/components/FieldDescriptionTooltipProvider';
import { Cell } from '@/records/Cell';
import { fieldOf } from '@/records/kinds';
import { type FieldsBlock as Block, groupsOf } from '@/records/page/layout';
import { isEmpty, isWritten, type Row } from '@/records/values';
import { word } from '~/areas/word';

/** What a reader has folded and unfolded, by block and group. It stays so on the next record. */
const foldedState = atomWithStorage<Record<string, boolean>>(
  'record-page-folded',
  {},
);

const StyledGroup = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${themeCssVariables.spacing[2]};

  &:not(:last-child) {
    padding-bottom: ${themeCssVariables.spacing[3]};
  }
`;

const StyledTitle = styled.button`
  align-items: center;
  background: none;
  border: none;
  color: ${themeCssVariables.font.color.tertiary};
  cursor: pointer;
  display: flex;
  font-family: inherit;
  font-size: inherit;
  font-weight: ${themeCssVariables.font.weight.medium};
  height: 24px;
  justify-content: space-between;
  padding: 0;
  width: 100%;
`;

const StyledArrow = styled.span<{ isOpen: boolean }>`
  display: flex;
  transform: ${({ isOpen }) => (isOpen ? 'rotate(180deg)' : 'none')};
  transition: transform
    calc(${themeCssVariables.animation.duration.normal} * 1s) ease;
`;

type FoldProps = {
  name: string;
  title: string;
  isOpenAtFirst?: boolean;
  children: ReactNode;
};

const Fold = ({ name, title, isOpenAtFirst = true, children }: FoldProps) => {
  const theme = useTheme();
  const [folded, setFolded] = useAtom(foldedState);
  const isOpen = !(folded[name] ?? !isOpenAtFirst);

  return (
    <div>
      <StyledTitle
        type="button"
        aria-expanded={isOpen}
        onClick={() => setFolded({ ...folded, [name]: isOpen })}
      >
        {title}
        <StyledArrow isOpen={isOpen}>
          <IconChevronDown
            size={theme.icon.size.md}
            stroke={theme.icon.stroke.sm}
          />
        </StyledArrow>
      </StyledTitle>
      <Collapsible.Root open={isOpen}>
        <Collapsible.Panel>{children}</Collapsible.Panel>
      </Collapsible.Root>
    </div>
  );
};

type FieldsBlockProps = { block: Block; kind: Kind; row: Row };

/** The fields of a record in the groups that the company has put them in. */
export const FieldsBlock = ({ block, kind, row }: FieldsBlockProps) => {
  const { groups: all, more: rest } = groupsOf(block, kind);
  // What only Scope fills in says nothing until it has, and nobody could write there.
  const isVain = (name: string) => {
    const field = fieldOf(kind, name);

    return (
      field !== undefined && isEmpty(field, row) && !isWritten(kind, field)
    );
  };
  const groups = all
    .map((group) => ({
      ...group,
      fields: group.fields.filter((name) => !isVain(name)),
    }))
    .filter(({ fields }) => fields.length > 0);
  const more = [...all.flatMap(({ fields }) => fields.filter(isVain)), ...rest];
  const cells = (names: string[]) => (
    <StyledGroup>
      {names.map((name) => {
        const field = fieldOf(kind, name);

        return (
          field && (
            <Cell
              key={`${row.id}.${name}`}
              kind={kind}
              field={field}
              row={row}
              place={block.id}
              isNamed
            />
          )
        );
      })}
    </StyledGroup>
  );

  return (
    <FieldDescriptionTooltipProvider>
      {groups.map(({ title, fields }, at) =>
        title && groups.length > 1 ? (
          <Fold key={at} name={`${block.id}.${title}`} title={word(title)}>
            {cells(fields)}
          </Fold>
        ) : (
          <div key={at}>{cells(fields)}</div>
        ),
      )}
      {more.length > 0 && (
        <Fold
          name={`${block.id}.more`}
          title={t`More (${more.length})`}
          isOpenAtFirst={false}
        >
          {cells(more)}
        </Fold>
      )}
    </FieldDescriptionTooltipProvider>
  );
};
