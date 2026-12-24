import { fileCategory } from '@/file/utils/fileCategory';
import { FILE_LOOKS } from '@/file/utils/fileLooks';
import { AvatarOrIcon } from '@/ui/field/display/components/internal/AvatarOrIcon/AvatarOrIcon';
import { styled } from '@linaria/react';
import { isNonEmptyString } from '@sniptt/guards';
import { useState } from 'react';
import { FILE_CATEGORIES } from 'twenty-shared/types';
import { useTheme, themeCssVariables } from 'twenty-ui/theme';

type FileIconSize = 'small' | 'medium';

const THUMBNAIL_SIZE_PX_BY_FILE_ICON_SIZE: Record<FileIconSize, number> = {
  small: 14,
  medium: 24,
};

const StyledIconContainer = styled.div<{
  background: string;
}>`
  align-items: center;
  background: ${({ background }) => background};
  border-radius: ${themeCssVariables.border.radius.sm};
  color: ${themeCssVariables.grayScale.gray1};
  display: flex;
  flex-shrink: 0;
  justify-content: center;
  padding: 5px;
`;

const StyledThumbnail = styled.img<{ sizePx: number }>`
  border-radius: ${themeCssVariables.border.radius.sm};
  flex-shrink: 0;
  height: ${({ sizePx }) => sizePx}px;
  object-fit: cover;
  width: ${({ sizePx }) => sizePx}px;
`;

type FileIconProps = {
  name: string;
  size?: FileIconSize;
  thumbnailUrl?: string;
};

export const FileIcon = ({
  name,
  size = 'medium',
  thumbnailUrl,
}: FileIconProps) => {
  const theme = useTheme();
  const category = fileCategory(name);
  const { Icon, color } = FILE_LOOKS[category];
  const [failedThumbnailUrl, setFailedThumbnailUrl] = useState<string>();

  const shouldRenderThumbnail =
    category === FILE_CATEGORIES.IMAGE &&
    isNonEmptyString(thumbnailUrl) &&
    failedThumbnailUrl !== thumbnailUrl;

  if (shouldRenderThumbnail) {
    return (
      <StyledThumbnail
        alt=""
        aria-hidden
        sizePx={THUMBNAIL_SIZE_PX_BY_FILE_ICON_SIZE[size]}
        src={thumbnailUrl}
        onError={() => setFailedThumbnailUrl(thumbnailUrl)}
      />
    );
  }

  if (size === 'small') {
    return (
      <AvatarOrIcon Icon={Icon} IconBackgroundColor={theme.color[color]} />
    );
  }

  return (
    <StyledIconContainer background={theme.color[color]}>
      <Icon size={theme.icon.size.sm} stroke={theme.icon.stroke.sm} />
    </StyledIconContainer>
  );
};
