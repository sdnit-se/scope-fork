import { css } from '@linaria/core';
import { isNonEmptyString } from '@sniptt/guards';
import { type SyntheticEvent, useSyncExternalStore } from 'react';
import { type ThemeType, themeCssVariables } from 'twenty-ui/theme';
import {
  getAvatarInitial,
  stringToThemeColorP3String,
} from 'twenty-ui/utilities';

import { type ScopeListPhoto } from '@/scope-list/utils/createScopeListPhotos';
import { getAbsoluteImageUrl } from '~/utils/image/getAbsoluteImageUrl';

const TWENTY_ICONS_URL = 'https://twenty-icons.com/';
const GOOGLE_ICONS_URL = 'https://www.google.com/s2/favicons?sz=64&domain=';
const GOOGLE_NO_ICON_WIDTH = 16;

const logosFromGoogle = new Set<string>();

const avatarClassName = css`
  align-items: center;
  border-radius: ${themeCssVariables.border.radius.xs};
  box-sizing: border-box;
  display: flex;
  flex-shrink: 0;
  font-size: 10px;
  height: 14px;
  justify-content: center;
  overflow: hidden;
  position: relative;
  user-select: none;
  width: 14px;

  &[data-shape='rounded-square'] {
    border-radius: ${themeCssVariables.border.radius.sm};
  }

  &[data-shape='circle'] {
    border-radius: 50%;
    corner-shape: round;
  }

  &:has(> img[data-loaded]) {
    background: none !important;

    & > span {
      visibility: hidden;
    }
  }
`;

const initialClassName = css`
  display: flex;
  font-weight: ${themeCssVariables.font.weight.medium};
`;

const imageClassName = css`
  height: 100%;
  inset: 0;
  object-fit: cover;
  opacity: 0;
  position: absolute;
  width: 100%;

  &[data-loaded] {
    opacity: 1;
  }
`;

const handleLoad = (event: SyntheticEvent<HTMLImageElement>) => {
  const image = event.currentTarget;

  if (
    image.src.startsWith(GOOGLE_ICONS_URL) &&
    image.naturalWidth <= GOOGLE_NO_ICON_WIDTH
  ) {
    image.style.display = 'none';
    return;
  }

  image.setAttribute('data-loaded', '');
};

const handleError = (event: SyntheticEvent<HTMLImageElement>) => {
  const image = event.currentTarget;

  if (image.src.startsWith(TWENTY_ICONS_URL)) {
    logosFromGoogle.add(image.src);
    image.referrerPolicy = 'no-referrer';
    image.src = image.src.replace(TWENTY_ICONS_URL, GOOGLE_ICONS_URL);
    return;
  }

  image.style.display = 'none';
};

type ScopeListAvatarProps = {
  name: string | undefined;
  colorSeed: string;
  shape: 'square' | 'rounded-square' | 'circle' | undefined;
  src: string | undefined;
  theme: ThemeType;
  photo?: ScopeListPhoto;
};

const FileImage = ({ photo }: { photo: ScopeListPhoto }) => {
  const url = useSyncExternalStore(photo.subscribe, photo.getSnapshot);
  return isNonEmptyString(url) ? (
    <img
      className={imageClassName}
      key={url}
      data-scope-photo=""
      src={getAbsoluteImageUrl(url)}
      alt=""
      onLoad={(event) => {
        photo.onLoad(url);
        handleLoad(event);
      }}
      onError={photo.onError}
    />
  ) : null;
};

export const ScopeListAvatar = ({
  photo,
  name,
  colorSeed,
  shape,
  src,
  theme,
}: ScopeListAvatarProps) => {
  const initial = getAvatarInitial(name);
  const shownSrc =
    isNonEmptyString(src) && logosFromGoogle.has(src)
      ? src.replace(TWENTY_ICONS_URL, GOOGLE_ICONS_URL)
      : src;

  return (
    <span
      className={avatarClassName}
      data-shape={shape}
      style={{
        color: initial
          ? stringToThemeColorP3String({
              string: colorSeed,
              variant: 12,
              theme,
            })
          : theme.font.color.tertiary,
        background: initial
          ? stringToThemeColorP3String({ string: colorSeed, variant: 4, theme })
          : theme.background.transparent.light,
      }}
    >
      <span className={initialClassName}>{initial || '-'}</span>
      {photo ? (
        <FileImage photo={photo} />
      ) : (
        isNonEmptyString(shownSrc) && (
          <img
            className={imageClassName}
            key={shownSrc}
            src={shownSrc}
            alt=""
            referrerPolicy={shownSrc === src ? undefined : 'no-referrer'}
            onLoad={handleLoad}
            onError={handleError}
          />
        )
      )}
    </span>
  );
};
