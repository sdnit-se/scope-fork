import { type Holds } from 'scope';
import {
  type IconComponent,
  IconCalendar,
  IconClock,
  IconCurrencyDollar,
  IconFile,
  IconLink,
  IconMail,
  IconNumbers,
  IconPercentage,
  IconPhone,
  IconRelationOneToMany,
  IconCode,
  IconTag,
  IconTags,
  IconTextWrap,
  IconCheckbox,
  IconTypography,
} from 'twenty-ui/icon';

import { type FieldRow } from './shape';

/** A sort of field on offer: what it holds, and how that is written when there are several ways. */
export type Sort = {
  is: string;
  type: Holds;
  as?: string;
  /** The only kind that it can lead to. */
  links?: string;
  words: string;
  Icon: IconComponent;
  group: 'Basic' | 'Contacts' | 'Advanced';
};

export const SORTS: Sort[] = [
  { is: 'text', type: 'text', words: 'Text', Icon: IconTypography, group: 'Basic' },
  { is: 'prose', type: 'prose', words: 'Long text', Icon: IconTextWrap, group: 'Basic' },
  { is: 'number', type: 'number', words: 'Number', Icon: IconNumbers, group: 'Basic' },
  { is: 'percent', type: 'number', as: 'percent', words: 'Percentage', Icon: IconPercentage, group: 'Basic' },
  { is: 'money', type: 'money', words: 'Money', Icon: IconCurrencyDollar, group: 'Basic' },
  { is: 'flag', type: 'flag', words: 'Yes or no', Icon: IconCheckbox, group: 'Basic' },
  { is: 'date', type: 'date', words: 'Date', Icon: IconCalendar, group: 'Basic' },
  { is: 'time', type: 'time', words: 'Date and time', Icon: IconClock, group: 'Basic' },
  { is: 'choice', type: 'choice', words: 'One of several choices', Icon: IconTag, group: 'Basic' },
  { is: 'choices', type: 'choices', words: 'Several choices', Icon: IconTags, group: 'Basic' },
  { is: 'email', type: 'email', words: 'E-mail address', Icon: IconMail, group: 'Contacts' },
  { is: 'emails', type: 'emails', words: 'Several e-mail addresses', Icon: IconMail, group: 'Contacts' },
  { is: 'phone', type: 'text', as: 'phone', words: 'Phone number', Icon: IconPhone, group: 'Contacts' },
  { is: 'web', type: 'text', as: 'web', words: 'Web address', Icon: IconLink, group: 'Contacts' },
  { is: 'link', type: 'link', words: 'Link to a record', Icon: IconRelationOneToMany, group: 'Advanced' },
  { is: 'file', type: 'link', links: 'file', words: 'File or picture', Icon: IconFile, group: 'Advanced' },
  { is: 'data', type: 'data', words: 'JSON', Icon: IconCode, group: 'Advanced' },
];

const OTHERS: Record<string, Sort> = {
  any: { is: 'any', type: 'any', words: 'Link to any record', Icon: IconRelationOneToMany, group: 'Advanced' },
  links: { is: 'links', type: 'links', words: 'Links from other records', Icon: IconRelationOneToMany, group: 'Advanced' },
  secret: { is: 'secret', type: 'secret', words: 'Secret', Icon: IconCode, group: 'Advanced' },
};

/** Of what sort a field is that is there. */
export const sortOf = ({
  type,
  links,
  shown,
}: Pick<FieldRow, 'type' | 'links' | 'shown'>): Sort => {
  const fits = SORTS.filter((one) => one.type === type);
  return (
    fits.find((one) => one.as !== undefined && one.as === shown?.as) ??
    fits.find((one) => one.links !== undefined && one.links === links) ??
    fits.find((one) => one.as === undefined && one.links === undefined) ??
    OTHERS[type ?? ''] ??
    SORTS[0]
  );
};
