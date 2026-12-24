import { t } from '@lingui/core/macro';
import { type ReactNode, useState } from 'react';
import { type Field, type Holds, type Kind } from 'scope';
import { Dropdown } from 'twenty-ui/components/navigation';
import { useIcons } from 'twenty-ui/icon';

import { SelectOptionIcon } from '@/ui/input/components/SelectOptionIcon';
import { word } from '~/areas/word';

/** What stands before a field that nobody has given an icon. */
const ICONS: Record<Holds, string> = {
  text: 'IconTypography', prose: 'IconFileText', email: 'IconMail', emails: 'IconMail', money: 'IconMoneybag', number: 'IconNumbers',
  flag: 'IconCheckbox', date: 'IconCalendar', time: 'IconCalendarClock', choice: 'IconTag', choices: 'IconTags', link: 'IconArrowUpRight',
  any: 'IconArrowUpRight', links: 'IconRelationOneToMany', data: 'IconJson', secret: 'IconLock', id: 'IconHash',
  phone: 'IconPhone', phones: 'IconPhone', web: 'IconWorld',
};

export const useFieldIcon = () => {
  const { getIcon } = useIcons();
  return ({ icon, type }: Pick<Field, 'icon' | 'type'>) => getIcon(icon ?? ICONS[type]);
};

export const FieldIcon = ({ field, size = 16 }: { field: Field; size?: number }) => {
  const Icon = useFieldIcon()(field);
  return <Icon size={size} style={{ flexShrink: 0 }} />;
};

type FieldChoicesProps = {
  kind: Kind;
  fields: Field[];
  /** Those that stand first, under a heading of their own, such as the ones that show. */
  first?: string[];
  picked?: string;
  children?: ReactNode;
  /** Whether one that is picked is all that was asked. */
  closes?: boolean;
  onPick: (field: Field) => void;
};

/** Lets somebody find one of a kind's fields by its name. */
export const FieldChoices = ({ fields, first = [], picked, children, closes = false, onPick }: FieldChoicesProps) => {
  const [words, setWords] = useState('');
  const iconOf = useFieldIcon();
  const fit = fields.filter((field) => word(field.words).toLocaleLowerCase().includes(words.trim().toLocaleLowerCase()));
  const shown = first.flatMap((name) => fit.filter((field) => field.name === name));
  const others = fit.filter((field) => !first.includes(field.name)).toSorted((a, b) => word(a.words).localeCompare(word(b.words), 'sv'));
  const line = (field: Field) => (
    <Dropdown.OptionItem key={field.name} selected={field.name === picked} closeOnSelect={closes} onSelect={() => onPick(field)} startIcon={<SelectOptionIcon Icon={iconOf(field)} />}>
      {word(field.words)}
    </Dropdown.OptionItem>
  );

  return (
    <>
      <Dropdown.Search value={words} placeholder={t`Search fields`} aria-label={t`Search fields`} onValueChange={setWords} />
      <Dropdown.Separator />
      {words === '' && children}
      {shown.length > 0 && <Dropdown.Section label={t`Visible fields`}>{shown.map(line)}</Dropdown.Section>}
      {shown.length > 0 && others.length > 0 && <Dropdown.Separator />}
      {others.length > 0 && <Dropdown.Section label={first.length > 0 ? t`Hidden fields` : undefined}>{others.map(line)}</Dropdown.Section>}
      {fit.length === 0 && <Dropdown.Empty>{t`No results`}</Dropdown.Empty>}
    </>
  );
};
