import { css } from '@linaria/core';
import { isObject } from '@sniptt/guards';
import {
  CoreObjectNameSingular,
  FieldMetadataType,
  RelationType,
} from 'twenty-shared/types';
import { isDefined } from 'twenty-shared/utils';
import { type ThemeColor, themeCssVariables } from 'twenty-ui/theme';

import { useNumberFormat } from '@/localization/hooks/useNumberFormat';
import { type FieldMetadataItem } from '@/object-metadata/types/FieldMetadataItem';
import { formatFieldMetadataItemAsFieldDefinition } from '@/object-metadata/utils/formatFieldMetadataItemAsFieldDefinition';
import { getImageIdentifierFieldMetadataItem } from '@/object-metadata/utils/getImageIdentifierFieldMetadataItem';
import { getLinkToShowPage } from '@/object-metadata/utils/getLinkToShowPage';
import { getLabelIdentifierFieldMetadataItem } from '@/object-metadata/utils/getLabelIdentifierFieldMetadataItem';
import {
  type FieldActorValue,
  type FieldCurrencyMetadata,
  type FieldCurrencyValue,
} from '@/object-record/record-field/ui/types/FieldMetadata';
import { type FieldDefinition } from '@/object-record/record-field/ui/types/FieldDefinition';
import { formatAddressDisplay } from '@/object-record/record-field/ui/utils/formatAddressDisplay';
import { type ObjectRecord } from '@/object-record/types/ObjectRecord';
import { type ScopeListCell } from '@/scope-list/types/ScopeListCell';
import { type ScopeListCellContext } from '@/scope-list/types/ScopeListCellContext';
import { ScopeListAvatar } from '@/scope-list/components/ScopeListAvatar';
import { ScopeListChip } from '@/scope-list/components/ScopeListChip';
import { ScopeListLinks } from '@/scope-list/components/ScopeListLinks';
import { ScopeListTag } from '@/scope-list/components/ScopeListTag';
import { ActorDisplay } from '@/ui/field/display/components/ActorDisplay';
import { AvatarOrIcon } from '@/ui/field/display/components/internal/AvatarOrIcon/AvatarOrIcon';
import { getActorSourceIcon } from '@/ui/field/display/utils/getActorSourceIcon';
import { TimeZoneAbbreviation } from '@/ui/input/components/internal/date/components/TimeZoneAbbreviation';
import { type Related, type RelatedMany } from '~/generated/scope';
import { getAbsoluteImageUrl } from '~/utils/image/getAbsoluteImageUrl';
import { BooleanDisplay } from '@/ui/field/display/components/BooleanDisplay';
import { CurrencyDisplay } from '@/ui/field/display/components/CurrencyDisplay';
import { SelectDisplay } from '@/ui/field/display/components/SelectDisplay/SelectDisplay';

const truncateClassName = css`
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
`;

const ellipsisClassName = `${truncateClassName} ${css`
  display: block;
  height: ${themeCssVariables.spacing[5]};
  line-height: ${themeCssVariables.spacing[5]};
  max-width: 100%;
  width: 100%;
`}`;

const clippedClassName = css`
  display: block;
  height: ${themeCssVariables.spacing[5]};
  line-height: ${themeCssVariables.spacing[5]};
  overflow: hidden;
  white-space: nowrap;
`;

const clampedClassName = css`
  align-items: center;
  display: flex;
  height: ${themeCssVariables.spacing[5]};

  > span {
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 1;
    display: -webkit-box;
    max-width: 100%;
    overflow: hidden;
    overflow-wrap: break-word;
    white-space: pre-wrap;
  }
`;

const shrinkingChipsClassName = css`
  display: flex;
  gap: ${themeCssVariables.spacing[1]};
  max-width: 100%;
  min-width: 0;
  overflow: hidden;

  > span {
    display: flex;
    flex: 0 0 auto;
    min-width: 0;
    overflow: hidden;
  }

  > span:last-child {
    flex-shrink: 1;
  }
`;

const tagsClassName = css`
  display: flex;
  gap: ${themeCssVariables.spacing[1]};
  overflow: hidden;

  > * {
    flex: 0 0 auto;
    max-width: none;
  }
`;

const NumberCellContent = ({
  value,
  fieldMetadataItem,
}: {
  value: unknown;
  fieldMetadataItem: FieldMetadataItem;
}) => {
  const { formatNumber } = useNumberFormat();
  const settings = fieldMetadataItem.settings;

  return (
    <span className={truncateClassName}>
      {settings?.type === 'percentage'
        ? `${formatNumber(Number(value) * 100, { decimals: settings?.decimals })}%`
        : formatNumber(Number(value), { decimals: settings?.decimals })}
    </span>
  );
};

const RecordAvatarChip = ({
  objectNameSingular,
  record,
  variant,
  maxWidth,
  href,
  onClick,
  context,
}: {
  objectNameSingular: string;
  record: ObjectRecord;
  variant: 'soft' | 'plain';
  maxWidth?: number;
  href?: string;
  onClick?: () => void;
  context: ScopeListCellContext;
}) => {
  const chipData =
    context.identifierChipGeneratorPerObject[objectNameSingular]?.(record);

  return (
    <ScopeListChip
      name={chipData?.name ?? ''}
      variant={variant}
      maxWidth={maxWidth}
      href={href}
      onClick={onClick}
      avatar={
        <ScopeListAvatar
          name={chipData?.name}
          colorSeed={record.id}
          photo={context.photos.get(objectNameSingular)?.get(record)}
          shape={chipData?.avatarShape}
          src={getAbsoluteImageUrl(chipData?.avatarUrl ?? '')}
          theme={context.theme}
        />
      }
    />
  );
};

const relationRecord = (
  value: Related,
  targetNameSingular: string,
  context: ScopeListCellContext,
): ObjectRecord => {
  const member = context.workspaceMemberById.get(value.id);

  if (isDefined(member)) {
    return member;
  }

  const target = context.objectMetadataItems.find(
    (objectMetadataItem) =>
      objectMetadataItem.nameSingular === targetNameSingular,
  );
  const labelField = isDefined(target)
    ? getLabelIdentifierFieldMetadataItem(target)
    : undefined;
  const imageField = isDefined(target)
    ? getImageIdentifierFieldMetadataItem(target)
    : undefined;

  return {
    id: value.id,
    [labelField?.name ?? 'name']:
      labelField?.type === FieldMetadataType.FULL_NAME
        ? { firstName: value.name, lastName: '' }
        : value.name,
    ...(isDefined(imageField) && isDefined(value.image)
      ? { [imageField.name]: value.image }
      : {}),
  } as ObjectRecord;
};

type ScopeListCellContentProps = {
  record: ObjectRecord;
  cell: ScopeListCell;
  fieldMetadataItem: FieldMetadataItem;
  width: number;
  isLabelIdentifier: boolean;
  context: ScopeListCellContext;
};

export const ScopeListCellContent = ({
  record,
  cell,
  fieldMetadataItem,
  width,
  isLabelIdentifier,
  context,
}: ScopeListCellContentProps) => {
  const { value } = cell;

  if (isLabelIdentifier) {
    return (
      <RecordAvatarChip
        objectNameSingular={context.objectMetadataItem.nameSingular}
        record={record}
        variant="soft"
        maxWidth={width}
        href={context.indexIdentifierUrl(record.id)}
        context={context}
      />
    );
  }

  if (!isDefined(value)) {
    return null;
  }

  switch (fieldMetadataItem.type) {
    case FieldMetadataType.RELATION: {
      const targetNameSingular =
        fieldMetadataItem.relation?.targetObjectMetadata.nameSingular;

      if (!isObject(value) || !isDefined(targetNameSingular)) {
        return null;
      }

      const toChip = (target: Related) => {
        const objectNameSingular = target.object ?? targetNameSingular;
        const isMember =
          objectNameSingular === CoreObjectNameSingular.WorkspaceMember;

        return (
          <RecordAvatarChip
            key={target.id}
            objectNameSingular={objectNameSingular}
            record={relationRecord(target, objectNameSingular, context)}
            variant={isMember ? 'plain' : 'soft'}
            href={
              isMember
                ? undefined
                : getLinkToShowPage(objectNameSingular, { id: target.id })
            }
            onClick={
              isMember
                ? undefined
                : () => context.openRelatedRecord(objectNameSingular, target.id)
            }
            context={context}
          />
        );
      };

      return fieldMetadataItem.relation?.type === RelationType.ONE_TO_MANY ? (
        <div className={tagsClassName}>
          {((value as Partial<RelatedMany>).first ?? []).map(toChip)}
        </div>
      ) : (
        toChip(value as Related)
      );
    }
    case FieldMetadataType.ACTOR: {
      const actor = value as FieldActorValue;
      const member = isDefined(actor.workspaceMemberId)
        ? context.workspaceMemberById.get(actor.workspaceMemberId)
        : undefined;

      const sourceIcon = getActorSourceIcon(actor);
      const name = isDefined(member)
        ? `${member.name.firstName} ${member.name.lastName}`
        : actor.name;

      return actor.source === 'APPLICATION' ? (
        <ActorDisplay
          source={actor.source}
          workspaceMemberId={actor.workspaceMemberId}
          context={actor.context}
          name={name}
          avatarUrl={member?.avatarUrl}
        />
      ) : (
        <ScopeListChip
          name={name}
          variant="plain"
          avatar={
            isDefined(sourceIcon) ? (
              <AvatarOrIcon name={name} Icon={sourceIcon} />
            ) : (
              <ScopeListAvatar
                name={name}
                colorSeed={actor.workspaceMemberId ?? name}
                shape={isDefined(actor.workspaceMemberId) ? 'circle' : 'square'}
                src={getAbsoluteImageUrl(member?.avatarUrl ?? undefined)}
                theme={context.theme}
              />
            )
          }
        />
      );
    }
    case FieldMetadataType.SELECT:
    case FieldMetadataType.MULTI_SELECT: {
      const values = Array.isArray(value) ? value : [value];
      const options = (fieldMetadataItem.options ?? []).filter((option) =>
        values.includes(option.value),
      );

      return fieldMetadataItem.type === FieldMetadataType.SELECT ? (
        isDefined(options[0]) && (
          <SelectDisplay
            color={options[0].color as ThemeColor}
            label={options[0].label}
          />
        )
      ) : (
        <div className={tagsClassName}>
          {options.map((option) => (
            <ScopeListTag
              key={option.value}
              color={option.color as ThemeColor}
              label={option.label}
            />
          ))}
        </div>
      );
    }
    case FieldMetadataType.LINKS:
    case FieldMetadataType.EMAILS:
    case FieldMetadataType.PHONES:
      return (
        <ScopeListLinks
          type={fieldMetadataItem.type}
          value={value}
          clickAction={fieldMetadataItem.settings?.clickAction}
          openEmail={
            fieldMetadataItem.type === FieldMetadataType.EMAILS
              ? context.openEmail
              : undefined
          }
        />
      );
    case FieldMetadataType.CURRENCY:
      return (
        <CurrencyDisplay
          currencyValue={value as FieldCurrencyValue}
          fieldDefinition={
            formatFieldMetadataItemAsFieldDefinition({
              field: fieldMetadataItem,
              objectMetadataItem: context.objectMetadataItem,
            }) as FieldDefinition<FieldCurrencyMetadata>
          }
        />
      );
    case FieldMetadataType.ADDRESS:
      return (
        <span className={clippedClassName}>
          {formatAddressDisplay(
            value as Parameters<typeof formatAddressDisplay>[0],
            fieldMetadataItem.settings?.subFields,
          )}
        </span>
      );
    case FieldMetadataType.DATE:
    case FieldMetadataType.DATE_TIME:
      return (
        <span className={ellipsisClassName}>
          {cell.text}
          {context.isTimeZoneShown &&
            fieldMetadataItem.type === FieldMetadataType.DATE_TIME && (
              <TimeZoneAbbreviation instant={value as string} />
            )}
        </span>
      );
    case FieldMetadataType.BOOLEAN:
      return <BooleanDisplay value={value as boolean} />;
    case FieldMetadataType.ARRAY:
      return (
        <div className={shrinkingChipsClassName}>
          {(Array.isArray(value) ? value : []).map((item, index) => (
            <span key={`${item}-${index}`}>
              <ScopeListChip name={String(item)} variant="soft" avatar={null} />
            </span>
          ))}
        </div>
      );
    case FieldMetadataType.NUMBER:
    case FieldMetadataType.NUMERIC:
      return (
        <NumberCellContent
          value={value}
          fieldMetadataItem={fieldMetadataItem}
        />
      );
    case FieldMetadataType.TEXT:
      return (
        <span className={clampedClassName}>
          <span>{cell.text}</span>
        </span>
      );
    default:
      return <span className={clippedClassName}>{cell.text}</span>;
  }
};
