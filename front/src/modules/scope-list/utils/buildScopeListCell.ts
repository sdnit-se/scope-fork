import { t } from '@lingui/core/macro';
import { isNonEmptyString, isNumber, isObject, isString } from '@sniptt/guards';
import { FieldMetadataType } from 'twenty-shared/types';
import { isDefined } from 'twenty-shared/utils';

import { type FieldMetadataItem } from '@/object-metadata/types/FieldMetadataItem';
import { type FieldRichTextValue } from '@/object-record/record-field/ui/types/FieldMetadata';
import { getRichTextFieldTextLines } from '@/object-record/record-field/ui/utils/getRichTextFieldTextLines';
import { type ScopeListCell } from '@/scope-list/types/ScopeListCell';

type CompositeValue = Record<string, unknown>;

const part = (value: CompositeValue, name: string) =>
  isString(value[name]) ? value[name] : '';

const joined = (texts: string[], separator = ' ') =>
  texts.filter(isNonEmptyString).join(separator);

const describe = (
  value: unknown,
  fieldMetadataItem: FieldMetadataItem,
  formatDate: (isoDate: string, fieldMetadataItem: FieldMetadataItem) => string,
): { text: string; sortKey?: string | number } => {
  const composite: CompositeValue = isObject(value)
    ? (value as CompositeValue)
    : {};

  switch (fieldMetadataItem.type) {
    case FieldMetadataType.FULL_NAME:
      return {
        text: joined([
          part(composite, 'firstName'),
          part(composite, 'lastName'),
        ]),
      };
    case FieldMetadataType.RELATION:
      return Array.isArray(composite.first)
        ? {
            text: joined(
              composite.first.map((related: CompositeValue) =>
                part(related, 'name'),
              ),
              ', ',
            ),
          }
        : { text: part(composite, 'name') };
    case FieldMetadataType.ACTOR:
      return { text: part(composite, 'name') };
    case FieldMetadataType.SELECT:
    case FieldMetadataType.MULTI_SELECT: {
      const values = Array.isArray(value) ? value : [value];
      const options = (fieldMetadataItem.options ?? []).filter((option) =>
        values.includes(option.value),
      );

      return {
        text: options.map((option) => option.label).join(', '),
        sortKey: options[0]?.position,
      };
    }
    case FieldMetadataType.LINKS:
      return {
        text:
          part(composite, 'primaryLinkLabel') ||
          part(composite, 'primaryLinkUrl').replace(/^https?:\/\//, ''),
      };
    case FieldMetadataType.EMAILS:
      return { text: part(composite, 'primaryEmail') };
    case FieldMetadataType.PHONES:
      return {
        text: joined([
          part(composite, 'primaryPhoneCallingCode'),
          part(composite, 'primaryPhoneNumber'),
        ]),
      };
    case FieldMetadataType.CURRENCY: {
      const amount = Number(composite.amountMicros) / 1_000_000;

      return isDefined(composite.amountMicros) && Number.isFinite(amount)
        ? { text: String(amount), sortKey: amount }
        : { text: '' };
    }
    case FieldMetadataType.ADDRESS:
      return {
        text: joined(
          [
            part(composite, 'addressStreet1'),
            part(composite, 'addressStreet2'),
            part(composite, 'addressCity'),
            part(composite, 'addressCountry'),
          ],
          ', ',
        ),
      };
    case FieldMetadataType.DATE:
    case FieldMetadataType.DATE_TIME:
      return isString(value)
        ? {
            text: formatDate(value, fieldMetadataItem),
            sortKey: Date.parse(value),
          }
        : { text: '' };
    case FieldMetadataType.BOOLEAN:
      return { text: value === true ? t`True` : t`False` };
    case FieldMetadataType.NUMBER:
    case FieldMetadataType.NUMERIC:
      return isNumber(value) || isString(value)
        ? { text: String(value), sortKey: Number(value) }
        : { text: '' };
    case FieldMetadataType.RICH_TEXT:
      return {
        text: getRichTextFieldTextLines(value as FieldRichTextValue)[0] ?? '',
      };
    case FieldMetadataType.ARRAY:
      return {
        text: Array.isArray(value) ? joined(value.filter(isString), ', ') : '',
      };
    default:
      return { text: isString(value) || isNumber(value) ? String(value) : '' };
  }
};

export const buildScopeListCell = ({
  value,
  fieldMetadataItem,
  formatDate,
}: {
  value: unknown;
  fieldMetadataItem: FieldMetadataItem;
  formatDate: (isoDate: string, fieldMetadataItem: FieldMetadataItem) => string;
}): ScopeListCell => {
  if (!isDefined(value)) {
    return { value, text: '', sortKey: null };
  }

  const { text, sortKey } = describe(value, fieldMetadataItem, formatDate);

  return { value, text, sortKey: text === '' ? null : (sortKey ?? text) };
};
