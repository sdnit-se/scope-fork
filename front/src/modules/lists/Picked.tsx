import { t } from '@lingui/core/macro';

/** How many are picked, beside the name of the list. */
export const Picked = ({ title, said }: { title: string; said: string }) => (
  <div style={{ display: 'flex', gap: 4 }}>
    <span style={{ color: 'var(--t-font-color-primary)' }}>{title}</span>
    {'->'}
    <span style={{ color: 'var(--t-font-color-tertiary)' }}>{t`${said} selected`}</span>
  </div>
);
