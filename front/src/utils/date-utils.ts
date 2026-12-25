import { isDate, isNumber, isString } from '@sniptt/guards';
import {
  formatDistanceToNow,
  isValid,
  parseISO,
  type Locale,
} from 'date-fns';

import { Temporal } from 'temporal-polyfill';

import { CustomError } from 'twenty-shared/utils';
import { doNotTranslate } from 'twenty-shared/i18n';

import { i18n } from '@lingui/core';
import { t } from '@lingui/core/macro';
import { logError } from './logError';

// TODO: review all of this with Temporal
// - also break down this into small files
export const parseDate = (dateToParse: Date | string | number): Date => {
  if (dateToParse === 'now') return new Date();

  let formattedDate: Date | null = null;

  if (dateToParse === '' || dateToParse === 0) {
    throw new CustomError(
      doNotTranslate(`Invalid date passed to formatPastDate: "${dateToParse}"`),
      'INVALID_DATE_FORMAT',
    );
  } else if (isString(dateToParse)) {
    formattedDate = parseISO(dateToParse);
  } else if (isDate(dateToParse)) {
    formattedDate = dateToParse;
  } else if (isNumber(dateToParse)) {
    formattedDate = new Date(dateToParse);
  }

  if (!formattedDate) {
    throw new CustomError(
      doNotTranslate(`Invalid date passed to formatPastDate: "${dateToParse}"`),
      'INVALID_DATE_FORMAT',
    );
  }

  if (!isValid(formattedDate)) {
    throw new CustomError(
      doNotTranslate(`Invalid date passed to formatPastDate: "${dateToParse}"`),
      'INVALID_DATE_FORMAT',
    );
  }

  return formattedDate;
};

export const beautifyPastDateRelativeToNow = (
  pastDate: Date | string | number,
  locale?: Locale,
) => {
  try {
    const parsedDate = parseDate(pastDate);
    const now = new Date();
    const diffInSeconds = Math.abs(
      (now.getTime() - parsedDate.getTime()) / 1000,
    );

    if (diffInSeconds < 30) {
      return t`now`;
    }

    return formatDistanceToNow(parsedDate, {
      addSuffix: true,
      locale,
      includeSeconds: true,
    });
  } catch (error) {
    logError(error);
    return '';
  }
};

/** Whether the day of a moment is over, where its reader is. */
export const isBeforeToday = (at: string, timeZone: string) =>
  Temporal.PlainDate.compare(
    Temporal.Instant.from(at).toZonedDateTimeISO(timeZone).toPlainDate(),
    Temporal.Now.plainDateISO(timeZone),
  ) < 0;

export const formatToHumanReadableDate = (date: Date | string) => {
  const parsedJSDate = parseDate(date);

  return i18n.date(parsedJSDate, { dateStyle: 'medium' });
};
