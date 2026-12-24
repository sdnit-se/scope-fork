import { Button } from '@ui/primitives/input/Button/Button';

import { type BannerActionProps } from '../types/BannerActionProps';

export const BannerAction = (props: BannerActionProps) => (
  <Button {...props} size="sm" variant="outline" color="inherit" />
);
