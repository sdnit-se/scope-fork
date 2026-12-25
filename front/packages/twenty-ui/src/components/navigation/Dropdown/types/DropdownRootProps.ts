import { type ReactNode } from 'react';

import { type DropdownDismissEvent } from './DropdownDismissEvent';
import { type DropdownType } from './DropdownType';

export type DropdownRootProps = {
  children: ReactNode;
  type: DropdownType;
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  onEscapeKeyDown?: (event: DropdownDismissEvent) => void;
  onInteractOutside?: (event: DropdownDismissEvent) => void;
  /** Whether the press that closes it does what it does there too. Without this it only closes. */
  isPressPassedOn?: (target: Element | null) => boolean;
  multiple?: boolean;
  defaultPage?: string;
};
