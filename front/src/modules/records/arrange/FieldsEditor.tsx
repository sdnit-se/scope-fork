import { styled } from '@linaria/react';
import { t } from '@lingui/core/macro';
import { type Kind } from 'scope';
import { LightIconButton } from 'twenty-ui/components/input';
import { IconEye, IconEyeOff, IconPlus, IconTrash } from 'twenty-ui/icon';
import { Button } from 'twenty-ui/primitives/input';
import { themeCssVariables } from 'twenty-ui/theme';

import { FieldIcon } from '@/lists/Fields';
import {
  type Group,
  groupsIn,
  type Line,
  linesOf,
  moved,
} from '@/records/arrange/changes';
import { fieldOf } from '@/records/kinds';
import { DraggableItem } from '@/ui/layout/draggable-list/components/DraggableItem';
import { DraggableList } from '@/ui/layout/draggable-list/components/DraggableList';
import { DraggableListRow } from '@/ui/layout/draggable-list/components/DraggableListRow';
import { TextInput } from '@/ui/input/components/TextInput';
import { word } from '~/areas/word';

const StyledTitle = styled.div`
  align-items: center;
  color: ${themeCssVariables.font.color.light};
  display: flex;
  font-size: ${themeCssVariables.font.size.xs};
  font-weight: ${themeCssVariables.font.weight.semiBold};
  gap: ${themeCssVariables.spacing[1]};
  padding: ${themeCssVariables.spacing[2]} 0 ${themeCssVariables.spacing[1]};
`;

type FieldsEditorProps = {
  kind: Kind;
  groups: Group[];
  hidden: string[];
  /** Whether the fields can stand in several groups, each with a title. */
  isTitled?: boolean;
  onChange: (next: { groups: Group[]; hidden: string[] }) => void;
};

/** Which fields show, in which order and under which titles. All of it is dragged, and the eye shows and hides. */
export const FieldsEditor = ({
  kind,
  groups,
  hidden,
  isTitled = false,
  onChange,
}: FieldsEditorProps) => {
  const lines = linesOf(groups, hidden, isTitled);
  const divide = lines.findIndex(({ id }) => id === 'hides');
  const change = (next: Line[]) => onChange(groupsIn(next));

  const show = (line: Line, at: number) => {
    if ('hides' in line) return <StyledTitle>{t`Hidden fields`}</StyledTitle>;
    if ('title' in line) {
      return (
        <StyledTitle>
          <TextInput
            sizeVariant="sm"
            fullWidth
            aria-label={t`Name of the group`}
            placeholder={t`Group without a name`}
            value={word(line.title)}
            onChange={(title) => change(lines.with(at, { ...line, title }))}
          />
          {groups.length > 1 && (
            <LightIconButton
              aria-label={t`Remove the group`}
              onClick={() => change(lines.toSpliced(at, 1))}
            >
              <IconTrash />
            </LightIconButton>
          )}
        </StyledTitle>
      );
    }
    const field = fieldOf(kind, line.field);
    const words = word(field?.words ?? line.field);
    const isShown = at < divide;
    const turn = () =>
      change(moved(lines, at, isShown ? divide : Math.max(0, divide)));

    return (
      <DraggableListRow
        startIcon={field && <FieldIcon field={field} />}
        isMuted={!isShown}
        actionsVisibility="always"
        dragHandleVisibility="hover"
        actions={
          <LightIconButton
            aria-label={isShown ? t`Hide ${words}` : t`Show ${words}`}
            onClick={(event) => {
              event.stopPropagation();
              turn();
            }}
          >
            {isShown ? <IconEye /> : <IconEyeOff />}
          </LightIconButton>
        }
      >
        {words}
      </DraggableListRow>
    );
  };

  return (
    <div>
      <DraggableList
        onDragEnd={({ source, destination }) =>
          destination && change(moved(lines, source.index, destination.index))
        }
        draggableItems={lines.map((line, at) => (
          <DraggableItem
            key={line.id}
            draggableId={line.id}
            index={at}
            isDragDisabled={'hides' in line}
            itemComponent={show(line, at)}
          />
        ))}
      />
      {isTitled && (
        <Button
          size="sm"
          variant="ghost"
          startIcon={<IconPlus />}
          onClick={() =>
            change(lines.toSpliced(divide, 0, { id: 'new', title: '' }))
          }
        >{t`New group`}</Button>
      )}
    </div>
  );
};
