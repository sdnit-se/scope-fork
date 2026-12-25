import { isDate, isNumber, isString } from '@sniptt/guards';
import {
  differenceInCalendarDays,
  formatDistanceToNow,
  isValid,
  parseISO,
  type Locale,
} from 'date-fns';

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

export const hasDatePassed = (date: Date | string | number) => {
  try {
    const parsedDate = parseDate(date);

    return differenceInCalendarDays(new Date(), parsedDate) >= 1;
  } catch (error) {
    logError(error);
    return false;
  }
};

export const formatToHumanReadableDate = (date: Date | string) => {
  const parsedJSDate = parseDate(date);

  return i18n.date(parsedJSDate, { dateStyle: 'medium' });
};
