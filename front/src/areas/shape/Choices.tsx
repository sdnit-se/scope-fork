import { styled } from '@linaria/react';
import { useLingui } from '@lingui/react/macro';
import { useState } from 'react';
import { type Choice } from 'scope';
import { LightButton, LightIconButton } from 'twenty-ui/components/input';
import { Dropdown } from 'twenty-ui/components/navigation';
import {
  IconApi,
  IconArchive,
  IconArchiveOff,
  IconCheck,
  IconDotsVertical,
  IconGripVertical,
  IconPencil,
  IconPlus,
  IconTrash,
  IconX,
} from 'twenty-ui/icon';
import { ColorSample } from 'twenty-ui/primitives/data-display';
import { Card } from 'twenty-ui/primitives/surfaces';
import {
  MAIN_COLOR_NAMES,
  type ThemeColor,
  themeCssVariables,
  useTheme,
} from 'twenty-ui/theme';

import { SettingsTextInput } from '@/ui/input/components/SettingsTextInput';
import { TextArea } from '@/ui/input/components/TextArea';
import { useColorLabels } from '@/ui/input/hooks/useColorLabels';
import { DraggableItem } from '@/ui/layout/draggable-list/components/DraggableItem';
import { DraggableList } from '@/ui/layout/draggable-list/components/DraggableList';
import { DropdownContent } from '@/ui/layout/dropdown/components/DropdownContent';
import { DropdownRoot } from '@/ui/layout/dropdown/components/DropdownRoot';
import { word } from '~/areas/word';
import { moveArrayItem } from '~/utils/array/moveArrayItem';

const StyledHead = styled.div`
  align-items: center;
  color: ${themeCssVariables.font.color.light};
  display: flex;
  font-size: ${themeCssVariables.font.size.xs};
  font-weight: ${themeCssVariables.font.weight.semiBold};
  justify-content: space-between;
`;

const StyledRow = styled.div<{ retired: boolean }>`
  align-items: center;
  display: flex;
  gap: ${themeCssVariables.spacing[2]};
  opacity: ${({ retired }) => (retired ? 0.5 : 1)};
  padding: ${themeCssVariables.spacing['1.5']} 0;
`;

const StyledColor = styled.span`
  align-items: center;
  cursor: pointer;
  display: flex;
  padding: ${themeCssVariables.spacing[1]};
`;

const StyledInput = styled.div`
  flex: 1;

  & input {
    height: ${themeCssVariables.spacing[6]};
  }
`;

const StyledFooter = styled(Card.Footer)`
  background-color: ${themeCssVariables.background.secondary};
  padding: ${themeCssVariables.spacing[1]};
`;

/** A choice while somebody writes. `key` stays the same when its words change, and `is` is empty until it is saved. */
export type Written = Choice & {
  key: string;
  words: string;
  /** As the server has them, which is in English when nobody at the company has reworded them. */
  before?: string;
};

export const written = (choices: Choice[] | null): Written[] =>
  (choices ?? []).map((one) => ({
    ...one,
    key: one.is,
    words: word(one.words ?? one.is),
    before: one.words ?? one.is,
  }));

const fresh = (words: string, among: Written[]): Written => ({
  key: crypto.randomUUID(),
  is: '',
  words,
  color: MAIN_COLOR_NAMES[among.length % MAIN_COLOR_NAMES.length],
});

const same = (a: string, b: string) =>
  a.trim().toLowerCase() === b.trim().toLowerCase();

/**
 * The choices that a list means, a line for each, `now` that they are these and stood as `began` when somebody began to write in it. One that
 * is there already stays the same one, whatever its capitals. So does the only one whose words are others, or its records would lose it. Of
 * several at once, and of a line that was empty in between, nobody can say what it was, so what goes is named when it is saved.
 */
export const pasted = (
  text: string,
  now: Written[],
  began: Written[],
): Written[] => {
  const all = text
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line !== '');
  const lines = all.filter(
    (line, at) => all.findIndex((one) => same(one, line)) === at,
  );
  const called = (among: Written[], line: string) =>
    among.find(({ words }) => same(words, line));
  const found = lines.map((line) => called(now, line));
  const free = (one: Written | undefined) =>
    found.some((other) => other && other.key === one?.key) ? undefined : one;
  lines.forEach((line, at) => (found[at] ??= free(called(began, line))));
  const at = found.indexOf(undefined);
  const isOnly = at >= 0 && at === found.lastIndexOf(undefined);
  if (isOnly && lines.length === now.length) found[at] = free(now[at]);

  return lines.map((line, nr) => ({
    ...(found[nr] ?? {
      ...fresh(line, now),
      color: MAIN_COLOR_NAMES[nr % MAIN_COLOR_NAMES.length],
    }),
    words: line,
  }));
};

/** The choices as the server keeps them. A new one gets its permanent value here, from its first words. */
export const kept = (all: Written[]): Choice[] => {
  const taken = new Set(all.map(({ is }) => is));
  return all
    .filter(({ words }) => words.trim() !== '')
    .map(({ key: _, words, before, ...one }) => {
      let is = one.is;
      if (!is) {
        const plain =
          words
            .normalize('NFKD')
            .replace(/\p{M}/gu, '')
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, '_')
            .replace(/^_+|_+$/g, '')
            .slice(0, 60) || 'choice';
        is = plain;
        for (let n = 2; taken.has(is); n++) is = `${plain}_${n}`;
        taken.add(is);
      }
      const same = before !== undefined && word(before) === words.trim();
      return { ...one, is, words: same ? before : words.trim() };
    });
};

type ChoicesProps = {
  value: Written[];
  onChange: (next: Written[]) => void;
  /** Whether several can be the usual ones. */
  several: boolean;
  disabled?: boolean;
};

export const Choices = ({ value, onChange, several, disabled }: ChoicesProps) => {
  const { t } = useLingui();
  const theme = useTheme();
  const colors = useColorLabels();
  const [text, setText] = useState<string>();
  const [began, setBegan] = useState(value);
  const [withValues, setWithValues] = useState(false);

  const set = (key: string, change: Partial<Written>) =>
    onChange(value.map((one) => (one.key === key ? { ...one, ...change } : one)));
  const add = () => onChange([...value, fresh('', value)]);

  return (
    <>
      <Card.Content>
        <StyledHead>
          {t`Options`}
          {!disabled && (
            <DropdownRoot dropdownId="choices" type="menu">
              <Dropdown.Trigger
                render={
                  <LightIconButton emphasis="subtle" aria-label={t`More options`}>
                    <IconDotsVertical />
                  </LightIconButton>
                }
              />
              <DropdownContent align="end">
                <Dropdown.Section>
                  <Dropdown.ActionItem
                    startIcon={<IconPencil />}
                    onClick={() => {
                      setBegan(value);
                      setText(
                        text === undefined
                          ? value.map(({ words }) => words).join('\n')
                          : undefined,
                      );
                    }}
                  >
                    {text === undefined ? t`Bulk edit` : t`Single edit`}
                  </Dropdown.ActionItem>
                  <Dropdown.ActionItem
                    startIcon={<IconApi />}
                    onClick={() => setWithValues(!withValues)}
                  >
                    {withValues ? t`Hide API values` : t`Show API values`}
                  </Dropdown.ActionItem>
                  <Dropdown.ActionItem
                    color="danger"
                    startIcon={<IconTrash />}
                    onClick={() => onChange([])}
                  >{t`Remove all`}</Dropdown.ActionItem>
                </Dropdown.Section>
              </DropdownContent>
            </DropdownRoot>
          )}
        </StyledHead>
        {text !== undefined ? (
          <TextArea
            textAreaId="choices-in-bulk"
            label={t`Enter one option per line. Each line will become a new option.`}
            placeholder={t`Enter one option per line`}
            value={text}
            onChange={(next) => {
              setText(next);
              onChange(pasted(next, value, began));
            }}
            minRows={5}
            maxRows={15}
          />
        ) : (
          <DraggableList
            onDragEnd={({ source, destination }) =>
              destination &&
              !disabled &&
              onChange(
                moveArrayItem(value, {
                  fromIndex: source.index,
                  toIndex: destination.index,
                }),
              )
            }
            draggableItems={value.map((one, index) => (
              <DraggableItem
                key={one.key}
                draggableId={one.key}
                index={index}
                isDragDisabled={disabled}
                itemComponent={
                  <StyledRow retired={one.retired === true}>
                    <IconGripVertical
                      size={theme.icon.size.md}
                      stroke={theme.icon.stroke.sm}
                      color={theme.font.color.extraLight}
                    />
                    <DropdownRoot dropdownId={`color-${one.key}`} type="picker">
                      <Dropdown.Trigger
                        render={<StyledColor />}
                        nativeButton={false}
                        disabled={disabled}
                        aria-label={t`Color`}
                      >
                        <ColorSample
                          colorName={(one.color ?? 'gray') as ThemeColor}
                        />
                      </Dropdown.Trigger>
                      <DropdownContent align="start">
                        <Dropdown.Section>
                          {MAIN_COLOR_NAMES.map((color) => (
                            <Dropdown.OptionItem
                              key={color}
                              selected={color === one.color}
                              onSelect={() => set(one.key, { color })}
                              startIcon={<ColorSample colorName={color} />}
                            >
                              {colors[color]}
                            </Dropdown.OptionItem>
                          ))}
                        </Dropdown.Section>
                      </DropdownContent>
                    </DropdownRoot>
                    {withValues && (
                      <StyledInput>
                        <SettingsTextInput
                          instanceId={`choice-value-${one.key}`}
                          value={one.is}
                          placeholder={t`Given when it is saved`}
                          disabled
                          fullWidth
                        />
                      </StyledInput>
                    )}
                    <StyledInput>
                      <SettingsTextInput
                        instanceId={`choice-${one.key}`}
                        value={one.words}
                        onChange={(words) => set(one.key, { words })}
                        onInputEnter={add}
                        RightIcon={one.usual ? IconCheck : undefined}
                        maxLength={63}
                        disabled={disabled}
                        autoFocusOnMount={one.is === '' && one.words === ''}
                        fullWidth
                      />
                    </StyledInput>
                    {!disabled && (
                      <DropdownRoot dropdownId={`choice-${one.key}`} type="menu">
                        <Dropdown.Trigger
                          render={
                            <LightIconButton
                              emphasis="subtle"
                              aria-label={t`More options`}
                            >
                              <IconDotsVertical />
                            </LightIconButton>
                          }
                        />
                        <DropdownContent side="right" align="start">
                          <Dropdown.Section>
                            <Dropdown.ActionItem
                              startIcon={one.usual ? <IconX /> : <IconCheck />}
                              onClick={() =>
                                onChange(
                                  value.map((it) => ({
                                    ...it,
                                    usual:
                                      it.key === one.key
                                        ? !one.usual || undefined
                                        : several
                                          ? it.usual
                                          : undefined,
                                  })),
                                )
                              }
                            >
                              {one.usual
                                ? t`Remove as default`
                                : t`Set as default`}
                            </Dropdown.ActionItem>
                            {one.is !== '' && (
                              <Dropdown.ActionItem
                                startIcon={
                                  one.retired ? (
                                    <IconArchiveOff />
                                  ) : (
                                    <IconArchive />
                                  )
                                }
                                onClick={() =>
                                  set(one.key, {
                                    retired: !one.retired || undefined,
                                  })
                                }
                              >
                                {one.retired
                                  ? t`Offer it again`
                                  : t`Stop offering it`}
                              </Dropdown.ActionItem>
                            )}
                            <Dropdown.ActionItem
                              color="danger"
                              startIcon={<IconTrash />}
                              onClick={() =>
                                onChange(value.filter(({ key }) => key !== one.key))
                              }
                            >{t`Remove option`}</Dropdown.ActionItem>
                          </Dropdown.Section>
                        </DropdownContent>
                      </DropdownRoot>
                    )}
                  </StyledRow>
                }
              />
            ))}
          />
        )}
      </Card.Content>
      {!disabled && text === undefined && (
        <StyledFooter>
          <LightButton
            startIcon={<IconPlus />}
            fullWidth
            onClick={add}
          >{t`Add option`}</LightButton>
        </StyledFooter>
      )}
    </>
  );
};
