import { type Kind } from 'scope';
import { useIcons } from 'twenty-ui/icon';
import { MAIN_COLOR_NAMES, type ThemeColor } from 'twenty-ui/theme';

import { Face } from '@/file/components/Face';
import { isInner } from '@/records/kinds';
import { shapeOf } from '@/records/values';
import { ColoredIcon } from '@/ui/icon/components/ColoredIcon';

const COLORS: Record<string, ThemeColor> = {
  company: 'blue',
  person: 'blue',
  task: 'turquoise',
  note: 'turquoise',
  deal: 'red',
  dashboard: 'gray',
};

const OTHERS = MAIN_COLOR_NAMES.filter((color) => color !== 'gray');

/** The colour of a kind. One that a company has made itself gets one by its name, and keeps it. */
export const colorOf = (kind: Kind | undefined): ThemeColor => {
  if (!kind || isInner(kind.name)) return 'gray';
  const sum = [...kind.name].reduce(
    (sum, letter) => (sum * 31 + letter.charCodeAt(0)) | 0,
    0,
  );

  return COLORS[kind.name] ?? OTHERS[Math.abs(sum) % OTHERS.length];
};

type KindIconProps = {
  kind: Kind | undefined;
  color?: ThemeColor;
  size?: number;
};

export const KindIcon = ({ kind, color, size }: KindIconProps) => (
  <ColoredIcon
    Icon={useIcons().getIcon(kind?.icon)}
    color={color ?? colorOf(kind)}
    size={size}
  />
);

type RecordFaceProps = Pick<Parameters<typeof Face>[0], 'size'> & {
  kind: Kind | undefined;
  id: string;
  name: string;
};

/** The picture beside a record's name. A note and a task have the icon of their kind. */
export const RecordFace = ({ kind, id, name, size }: RecordFaceProps) =>
  kind?.name === 'note' || kind?.name === 'task' ? (
    <KindIcon kind={kind} />
  ) : (
    <Face
      name={name}
      colorSeed={id}
      shape={shapeOf(kind?.name ?? '')}
      size={size}
    />
  );
