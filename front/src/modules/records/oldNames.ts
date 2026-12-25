import { many } from '@/records/kinds';

/** What kinds were called before. Addresses with these names stand in mail, notices and bookmarks, so they lead on for ever. */
const NOW: Record<string, string> = {
  attachment: 'file',
  candidateNote: 'sealed',
  jobApplication: 'application',
  kleerAssignment: 'assignment',
  kleerMonth: 'month',
  messageCampaign: 'mailing',
  messageList: 'list',
  messageListMember: 'listed',
  messageThread: 'thread',
  noteTarget: 'about',
  opportunity: 'deal',
  recruitingJob: 'opening',
  taskTarget: 'about',
  websiteForm: 'form',
  workspaceMember: 'member',
};

export const nameNow = (kind: string) =>
  Object.hasOwn(NOW, kind) ? NOW[kind] : kind;

/** The same for the address of a list, such as `opportunities`. */
export const listNow = (kinds: string) => {
  const kind = Object.keys(NOW).find((name) => many(name) === kinds);

  return kind === undefined ? kinds : many(NOW[kind]);
};
