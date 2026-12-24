import { doNotTranslate } from 'twenty-shared/i18n';

/** What came from the program before the old one as plain history had a title of its own and nothing else to know it by. */
const HUBSPOT_RECORD_TITLES = doNotTranslate([
  'hubspot history',
  'hubspot contact-create attribution',
  'hubspot revenue attribution',
  'hubspot association',
]);

const HUBSPOT_RECORD_TITLE_PREFIXES = doNotTranslate([
  'hubspot form:',
  'hubspot company segment:',
  'hubspot deal segment:',
  'hubspot quote templates',
  'hubspot sales template (archived)',
  'hubspot workflow (archived',
  'hubspot marketing event:',
  'hubspot migration',
]);

const UPDATED_SUFFIX = doNotTranslate(' (updated)');

export const isOldHistory = (title: unknown) => {
  const name = String(title ?? '')
    .trim()
    .toLowerCase();
  const whole = name.endsWith(UPDATED_SUFFIX)
    ? name.slice(0, -UPDATED_SUFFIX.length)
    : name;

  return (
    HUBSPOT_RECORD_TITLES.includes(whole) ||
    HUBSPOT_RECORD_TITLE_PREFIXES.some((prefix) => whole.startsWith(prefix))
  );
};
