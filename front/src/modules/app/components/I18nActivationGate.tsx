import { i18n } from '@lingui/core';
import { Fragment, type PropsWithChildren, useSyncExternalStore } from 'react';

const listen = (heard: () => void) => i18n.on('change', heard);

/** Nothing is drawn before there is a language to say it in, and another language draws all of it anew. */
export const I18nActivationGate = ({ children }: PropsWithChildren) => {
  const locale = useSyncExternalStore(listen, () => i18n.locale);

  return locale ? <Fragment key={locale}>{children}</Fragment> : null;
};
