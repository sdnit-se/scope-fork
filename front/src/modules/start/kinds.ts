import pluralize from 'pluralize';
import { type Choice, type Holds, type Kind } from 'scope';
import { type ThemeColor } from 'twenty-ui/theme';

import { type CurrentUserWorkspaceObjectPermissions } from '@/auth/types/CurrentUserWorkspaceObjectPermissions';
import { type FlatFieldMetadataItem } from '@/metadata-store/types/FlatFieldMetadataItem';
import { type FlatObjectMetadataItem } from '@/metadata-store/types/FlatObjectMetadataItem';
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
  money: FieldMetadataType.CURRENCY,
  number: FieldMetadataType.NUMBER,
  flag: FieldMetadataType.BOOLEAN,
  date: FieldMetadataType.DATE,
  time: FieldMetadataType.DATE_TIME,
  choice: FieldMetadataType.SELECT,
  choices: FieldMetadataType.MULTI_SELECT,
  link: FieldMetadataType.RELATION,
  any: FieldMetadataType.MORPH_RELATION,
  data: FieldMetadataType.RAW_JSON,
  id: FieldMetadataType.UUID,
};

/** Kinds that hold Scope itself together. Nobody has a list of them. */
const INNER = new Set(
  'kind field role rights member holds pass setting about hold entry view page mark listed file letter connection label sorted sealed'.split(
    ' ',
  ),
);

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
    description: kind.description,
    isAuditLogged: true,
    isLabelSyncedWithName: false,
    isRemote: false,
    isSearchable: kind.fields.length > 0,
    isSystem: INNER.has(kind.name),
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

export const fields = (kinds: Kind[]): FlatFieldMetadataItem[] => {
  const known = new Set(kinds.map(({ name }) => name));
  const end = (kind: string, field: string) => ({
    object: { id: kind, nameSingular: kind, namePlural: many(kind) },
    field: { id: `${kind}.${field}`, name: field },
  });
  const link = (
    type: RelationType,
    from: ReturnType<typeof end>,
    to: ReturnType<typeof end>,
  ) => ({
    type,
    sourceFieldMetadata: from.field,
    sourceObjectMetadata: from.object,
    targetFieldMetadata: to.field,
    targetObjectMetadata: to.object,
  });

  return kinds.flatMap((kind) =>
    kind.fields.flatMap((field): FlatFieldMetadataItem[] => {
      if (field.type === 'secret') return [];
      const here = end(kind.name, field.name);
      const there =
        field.links && known.has(field.links)
          ? end(field.links, many(kind.name))
          : undefined;
      if (field.type === 'link' && !there) return [];
      const usual = field.choices?.filter((one) => one.usual && !one.retired);
      const one: FlatFieldMetadataItem = {
        ...MADE,
        id: here.field.id,
        universalIdentifier: here.field.id,
        objectMetadataId: kind.name,
        name: field.name,
        label: word(field.words),
        icon: field.icon,
        description: field.description,
        type: TYPES[field.type],
        isNullable: !field.needed,
        isUnique: field.one,
        isSystem: field.common,
        isUIEditable: field.sets,
        writability: field.sets
          ? MetadataWritability.OPEN
          : MetadataWritability.SYSTEM,
        defaultValue:
          field.type === 'choices'
            ? usual?.map(({ is }) => is)
            : (usual?.[0]?.is ?? null),
        options: field.choices?.filter((it) => !it.retired).map(chosen) ?? null,
        settings: field.shown as FlatFieldMetadataItem['settings'],
        relation: there && link(RelationType.MANY_TO_ONE, here, there),
        morphRelations: field.type === 'any' ? [] : null,
      };
      if (!there || field.common) return [one];
      return [
        one,
        // What the link looks like from its other end, such as the deals of a company.
        {
          ...MADE,
          id: `${there.field.id}.${field.name}`,
          universalIdentifier: `${there.field.id}.${field.name}`,
          objectMetadataId: field.links ?? '',
          name: there.field.name,
          label: word(kind.words),
          icon: kind.icon,
          type: FieldMetadataType.RELATION,
          isNullable: true,
          isSystem: false,
          isUIEditable: kind.may.includes('change') && field.sets,
          relation: link(RelationType.ONE_TO_MANY, there, here),
        },
      ];
    }),
  );
};

export const permissions = (
  kinds: Kind[],
): CurrentUserWorkspaceObjectPermissions[] =>
  kinds.map(({ name, may, fields }) => ({
    objectMetadataId: name,
    canReadObjectRecords: true,
    canUpdateObjectRecords: may.includes('change'),
    canSoftDeleteObjectRecords: may.includes('trash'),
    canDestroyObjectRecords: may.includes('erase'),
    restrictedFields: Object.fromEntries(
      fields
        .filter(({ sets }) => !sets)
        .map((field) => [
          `${name}.${field.name}`,
          { canRead: true, canUpdate: false },
        ]),
    ),
  }));
