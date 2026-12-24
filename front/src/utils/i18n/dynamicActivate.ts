import { i18n } from '@lingui/core';
import { compileMessage } from '@lingui/message-utils/compileMessage';
import {
  APP_LOCALES,
  getLocaleTextDirection,
  SOURCE_LOCALE,
} from 'twenty-shared/translations';

// The catalogues are compiled when they are made. The areas' words are not, nor an English text that no catalogue has.
const compiled = new Map<string, ReturnType<typeof compileMessage>>();

i18n.setMessagesCompiler((text) => {
  const message = compiled.get(text) ?? compileMessage(text);
  compiled.set(text, message);

  return message;
});

export const dynamicActivate = async (locale: keyof typeof APP_LOCALES) => {
  if (!Object.values(APP_LOCALES).includes(locale)) {
    console.warn(`Invalid locale "${locale}", defaulting to "en"`);
    locale = SOURCE_LOCALE;
  }
  const { messages } = await import(`../../locales/generated/${locale}.ts`);
  i18n.load(locale, messages);
  if (locale === APP_LOCALES['sv-SE']) {
    const { swedish } = await import('~/areas/swedish');
    i18n.load(locale, swedish(messages));
  }
  i18n.activate(locale);

  document.documentElement.lang = locale;
  document.documentElement.dir = getLocaleTextDirection(locale);
};
