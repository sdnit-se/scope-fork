import { getChipLabel } from '@/ui/field/display/utils/getChipLabel';
import { getLinkToShowPage } from '@/object-metadata/utils/getLinkToShowPage';
import { Face } from '@/file/components/Face';
import { LinkChip } from '@/ui/navigation/link/components/LinkChip/LinkChip';
import { t } from '@lingui/core/macro';
import { isNonEmptyString } from '@sniptt/guards';
import { Chip } from 'twenty-ui/primitives/data-display';

type MentionRecordChipProps = {
  recordId: string;
  objectNameSingular: string;
  label: string;
};

export const MentionRecordChip = ({
  recordId,
  objectNameSingular,
  label,
}: MentionRecordChipProps) => {
  if (!isNonEmptyString(objectNameSingular)) {
    return <Chip variant="plain" aria-disabled>{t`Unknown object`}</Chip>;
  }

  if (!isNonEmptyString(recordId)) {
    return <Chip variant="plain" aria-disabled>{t`Deleted record`}</Chip>;
  }

  const linkToShowPage = getLinkToShowPage(objectNameSingular, {
    id: recordId,
  });

  return (
    <LinkChip
      to={linkToShowPage}
      variant="soft"
      startElement={
        <Face size="sm" name={label} colorSeed={recordId} shape="circle" />
      }
    >
      {getChipLabel(label).content}
    </LinkChip>
  );
};
