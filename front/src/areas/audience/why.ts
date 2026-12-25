import { plural, t } from '@lingui/core/macro';

import { word } from '~/areas/word';

/** Why somebody on a list gets no mailing, in the words of whoever looks. */
export const whyNot = (why: string) =>
  ({
    no_address: t`Has no mail address`,
    bad_address: t`Has an address that mail cannot go to`,
    twice: t`The same address is on the list already`,
    stopped: t`Mail to the address has bounced, or somebody complained`,
    blocked: t`A colleague has stopped mailings to them`,
    no_consent: t`Has not said yes to newsletters`,
    said_no: t`Has said no to mailings`,
    private: t`Is a private address`,
    candidate: t`Is a candidate`,
    closed: t`Cannot be shown to you`,
  })[why] ?? why;

/** Why nothing at all is sent to an address. Another reason came along from another system in words of its own. */
export const whyStopped = (why: string | null) =>
  why === 'bounced'
    ? t`mail there has bounced`
    : why === 'complained'
      ? t`whoever has it has reported mail as spam`
      : (why ?? t`for a reason that nobody wrote down`);

/** Who wrote down a yes or a no, when that was no colleague. */
export const toldBy = (who: string) =>
  who === 'recipient'
    ? t`the person themselves`
    : who === 'import'
      ? t`an import`
      : /^website/.test(who)
        ? t`the website`
        : word(who);

/** How many are on a list, and how many of them a newsletter would reach. */
export const counted = (people: number, reached: number) =>
  `${plural(people, { one: '# person is on the list.', other: '# people are on the list.' })} ${plural(
    reached,
    {
      0: 'A newsletter reaches none of them now.',
      one: 'A newsletter reaches # of them now.',
      other: 'A newsletter reaches # of them now.',
    },
  )}`;
