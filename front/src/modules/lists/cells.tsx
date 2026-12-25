import { pageOf, useKind } from '@/records/kinds';
import { css } from '@linaria/core';
import { type MouseEvent, useCallback } from 'react';
import { type Field, type Kind, type Linked, type Links, type Money } from 'scope';
import { getSafeUrl } from 'twenty-shared/utils';
import { type ThemeColor, themeCssVariables, useTheme } from 'twenty-ui/theme';
import { getAvatarInitial, stringToThemeColorP3String } from 'twenty-ui/utilities';

import { plain } from '@/activities/plain';
import { usePicture } from '@/file/pictures';
import { getCurrencyPrefix } from '@/localization/utils/getCurrencyPrefix';
import { led, useCopy, type Way, wayOf } from '@/records/Contacts';
import { wordOf } from '@/records/Shown';
import { useOpen } from '@/records/useOpen';
import { allIn, hasPicture, lookOf, type Row, shapeOf } from '@/records/values';
import { useWritten } from '@/records/written';
import { useStill } from '@/lists/useStill';
import { BooleanDisplay } from '@/ui/field/display/components/BooleanDisplay';
import { getChipLabel } from '@/ui/field/display/utils/getChipLabel';
import { TimeZoneAbbreviation } from '@/ui/input/components/internal/date/components/TimeZoneAbbreviation';
import { useUserTimezone } from '@/ui/input/components/internal/date/hooks/useUserTimezone';
import { LINK_CHIP_CLICK_OUTSIDE_ID } from '@/ui/navigation/link/constants/LinkChipClickOutsideId';
import { isNavigationModifierPressed } from '@/ui/navigation/utils/isNavigationModifierPressed';
import { through, word } from '~/areas/word';
import { useWriteTo } from '~/areas/mail/useWriteTo';

const textClass = css`
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
`;

const manyClass = css`
  display: flex;
  gap: ${themeCssVariables.spacing[1]};
  min-width: 0;
  overflow: hidden;

  & > * {
    flex-shrink: 0;
  }
`;

const chipClass = css`
  align-items: center;
  border-radius: ${themeCssVariables.border.radius.smRound};
  box-sizing: border-box;
  color: ${themeCssVariables.font.color.primary};
  corner-shape: round;
  display: inline-flex;
  gap: ${themeCssVariables.spacing[1]};
  height: 20px;
  max-width: 100%;
  min-width: 0;
  padding: 0 ${themeCssVariables.spacing[1]};
  text-decoration: none;
  user-select: none;

  &[data-looks='plain'] {
    padding-left: 0;
  }

  &[data-looks='soft'] {
    background: ${themeCssVariables.background.transparent.light};
  }

  &[data-looks='round'] {
    background: ${themeCssVariables.background.transparent.lighter};
    border: 1px solid ${themeCssVariables.border.color.strong};
    border-radius: ${themeCssVariables.border.radius.pill};
    padding: 0 ${themeCssVariables.spacing[2]};
  }

  &[data-looks='tag'] {
    font-size: ${themeCssVariables.font.size.md};
    padding: 0 ${themeCssVariables.spacing[2]};
  }

  &[href]:hover {
    background: ${themeCssVariables.background.transparent.medium};
  }
`;

const faceClass = css`
  align-items: center;
  border-radius: ${themeCssVariables.border.radius.xs};
  display: flex;
  flex-shrink: 0;
  font-size: 10px;
  font-weight: ${themeCssVariables.font.weight.medium};
  height: 14px;
  justify-content: center;
  overflow: hidden;
  width: 14px;

  &[data-shape='rounded-square'] {
    border-radius: ${themeCssVariables.border.radius.sm};
  }

  &[data-shape='circle'] {
    border-radius: 50%;
    corner-shape: round;
  }

  & > img {
    height: 100%;
    object-fit: cover;
    width: 100%;
  }
`;

const Face = ({ kind, id, name }: { kind: string; id: string; name: string }) => {
  const theme = useTheme();
  const picture = usePicture(hasPicture(useKind(kind)) ? id : undefined);
  const initial = getAvatarInitial(name);
  const paint = (variant: number) => stringToThemeColorP3String({ string: id, variant, theme });

  return (
    <span
      aria-hidden
      className={faceClass}
      data-shape={shapeOf(kind)}
      style={picture ? undefined : { background: initial ? paint(4) : theme.background.transparent.light, color: initial ? paint(12) : theme.font.color.tertiary }}
    >
      {picture ? <img src={picture} alt="" /> : initial || '-'}
    </span>
  );
};

/** Whom a name leads to. A colleague has no page to go to, so a click on one is for the cell. */
const Name = ({ kind, id, name }: { kind: string; id: string; name: string }) => {
  const label = (
    <>
      <Face kind={kind} id={id} name={name} />
      <span className={textClass} data-label="">
        {getChipLabel(name).content}
      </span>
    </>
  );
  if (kind === 'member') {
    return (
      <span className={chipClass} data-looks="plain">
        {label}
      </span>
    );
  }
  return (
    <a className={chipClass} data-looks="soft" data-kind={kind} data-id={id} data-click-outside-id={LINK_CHIP_CLICK_OUTSIDE_ID} href={pageOf(kind, id)}>
      {label}
    </a>
  );
};

const Tag = ({ text, color }: { text: string; color?: string | null }) => (
  <span
    className={chipClass}
    data-looks="tag"
    style={{
      background: color ? (themeCssVariables.tag.background[color as ThemeColor] ?? themeCssVariables.tag.background.gray) : undefined,
      color: (color && themeCssVariables.tag.text[color as ThemeColor]) || themeCssVariables.font.color.secondary,
    }}
  >
    <span className={textClass} data-label="">
      {text}
    </span>
  </span>
);

const Soft = ({ text }: { text: string }) => (
  <span className={chipClass} data-looks="soft">
    <span className={textClass} data-label="">
      {text}
    </span>
  </span>
);

/**
 * Draws what stands in the cells of a list. A list draws hundreds of them while somebody scrolls, so each is a few plain elements that
 * hear nothing themselves: the list as a whole hears a press on a name, an address or a number in it, by `onMouseDown` and `onClick`. A name opens
 * as soon as the button goes down. A card can be dragged by it, so there it opens with the click.
 */
export const useCells = (isDragged = false) => {
  const written = useWritten();
  const { isSystemTimezone } = useUserTimezone();
  const writeTo = useWriteTo();
  const copy = useCopy();
  const openRecord = useOpen();

  const draw = useCallback(
    (kind: Kind, field: Field, row: Row) => {
      const value = row[field.name];
      if (field.name === kind.label) return <Name kind={kind.name} id={row.id} name={String(value ?? '')} />;
      const way = wayOf(field);
      if (way !== undefined) {
        const { copies } = lookOf(field);
        return (
          <span className={manyClass}>
            {allIn(field, row).map((text) => {
              const { href, label } = led(way, text);
              return (
                <a key={text} className={chipClass} data-looks="round" data-way={way} data-text={text} data-copies={copies} href={getSafeUrl(href)} target="_blank" rel="noreferrer" dir={way === 'phone' ? 'ltr' : 'auto'}>
                  <span className={textClass} data-label="">
                    {label}
                  </span>
                </a>
              );
            })}
          </span>
        );
      }
      if (value === undefined || value === null || value === '') {
        // Nobody did it by hand, so it says through what it came.
        const { more } = lookOf(field);
        const via = more && row[more];
        return via ? <span className={textClass}>{through(String(via))}</span> : null;
      }

      switch (field.type) {
        case 'money':
        case 'number':
        case 'date':
        case 'time':
          return (
            <span className={textClass}>
              {field.type === 'money' && getCurrencyPrefix((value as Money).currency)}
              {written(field, value)}
              {field.type === 'time' && !isSystemTimezone && lookOf(field).as !== 'relative' && <TimeZoneAbbreviation instant={String(value)} />}
            </span>
          );
        case 'flag':
          return <BooleanDisplay value={value as boolean} />;
        case 'choice': {
          const choice = field.choices?.find(({ is }) => is === value) ?? { is: String(value) };
          return <Tag text={wordOf(choice)} color={choice.color} />;
        }
        case 'choices':
          return (
            <span className={manyClass}>
              {field.choices
                ? field.choices.filter(({ is }) => (value as string[]).includes(is)).map((choice) => <Tag key={choice.is} text={wordOf(choice)} color={choice.color} />)
                : (value as string[]).map((one) => <Soft key={one} text={one} />)}
            </span>
          );
        case 'link':
        case 'any': {
          const { id, name, kind: to = field.links } = value as Linked;
          return <Name kind={to ?? ''} id={id} name={name ?? ''} />;
        }
        case 'links': {
          const { count, first } = value as Links;
          return (
            <span className={manyClass}>
              {first.map(({ id, name, kind: to = field.links }) => (
                <Name key={id} kind={to ?? ''} id={id} name={name ?? ''} />
              ))}
              {count > first.length && <Soft text={`+${count - first.length}`} />}
            </span>
          );
        }
        case 'secret':
          return value === true ? '••••••••' : null;
        case 'data':
          return <span className={textClass}>{JSON.stringify(value)}</span>;
        default:
          return (
            <span className={textClass} dir="auto">
              {field.type === 'prose' ? plain(String(value).slice(0, 2000)).join(' ') : String(value)}
            </span>
          );
      }
    },
    [written, isSystemTimezone],
  );

  const linkIn = (event: MouseEvent<HTMLElement>) => (event.target as HTMLElement).closest<HTMLElement>('a[data-kind], a[data-way]')?.dataset;
  const onMouseDown = useStill((event: MouseEvent<HTMLElement>) => {
    const { kind, id } = linkIn(event) ?? {};
    if (kind && id && !isDragged && !isNavigationModifierPressed(event)) openRecord(kind, id);
  });
  const onClick = useStill((event: MouseEvent<HTMLElement>) => {
    const { kind, id, way, text, copies } = linkIn(event) ?? {};
    if (isNavigationModifierPressed(event)) return;
    if (kind && id) {
      event.preventDefault();
      // The keyboard presses it without a mouse that went down before.
      if (isDragged || event.detail === 0) openRecord(kind, id);
    } else if (way && text && (copies || way === 'mail')) {
      event.preventDefault();
      if (copies) void copy(way as Way, text);
      else void writeTo(text);
    }
  });

  return { draw, onMouseDown, onClick };
};

export type Draw = ReturnType<typeof useCells>['draw'];
