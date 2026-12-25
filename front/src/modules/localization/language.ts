import { i18n } from '@lingui/core';
import { compileMessage } from '@lingui/message-utils/compileMessage';

export const LANGUAGES = { 'sv-SE': 'Svenska', en: 'English' };

export type Language = keyof typeof LANGUAGES;

const compiled = new Map<string, ReturnType<typeof compileMessage>>();

// A text is made ready the first time it is shown.
i18n.setMessagesCompiler((text) => {
  const message = compiled.get(text) ?? compileMessage(text);
  compiled.set(text, message);

  return message;
});

/** The one of the two that somebody reads, as the server has it in its letters: Swedish, or else English. */
export const languageOf = (language: string): Language =>
  language.startsWith('sv') ? 'sv-SE' : 'en';

/**
 * English as it is written where the reader's computer says that they are, as dates and numbers stand in the lists already: 19:00 on 8 October
 * in Sweden, and 7:00 PM on October 8 in America.
 */
const written = (language: Language) =>
  language === 'en'
    ? `en-${new Intl.Locale(navigator.language || 'en').maximize().region}`
    : language;

let wanted: Language;

/** Has everything said in a language. The English stands in the code itself. */
export const speak = async (language: Language) => {
  wanted = language;
  const messages =
    language === 'en' ? {} : (await import('~/areas/swedish')).words;

  const locale = written(language);

  // Whoever signs in may read another language than the browser, whose words are still on their way.
  if (language !== wanted || locale === i18n.locale) return;
  i18n.loadAndActivate({ locale, messages });
  document.documentElement.lang = language;
};
