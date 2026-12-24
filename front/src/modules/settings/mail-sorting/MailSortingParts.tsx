import { t } from '@lingui/core/macro';
import { type ReactNode, useCallback, useState } from 'react';
import { createPortal } from 'react-dom';
import { Button, Dialog, Tag } from 'twenty-ui/primitives';
import { IconAlertTriangle, IconInfoCircle, IconX } from 'twenty-ui/icon';
import { themeCssVariables as theme, type ThemeColor } from 'twenty-ui/theme';
import { dot, notice, sheet, toast } from './mailSortingStyles';

export const useWidth = () => {
  const [width, setWidth] = useState(() => window.innerWidth);
  const measure = useCallback((node: HTMLElement | null) => {
    if (!node || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(([entry]) =>
      setWidth(entry.contentRect.width),
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  return [width, measure] as const;
};

type LabelBadgeProps = { name: string; color?: ThemeColor };
export const LabelBadge = ({ name, color = 'sky' }: LabelBadgeProps) => (
  <Tag
    color={color}
    weight="medium"
    startIcon={<i className={dot} style={{ background: theme.color[color] }} />}
  >
    <bdi>{name}</bdi>
  </Tag>
);

type NoticeProps = {
  tone?: 'neutral' | 'warning';
  children: ReactNode;
  action?: ReactNode;
  onDismiss?: () => void;
};
export const Notice = ({
  tone = 'neutral',
  children,
  action,
  onDismiss,
}: NoticeProps) => (
  <div
    className={notice}
    data-tone={tone}
    role={tone === 'warning' ? 'alert' : 'status'}
  >
    {tone === 'warning' ? (
      <IconAlertTriangle size={16} />
    ) : (
      <IconInfoCircle size={16} />
    )}
    <span>{children}</span>
    {action}
    {onDismiss && (
      <Button
        size="sm"
        variant="ghost"
        aria-label={t`Dismiss`}
        startIcon={<IconX />}
        onClick={onDismiss}
      />
    )}
  </div>
);

type SheetProps = { label: string; onClose: () => void; children: ReactNode };
export const Sheet = ({ label, onClose, children }: SheetProps) => (
  <Dialog.Root
    open
    onOpenChange={(open) => {
      if (!open) onClose();
    }}
  >
    <Dialog.Portal>
      <Dialog.Backdrop />
      <Dialog.Viewport>
        <div className={sheet}>
          <Dialog.Popup aria-label={label}>
            <Dialog.Close aria-label={t`Close`} />
            {children}
          </Dialog.Popup>
        </div>
      </Dialog.Viewport>
    </Dialog.Portal>
  </Dialog.Root>
);

type ToastProps = { children: ReactNode; onDone: () => void };
export const Toast = ({ children, onDone }: ToastProps) =>
  createPortal(
    <div
      className={toast}
      role="status"
      onAnimationEnd={(event) => {
        if (event.target === event.currentTarget) onDone();
      }}
    >
      {children}
    </div>,
    document.body,
  );
