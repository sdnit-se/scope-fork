import { t } from '@lingui/core/macro';
import { doNotTranslate } from 'twenty-shared/i18n';
import type { ThemeColor } from 'twenty-ui/theme';
import { type Label, type Mail } from './useMailSorting';
type BuiltIn = { name: string; color: ThemeColor };
export const defaults = (): Record<string, BuiltIn> => ({
  kunder: { name: t`Customers`, color: 'blue' },
  uppdrag: { name: t`Assignments`, color: 'purple' },
  kandidater: { name: t`Candidates`, color: 'pink' },
  moten: { name: t`Meetings`, color: 'turquoise' },
  ekonomi: { name: t`Finance`, color: 'green' },
  aviseringar: { name: t`Notifications`, color: 'gray' },
  nyhetsbrev: { name: t`Newsletters`, color: 'orange' },
  saljmail: { name: t`Sales pitches`, color: 'red' },
});
export const defaultLabels = (): Label[] =>
  Object.entries(defaults()).map(([key, { name }]) => ({
    key,
    name,
    on: true,
    leaves: false,
    rules: [],
    asks: '',
  }));
export const newLabel = (): Label => ({
  key: crypto.randomUUID(),
  name: '',
  on: true,
  leaves: false,
  rules: [{ field: 'from', contains: '' }],
  asks: '',
});
export const descriptions = (): Record<string, string> => ({
  kunder: t`Messages written to you by a customer or prospect, whatever the topic.`,
  uppdrag: t`Requests for consultants and updates from brokers, job portals and procurement teams.`,
  kandidater: t`Messages from or about job applicants and consultants being proposed for assignments.`,
  moten: t`Calendar invitations, responses, changes and cancellations.`,
  ekonomi: t`Invoices, receipts, payment reminders, expenses, payroll, taxes and bank notices.`,
  aviseringar: t`Automatic updates from services and tools.`,
  nyhetsbrev: t`Newsletters, ads, offers and event invitations sent to a large audience.`,
  saljmail: t`Someone you don’t know wants to sell you something or book a meeting.`,
});

/** Fifteen invented mails, which show how sorting works before anything is connected. */
export const getExample = (): { labels: Label[]; mails: Mail[] } => {
  const taskboard = 'notifications@taskboard';
  const invoices = 'invoices@haldenenergi';
  const karin = 'karin.ek@haldenenergi';
  type Envelope = [string, string, string, string, string?];
  const envelopes = doNotTranslate<Envelope[]>([
    ['Karin Ek', karin, 'kunder project', 'customer', 'reply'],
    ['Taskboard', taskboard, 'aviseringar project', 'notification', 'asked'],
    ['Mira Lund', 'mira.lund@yourcompany', 'moten', 'meeting'],
    ['PayFlow', 'receipts@payflow', 'ekonomi', 'invoice', 'money'],
    ['Brokerly', 'requests@brokerly', 'uppdrag', 'assignment'],
    ['Devweekly', 'hello@devweekly', 'nyhetsbrev', 'newsletter'],
    ['CloudHost', 'info@cloudhost', 'aviseringar', 'notification', 'now'],
    ['Oskar Brandt', 'oskar@nordkvistbygg', 'kunder', 'inquiry'],
    ['Taskboard', taskboard, 'aviseringar', 'notification'],
    ['Elin Sjö', 'elin.sjo@fastmail', '', ''],
    ['Sami Korpela', 'sami.korpela@mail', 'kandidater', 'profile'],
    ['GrowthLoop', 'max@growthloop', 'saljmail', 'pitch'],
    ['CloudHost', 'news@cloudhost', 'nyhetsbrev', 'newsletter'],
    ['Mira Lund', 'mira.lund@yourcompany', '', 'colleague'],
    ['Halden Energi', invoices, 'ekonomi project', 'invoice', 'money'],
  ]);
  const subjects = [
    t`Re: Plan for March`,
    t`(Halden rollout) Jonas assigned you: Order test devices`,
    t`Invitation: Pricing review, Thursday 13:00`,
    t`Receipt for invoice 20418`,
    t`New assignment: Cloud architect, 6 months, Gothenburg`,
    t`The week in infrastructure`,
    t`Your sign-in code is 481 220`,
    t`Quote for managed hosting`,
    t`Your weekly summary`,
    t`Hi`,
    t`Application: senior developer`,
    t`Quick question about your outbound`,
    t`Updates to our terms`,
    t`Lunch on Friday?`,
    t`Invoice 7731 for February`,
  ];
  const snippets = [
    t`Thanks, the plan looks good. Can we move the workshop to the week after Easter?`,
    t`Jonas Wide assigned this to you. Due Friday.`,
    t`Mira Lund invited you to Pricing review.`,
    t`Your payment of 12 400 SEK has been received.`,
    t`Start 1 February. Reply with profiles by Friday.`,
    t`Five things worth reading this week.`,
    t`Use this code within 10 minutes.`,
    t`Hi! We talked at the fair. Could you send a quote for 40 users?`,
    t`12 tasks completed, 3 overdue.`,
    t`Hi! Are you the right person to talk to about the spring event?`,
    t`I saw your opening and attach my CV.`,
    t`Do you have 15 minutes next week?`,
    t`We are updating our terms of service on 1 January.`,
    t`The new place on the corner?`,
    t`Invoice for the rollout workshops, due in 30 days.`,
  ];

  const names = { ...defaults(), project: { name: t`Halden rollout` } };
  const no = {
    list: false,
    automated: false,
    no_reply: false,
    calendar: false,
    from_own_domain: false,
  };

  return {
    labels: Object.entries(names).map(([key, { name }]) => ({
      key,
      name,
      on: true,
      leaves: key === 'nyhetsbrev',
      rules: [],
      asks: '',
    })),
    mails: envelopes.map(
      ([name, address, tags, fact, held = null], index): Mail => {
        const labels = tags.split(' ').filter(Boolean);
        const mail = {
          id: String(index),
          thread: '',
          from: { name, address: address + '.example' },
          to_me: 'direct',
          recipients: [],
          at: new Date(Date.now() - index * 3_600_000).toISOString(),
          date: '',
          subject: subjects[index],
          begins: snippets[index],
          reply: false,
          inbox: true,
          starred: false,
          says: no,
        };

        return {
          ...mail,
          labels,
          leaves: labels.includes('nyhetsbrev'),
          held,
          outcome: tags ? 'labelled' : fact ? 'alone' : 'undecided',
          why: {
            who: fact === 'customer' ? fact : null,
            what: fact === 'customer' ? null : fact,
            by: labels.map((key) => ({
              key,
              by: key !== 'project' ? 'kind' : index === 1 ? 'rule' : 'ask',
            })),
          },
          unasked: [],
          evidence: {
            mail,
            sender: 'unknown',
            seen: {
              who: '',
              sure_who: 0,
              what: '',
              sure_what: 0,
              needs_me: 0,
              now: 0,
              money: 0,
              recruiting: 0,
              many: 0,
            },
            scores: [],
          },
        };
      },
    ),
  };
};
