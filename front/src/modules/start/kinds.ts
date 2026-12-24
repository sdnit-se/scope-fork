import pluralize from 'pluralize';
import { type Choice, type Field, type Holds, type Kind } from 'scope';
import { type ThemeColor } from 'twenty-ui/theme';

import { type CurrentUserWorkspaceObjectPermissions } from '@/auth/types/CurrentUserWorkspaceObjectPermissions';
import { type FlatFieldMetadataItem } from '@/metadata-store/types/FlatFieldMetadataItem';
import { type FlatObjectMetadataItem } from '@/metadata-store/types/FlatObjectMetadataItem';
import { isWritten } from '@/records/values';
import { word } from '~/areas/word';
import {
  FieldMetadataType,
  MetadataReadability,
  MetadataWritability,
  ObjectOpenRecordIn,
  ObjectSharingReach,
  RelationType,
} from '~/generated-metadata/graphql';

/** Which of the screens' types shows what a field holds. A secret is not shown at all. */
const TYPES: Record<Exclude<Holds, 'secret'>, FieldMetadataType> = {
  text: FieldMetadataType.TEXT,
  prose: FieldMetadataType.RICH_TEXT,
  email: FieldMetadataType.TEXT,
  emails: FieldMetadataType.ARRAY,
  phone: FieldMetadataType.TEXT,
  phones: FieldMetadataType.ARRAY,
  web: FieldMetadataType.TEXT,
  money: FieldMetadataType.CURRENCY,
  number: FieldMetadataType.NUMBER,
  flag: FieldMetadataType.BOOLEAN,
  date: FieldMetadataType.DATE,
  time: FieldMetadataType.DATE_TIME,
  choice: FieldMetadataType.SELECT,
  choices: FieldMetadataType.MULTI_SELECT,
  link: FieldMetadataType.RELATION,
  any: FieldMetadataType.MORPH_RELATION,
  links: FieldMetadataType.RELATION,
  data: FieldMetadataType.RAW_JSON,
  id: FieldMetadataType.UUID,
};

/** Kinds that hold Scope itself together. Nobody has a list of them. */
export const INNER = new Set(
  'kind field role rights member holds pass setting about hold entry view page mark listed file letter connection label sorted sealed address consent brand design draft section picture mailed report'.split(
    ' ',
  ),
);

export const isInner = (kind: string) => INNER.has(kind);

const MADE = {
  createdAt: '',
  updatedAt: '',
  isActive: true,
  isUIEditable: true,
};

/** The name in an address: `/objects/companies`. */
export const many = (kind: string) => pluralize(kind);

const chosen = (one: Choice, position: number) => ({
  id: one.is,
  value: one.is,
  label: word(one.words ?? one.is),
  color: (one.color ?? 'gray') as ThemeColor,
  position,
});

/** A kind is known by its name wherever a screen asks for an id, and a field as `deal.amount`. */
export const objects = (kinds: Kind[]): FlatObjectMetadataItem[] =>
  kinds.map((kind) => ({
    ...MADE,
    id: kind.name,
    universalIdentifier: kind.name,
    nameSingular: kind.name,
    namePlural: many(kind.name),
    labelSingular: word(kind.single ?? kind.words),
    labelPlural: word(kind.words),
    icon: kind.icon,
    description: kind.description ? word(kind.description) : undefined,
    isAuditLogged: true,
    isLabelSyncedWithName: false,
    isRemote: false,
    isSearchable: !isInner(kind.name),
    isSystem: isInner(kind.name),
    isUICreatable: kind.may.includes('make'),
    isUIEditable: kind.may.includes('change'),
    labelIdentifierFieldMetadataId: `${kind.name}.${kind.label}`,
    openRecordIn:
      kind.opens === 'page'
        ? ObjectOpenRecordIn.RECORD_PAGE
        : kind.opens === 'beside'
          ? ObjectOpenRecordIn.SIDE_PANEL
          : ObjectOpenRecordIn.USER_CHOICE,
    readability: MetadataReadability.OPEN,
    writability: MetadataWritability.OPEN,
    sharingReach: ObjectSharingReach.WORKSPACE,
    searchFieldMetadatas: [],
  }));

const end = (kind: string, field: string) => ({
  object: { id: kind, nameSingular: kind, namePlural: many(kind) },
  field: { id: `${kind}.${field}`, name: field },
});

/** Where a link leads, or where those come from that lead here. One to records of several kinds, or to a closed kind, has no such place. */
const relation = (kinds: Kind[], kind: string, field: Field) => {
  const there = kinds.find(({ name }) => name === field.links);
  if (!there) return null;
  const back = there.fields.find(
    ({ type, links }) =>
      links === kind && type === (field.type === 'link' ? 'links' : 'link'),
  );
  const [from, to] = [
    end(kind, field.name),
    end(there.name, back?.name ?? there.label),
  ];

  return {
    type:
      field.type === 'link'
        ? RelationType.MANY_TO_ONE
        : RelationType.ONE_TO_MANY,
    sourceFieldMetadata: from.field,
    sourceObjectMetadata: from.object,
    targetFieldMetadata: to.field,
    targetObjectMetadata: to.object,
  };
};

export const fields = (kinds: Kind[]): FlatFieldMetadataItem[] =>
  kinds.flatMap((kind) =>
    kind.fields.flatMap((field): FlatFieldMetadataItem[] => {
      const leads = relation(kinds, kind.name, field);
      if (field.type === 'secret') return [];
      if (!leads && (field.type === 'link' || field.type === 'links'))
        return [];
      const id = `${kind.name}.${field.name}`;
      const usual = field.choices?.filter((one) => one.usual && !one.retired);

      return [
        {
          ...MADE,
          id,
          universalIdentifier: id,
          objectMetadataId: kind.name,
          name: field.name,
          label: word(field.words),
          icon: field.icon,
          description: field.description ? word(field.description) : undefined,
          type: TYPES[field.type],
          isNullable: !field.needed,
          isUnique: field.one,
          isSystem: field.common,
          isUIEditable: isWritten(kind, field),
          writability: isWritten(kind, field)
            ? MetadataWritability.OPEN
            : MetadataWritability.SYSTEM,
          defaultValue:
            field.type === 'choices'
              ? usual?.map(({ is }) => is)
              : (usual?.[0]?.is ?? null),
          options:
            field.choices?.filter((one) => !one.retired).map(chosen) ?? null,
          settings: field.shown as FlatFieldMetadataItem['settings'],
          relation: leads,
          morphRelations: field.type === 'any' ? [] : null,
        },
      ];
    }),
  );

export const permissions = (
  kinds: Kind[],
): CurrentUserWorkspaceObjectPermissions[] =>
  kinds.map((kind) => ({
    objectMetadataId: kind.name,
    canReadObjectRecords: true,
    canUpdateObjectRecords: kind.may.includes('change'),
    canSoftDeleteObjectRecords: kind.may.includes('trash'),
    canDestroyObjectRecords: kind.may.includes('erase'),
    restrictedFields: Object.fromEntries(
      kind.fields
        .filter((field) => !isWritten(kind, field))
        .map((field) => [
          `${kind.name}.${field.name}`,
          { canRead: true, canUpdate: false },
        ]),
    ),
  }));
