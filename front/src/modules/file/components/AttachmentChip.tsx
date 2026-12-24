import { AvatarOrIcon } from '@/ui/field/display/components/internal/AvatarOrIcon/AvatarOrIcon';
import { t } from '@lingui/core/macro';
import { LightIconButton } from 'twenty-ui/components/input';
import { IconX } from 'twenty-ui/icon';
import { Chip } from 'twenty-ui/primitives/data-display';

import { fileCategory } from '@/file/utils/fileCategory';
import { FILE_LOOKS } from '@/file/utils/fileLooks';
import { useTheme } from 'twenty-ui/theme';

const ATTACHMENT_CHIP_MAX_WIDTH = 140;

type AttachmentChipProps = {
  file: { id: string; name: string };
  onRemove: () => void;
  readonly?: boolean;
};

export const AttachmentChip = ({
  file,
  onRemove,
  readonly = false,
}: AttachmentChipProps) => {
  const theme = useTheme();
  const { Icon, color } = FILE_LOOKS[fileCategory(file.name)];

  const handleChipClick = (event: React.MouseEvent) => {
    event.stopPropagation();
  };

  const handleRemoveClick = (event: React.MouseEvent) => {
    event.stopPropagation();
    onRemove();
  };

  return (
    <Chip
      variant="soft"
      clickable={false}
      maxWidth={ATTACHMENT_CHIP_MAX_WIDTH}
      onClick={handleChipClick}
      startElement={
        <AvatarOrIcon
          Icon={Icon}
          IconBackgroundColor={theme.color[color]}
        />
      }
      endElement={
        !readonly && (
          <LightIconButton
            size="xs"
            emphasis="subtle"
            aria-label={t`Remove ${file.name}`}
            onClick={handleRemoveClick}
          >
            <IconX />
          </LightIconButton>
        )
      }
    >
      {file.name}
    </Chip>
  );
};
