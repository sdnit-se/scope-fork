export interface Find {
  kind: string
  /** Which fields to give. When left out, all of the kind's own that you may see. */
  fields?: Array<string> | null
  where?: Where | null
  /** Fields to sort by. `-amount` puts the largest first. Empty values come last either way. */
  order?: Array<string> | null
  /** At most 2,000. 100 when left out. */
  limit?: number | null
  /** The id of the last row you have. */
  after?: Id | null
  /** Rows to pass over, for a list that jumps. */
  skip?: number | null
  /** Look in the trash instead. */
  trashed?: boolean
}

/** One test on a field, or several joined. A value may be `"me"` for a colleague. A day or a time may be counted from now, in the zone of whoever asks: `"now"`, `"today"`, or the first moment of this `"hour"`, `"week"`, `"month"`, `"quarter"` or `"year"`, and so many hours, days, weeks, months or years from it, such as `"now-2h"`, `"month+1m"` or `"year-1y"`. `"-30d"` alone is counted from today. */
export interface Where {
  all?: Array<Where> | null
  any?: Array<Where> | null
  /** None of these may fit. An empty value fits no test, so a record without one passes. */
  none?: Array<Where> | null
  /** Has this text somewhere in what you may see of it, or in the name of a record that it links to. Each row then says in `matched` in which fields, with a few words around it. */
  words?: string | null
  /** A field, or a field of the record it links to, such as `company.customer`. */
  field?: string | null
  /** Equal to this, or to one of these. Of a field that holds several, one in common is enough. */
  is?: unknown | null
  /** Not equal to this, nor to any of these. An empty value passes. */
  not?: unknown | null
  /** Holds this text anywhere, or this choice. */
  has?: string | null
  /** This much or later. */
  from?: unknown | null
  /** Less or earlier than this. */
  before?: unknown | null
  /** This much or less, or this day or an earlier one. */
  to?: unknown | null
  /** Empty, or not. */
  empty?: boolean | null
}

/** A UUID. */
export type Id = string

/** `rests` are the kinds the answer rests on: ask again when one of them is heard of. */
export interface Found {
  rows: unknown
  rests: Array<string>
}

/** What to work out over the records that fit. */
export interface Total {
  kind: string
  where?: Where | null
  /** One answer for each value of this field, or of a field of the record it links to, such as `company.sort`. A record that has several choices counts for each of them. */
  by?: string | null
  /** For a date or a time: one answer for each stretch, named by its first day where you are. */
  per?: Per | null
  /** Within each of those, one for each value of this field too. The answer calls it `then`. */
  then?: string | null
  then_per?: Per | null
  /** Fields to add up. Money comes as one sum for each currency. */
  sum?: Array<string> | null
  /** What else to work out. The answer has each under both its words, such as `average_amount`. */
  figures?: Array<Figure> | null
  /** Over what lies in the trash instead. */
  trashed?: boolean
}

/** How long a stretch of time is, when an answer is given for each. */
export type Per = | "day" | "week" | "month" | "quarter" | "year" | "weekday" | "month_of_year" | "quarter_of_year"

export interface Figure {
  works: Works
  field: string
}

/** What can be worked out from the values of a field. Empty ones are passed over. */
export type Works = | "average" | "least" | "most" | "different" | "filled" | "yes"

export interface Totals {
  groups: unknown
  rests: Array<string>
}

/** Words, or the beginnings of words, to look for in every kind. */
export interface Search {
  words: string
  /** Only records of these kinds. */
  kinds?: Array<string> | null
  limit?: number | null
}

export interface Hits {
  hits: Array<Hit>
}

export interface Hit {
  id: Id
  kind: string
  name: string
}

/** What has changed since `after`, or on one record from the beginning. With `around`, what was linked to it and taken off too, and the files on it. With `before`, the thousand lines before that one, the newest first. */
export interface Since {
  after?: number | null
  before?: number | null
  record?: Id | null
  around?: boolean
}

export interface Lines {
  changes: Array<Told>
}

/** A line of history as `by` may see it. */
export interface Told {
  n: number
  at: string
  kind: string
  id: Id
  /** The call it was part of, which `undo` can take back. */
  call?: Id | null
  /** The colleague who did it or let it be done. */
  who?: string | null
  /** The agent, key or import it was done through. */
  via?: string | null
  /** Why Scope did it, when it followed from something else. */
  rule?: string | null
  was?: unknown | null
  now?: unknown | null
}

export interface Nothing {
}

export interface Shapes {
  kinds: Array<Kind>
}

export interface Kind {
  name: string
  words: string
  /** What one of them is called. */
  single?: string | null
  icon?: string | null
  description?: string | null
  /** Where a record opens: `beside` the list or on a `page` of its own. Empty is as each person has it. */
  opens?: string | null
  /** The field that a record is called by. */
  label: string
  may: Array<string>
  /** Which rows the caller may see, in SQL. */
  guarded?: string
  fields: Array<Field>
}

export interface Field {
  name: string
  words: string
  icon?: string | null
  description?: string | null
  type: Holds
  links?: string | null
  choices?: Array<Choice> | null
  /** How a screen writes it. */
  shown?: unknown | null
  formula?: string | null
  /** The fields a worked out value comes from. */
  reads?: Array<string> | null
  /** For a phone number: the country in which it needs no code, as two letters. */
  country?: string | null
  /** How the linked record is named in SQL, when the caller may see it. */
  named?: string | null
  /** Whether two records may not share it. */
  one: boolean
  needed: boolean
  fixed: boolean
  /** Whether every kind has it. */
  common: boolean
  /** Whether the caller may write it. */
  sets: boolean
}

/** What a field holds. */
export type Holds = | "text" | "prose" | "email" | "emails" | "phone" | "phones" | "web" | "money" | "number" | "flag" | "date" | "time" | "choice" | "choices" | "link" | "any" | "links" | "data" | "secret" | "id"

/** One value a choice may have. `is` never changes, and the rest may at any time. */
export interface Choice {
  is: string
  words?: string | null
  color?: string | null
  retired?: boolean | null
  /** What a new record has when nobody says. Of several the first counts, unless the field holds several. */
  usual?: boolean | null
}

export interface Me {
  member?: Id | null
  via?: string | null
  roles: Array<string>
  zone: string
}

export interface Changes {
  changes: Array<Change>
}

export interface Change {
  kind: string
  /** The record. To make one, choose a new UUID and set `make`. */
  id?: Id | null
  /** Every record that fits, instead of one. */
  where?: Where | null
  make?: boolean
  /** Fields and their new values. `null` empties a field. */
  set?: unknown | null
  /** Into the trash, or back out of it. */
  trash?: boolean | null
  /** The values you saw in the fields you set. Refused as `moved` if somebody has changed one of them since. */
  from?: unknown | null
}

/** How many records were touched. */
export interface Touched {
  touched: number
}

export interface Undo {
  call: Id
  /** Others that are taken back with it, such as two changes of the same field, the one after the other. */
  also?: Array<Id>
}

export interface Erase {
  id: Id
}

export interface Jobs {
  jobs: Array<Job>
  rests: Array<string>
}

export interface Job {
  id: Id
  does: string
  /** `waiting`, `under way`, `unsure` or `stopped`. */
  state: string
  why?: string | null
  tries: number
  due?: string | null
  at: string
}

export interface ThisJob {
  job: Id
}

export interface ActivityTimeline {
  record: Id
  /** For what is older: the `more` of the answer before. */
  before?: number | null
}

export interface ActivityHappenings {
  entries: Array<ActivityEntry>
  more?: number | null
  rests: Array<string>
}

export interface ActivityEntry {
  /** When it was, and for a note when that was that it tells of. */
  at: string
  did: ActivityDid
  /** What it was done to: the record itself, or the note, the task or the file that is linked to it. */
  kind: string
  id: Id
  name?: string | null
  /** The kind of note. */
  sort?: string | null
  who?: string | null
  via?: string | null
  rule?: string | null
  /** What `undo` takes back, the last first. Nothing that came from the old program can be. */
  calls: Array<Id>
  fields: Array<ActivityField>
}

export type ActivityDid = | "made" | "changed" | "trashed" | "restored" | "linked" | "unlinked"

/** A link is told with its name, and with nothing when that is closed to you or gone. */
export interface ActivityField {
  name: string
  was: unknown
  now: unknown
}

/** What came to a door. */
export interface Visit {
  method: string
  /** What stood where the door's address has names, without `%`. */
  names: Array<string>
  query: string
  /** The header fields as they came, a line each. */
  head: string
  /** In base64, since it may be anything. */
  content: string
}

/** What the visitor gets. `content` is in base64 when `packed` is set. */
export interface Page {
  status: number
  kind?: string
  content?: string
  packed?: boolean
  /** Other header fields, such as `location` and `set-cookie`. */
  head?: Array<Header>
  /** What comes after `content`, when a file is too large to be sent at once. */
  rest?: Rest | null
}

export interface Header {
  name: string
  value: string
}

/** The bytes of a file that are still to come. They are read a part at a time while the visitor takes them, each with the rights that the visitor has at that moment. */
export interface Rest {
  file: string
  from: number
  to: number
}

export interface FilesFinish {
  id: Id
  /** The record it is on. */
  on: Id
  /** How many bytes were sent. */
  size: number
  /** Whether it becomes the picture of that record, or the logo when that is the setting `logo`. */
  picture?: boolean
}

export interface FilesDropPicture {
  of: Id
}

export interface FilesPictures {
  /** Records of any kind, at most 2,000. */
  of: Array<Id>
}

export interface FilesSeen {
  pictures: Array<FilesPicture>
  rests: Array<string>
}

export interface FilesPicture {
  of: Id
  file: Id
}

export interface FormsSortForm {
  submission: Id
}

export interface FormsAssignForm {
  submission: Id
  /** The colleague who is to answer. */
  to: Id
}

export interface FormsDealForm {
  submission: Id
  /** The company and the form when it is left out. */
  name?: string | null
  /** You when it is left out. */
  owner?: Id | null
}

export interface FormsDealMade {
  deal: Id
}

export interface GmailConnect {
  /** `read`, `send` or `sort`. */
  purpose: string
  /** For sorting: ask to change labels too, and not only to read. */
  changes?: boolean
}

export interface GmailThere {
  url: string
}

export interface GmailDisconnect {
  connection: Id
}

/** An account at one Google client. Whether ending one connection ends all that the same account gave the same client is not known, so Google is told of any only when none of them is used any more. Then all of them are ended, whichever way it is. */
export interface GmailGiven {
  account: string
  client: string
}

export interface InboxContents {
  /** Also those that are set aside or dismissed, which say so. */
  items: Array<InboxItem>
  /** How many wait and are not read. */
  unread: number
  /** Kinds of record that you may see, but not all that the inbox has to know of them. */
  missing: Array<string>
  rests: Array<string>
}

export interface InboxItem {
  /** Its name here, such as `task:` and the id. */
  what: string
  kind: string
  id: Id
  title: string
  /** Whom or what it is about: a person and their company, the form, the opening. */
  about: string
  /** Whom a task is about. */
  person?: Id | null
  /** Its state or stage, in the words that the company uses. */
  state: string
  /** When it came, or last changed. */
  at?: string | null
  /** When it should be done, where there is such a time. */
  due?: string | null
  late: boolean
  /** What it stands for now. Dismissed as this, it is away until something about it changes. */
  facts: string
  read: boolean
  until?: string | null
  dismissed: boolean
}

export interface InboxMark {
  /** The item's name, such as `task:` and the id. */
  what: string
  read?: boolean | null
  /** Set aside until then. */
  until?: string | null
  /** Dismissed as this, which is what the item has as its `facts`. */
  dismissed_as?: string | null
  /** Into the inbox again, from wherever it was put away. */
  back?: boolean
}

export interface LettersSendLetter {
  letter: Id
}

export interface LettersSettleLetter {
  letter: Id
  /** Whether it arrived. If not, it is sent again. */
  arrived: boolean
}

/** A record that a mail is about: a `person`, a `company` or a `deal`. */
export interface MailAbout {
  id: Id
}

export interface MailBegun {
  /** The address that you send from, or else why you cannot. */
  sends?: string | null
  no_sending?: string | null
  /** The mailbox that can be searched, or else why it cannot. */
  reads?: string | null
  no_reading?: string | null
  senders: Array<MailSender>
  to: Array<string>
  /** Those at the company who can be chosen, when there are several. */
  people: Array<MailPerson>
  /** The latest mail that can be answered. */
  threads: Array<MailEarlier>
  /** Yours that nobody knows the end of. */
  unsure: Array<MailEarlier>
}

/** An address that Gmail lets somebody send from. */
export interface MailSender {
  address: string
  name: string
  reply_to: string
  usual: boolean
}

/** Somebody a mail is from or to. */
export interface MailPerson {
  address: string
  name: string
}

export interface MailEarlier {
  note: Id
  subject: string
  at?: string | null
}

/** A mail as it is being written. */
export interface MailDraft {
  /** The record that was open. */
  about: Id
  /** One of the addresses that Gmail lets you send from. Without one it is the usual one there. */
  from?: string | null
  to: Array<string>
  cc?: Array<string>
  subject: string
  text: string
  /** The note with the mail that this one answers. */
  answers?: Id | null
}

export interface MailReview {
  mail: MailReviewed
  /** Says that this was reviewed. */
  seal: string
  /** How the recipient sees it, when it has a signature. */
  page?: string | null
  /** `added`, `in_text` when it stood there already, `none`, `unread` when Gmail is not connected for reading, or `unreadable`, or `no_picture` when one of its pictures cannot come along. Then the mail goes without it. */
  signed: string
  /** The mail that it answers, and whether that is known to the recipient's mail program. If not it looks like a new conversation. */
  answers?: MailAnswered | null
  links: Array<MailProposed>
  /** When you sent one with the same subject within the last hour. */
  just_sent: Array<string>
  /** Those who are not to get mailings. A personal mail may still go to them. */
  no_mailings: Array<string>
}

/** What was reviewed, and what goes. Send it back as it is. */
export interface MailReviewed {
  /** The note that it becomes. One review becomes at most one mail. */
  note: Id
  draft: MailDraft
  from: string
  from_name: string
  reply_to: string
  /** All of it in plain words, the signature too. */
  said: string
  /** Stands for the signature with its pictures. */
  signature: string
}

export interface MailAnswered {
  subject: string
  known: boolean
}

/** A record that the mail can be kept on. */
export interface MailProposed {
  id: Id
  kind: string
  name: string
  /** Why it is here: `open`, `its_company`, `its_contact`, `in_mail`, `company_of_somebody`, or `same_thread`. */
  why: string
  /** Whether it is ticked from the beginning. */
  usual: boolean
  /** A mail with somebody who has applied for a job here is not put on a company unless somebody wants that. */
  recruiting: boolean
}

export interface MailWrite {
  /** The `mail` and the `seal` of a review, as they came. */
  mail: MailReviewed
  seal: string
  /** The records that it is kept on: people, companies and deals. */
  links: Array<Id>
}

export interface MailSettle {
  note: Id
  /** Whether it stands among what you have sent in Gmail. */
  sent: boolean
}

export interface MailFind {
  note: Id
  gmail: string
}

export interface MailSearchMail {
  /** Words, or Gmail's own language: `from:kim@example.com newer_than:30d`. */
  text: string
  /** The `next` of the last answer. */
  after?: string | null
}

export interface MailHits {
  hits: Array<MailHit>
  next?: string | null
}

export interface MailHit {
  id: string
  thread: string
  from: string
  to: string
  subject: string
  at?: string | null
  begins: string
}

export interface MailOpen {
  /** The record that was open. */
  about: Id
  /** One of these: a message in Gmail, a whole conversation there, or the source of a mail from anywhere. */
  message?: string | null
  thread?: string | null
  source?: string | null
}

export interface MailOpened {
  mails: Array<MailKept>
  /** Where the mail was found, which is kept with it. */
  found_in: string
  links: Array<MailProposed>
  /** Those in it who are nobody here yet. */
  strangers: Array<MailStranger>
}

export interface MailKept {
  /** Send it back as it is to have it kept. */
  mail: MailMessage
  /** `received`, `sent`, or `internal` between colleagues. */
  direction: string
  /** The note, when it is kept already. */
  note?: Id | null
}

/** A mail as far as it is kept. */
export interface MailMessage {
  /** The id that the mail has, or one made from its contents when it has none. */
  id: string
  /** The id of the first in the conversation. */
  thread: string
  subject: string
  at?: string | null
  from?: MailPerson | null
  to: Array<MailPerson>
  cc: Array<MailPerson>
  text: string
  files: Array<MailEnclosed>
}

/** A file that came with a mail. Only that it was there is kept. */
export interface MailEnclosed {
  name: string
  bytes: number
}

export interface MailStranger {
  address: string
  name: string
  company?: Id | null
}

export interface MailLog {
  /** Mails as `mail.open` gave them. */
  mails: Array<MailKept>
  found_in: string
  /** People, companies and deals to keep them on. */
  links?: Array<Id>
  /** Those in the mail who are to be made people here. */
  people?: Array<MailNewPerson>
}

export interface MailNewPerson {
  address: string
  given: string
  family: string
  company?: Id | null
}

export interface MailLogged {
  /** How many are new here. */
  kept: number
  /** How many were here already, and how many links they got. */
  again: number
  linked: number
  /** How many people were made. */
  people: number
}

export interface ManyMerge {
  kind: string
  /** The one that stays. */
  into: Id
  /** At most eight others. */
  from: Array<Id>
}

export interface ManyAlike {
  kind: string
  /** Only what may be the same as this one. */
  id?: Id | null
}

export interface ManyPairs {
  pairs: Array<ManyPair>
  rests: Array<string>
}

export interface ManyPair {
  one: Id
  other: Id
  names: Array<string>
  why: Array<string>
}

export interface ProductionStanding {
  /** When the last whole backup was made, if anybody has told of one. */
  backup?: string | null
  /** How much the last one held, and how much there is in the database now. */
  backup_bytes?: number | null
  bytes: number
  records: number
  /** The areas that rest while the old program does their work, and when they were last copied from there. */
  rests: Array<string>
  copied?: string | null
}

export interface RecruitmentReadSealed {
  /** The application or the person. */
  about: Id
}

export interface RecruitmentNotes {
  notes: Array<RecruitmentNote>
  rests: Array<string>
}

export interface RecruitmentNote {
  id: Id
  text: string
  made_at: string
  /** Who wrote it, also when they have left. */
  by?: string | null
  /** When it was first written, if that was somewhere else. */
  written?: string | null
}

export interface RecruitmentEraseNote {
  note: Id
}

export interface RecruitmentThisCase {
  application: Id
}

export interface RecruitmentAnswers {
  answers?: RecruitmentAnswered | null
  rests: Array<string>
}

/** What an applicant wrote, and how it came. */
export interface RecruitmentAnswered {
  received: string
  form?: string | null
  /** Without what stands after `?`. */
  page?: string | null
  /** What was filled in, by the names that the website uses. */
  said: unknown
  /** What the website put there for itself, by name only. */
  withheld: Array<string>
}

export interface ShapeUses {
  kind: string
  /** Only this field, and then its choices one by one. */
  field?: string | null
}

export interface ShapeUsed {
  /** How many records of the kind there are, without those in the trash. */
  records: number
  fields: Array<ShapeFieldUse>
  /** The fields of other kinds that lead to this one, such as `deal.company`. */
  links: Array<string>
}

export interface ShapeFieldUse {
  field: string
  /** How many records have a value in it. */
  filled: number
  /** Views and pages that show it, sort or test by it. Those of somebody's own are only counted. */
  used_in: Array<string>
  private: number
  choices: Array<ShapeChoiceUse>
}

export interface ShapeChoiceUse {
  is: string
  records: number
}

export interface ShapeDropChoice {
  kind: string
  field: string
  is: string
  /** What the records that have it get instead. When left out they get nothing. */
  becomes?: string | null
}

export interface ShapeDropped {
  records: number
  /** The views and pages that went by it. */
  changed: Array<string>
  /** How many views of somebody's own did. */
  private: number
}

/** An amount in one currency. Two currencies are never added together. */
export interface Money {
  amount: number
  currency: string
}

/** One thing to have done, in one or more steps. All of it happens or none of it. */
export interface Call {
  steps: Array<Step>
  /** A UUID you choose. Send the same one if you never got an answer: the thing is done once, and you get the first answer. */
  id?: Id | null
  /** What this call is a part of, such as an import in many calls: a UUID you choose, the same in all of them. `undo` can take back all the parts by it. */
  part_of?: Id | null
  /** What it comes through when it is not your own hands, such as `import`. History says so, and rules treat it so. */
  through?: string | null
  /** Show what would change, and change nothing. */
  preview?: boolean
  /** The `seen` of a preview with the same `id`. Refused as `moved` if anything else would happen now. */
  expect?: string | null
}

export interface Step {
  do: string
  with?: unknown
}

export interface Answer {
  /** The call, which `undo` can take back. */
  id: Id
  /** One for each step. */
  answers: unknown
  /** What changed, with what followed by rule. The first thousand lines. */
  changes: Array<Told>
  /** What was left to be done afterwards. One that fails for good comes to your inbox. */
  later: Array<Later>
  /** Stands for exactly these changes. */
  seen?: string | null
}

export interface Later {
  id: Id
  steps: unknown
  due: string
}

/** The answer when the answer is no, and then nothing has happened. Some say more. `moved`: something changed since you looked, so look again. `busy`: ask again in a moment. `unset`: the company has not filled in a setting that it needs. `unsure`: it was started, and nobody knows how it ended. */
export interface Refusal {
  code: Code
  /** What to tell a person. */
  sentence: string
  /** The field it is about. */
  field?: string | null
  /** The record it is about, or the one in the way. */
  record?: Id | null
  /** The rule in the database that said no, until its own sentence is put in place. */
  constraint?: string | null
}

export type Code = | "invalid" | "signed-out" | "forbidden" | "unknown" | "taken" | "moved" | "unsure" | "busy" | "unset" | "broken"

/** A link as an answer carries it. Write the id alone. */
export interface Linked { id: Id; name: string | null; kind?: string }
/** The records that link here: how many, and the first ten. */
export interface Links { count: number; first: Linked[] }
/** A secret as an answer carries it: whether there is one. Write the text, or null to empty it. */
export type Secret = boolean & { readonly secret: true }
/** Everything there is to do. */
export interface Operations {
  /** Rows of one kind that fit a test, in an order. */
  "find": { with: Find, gives: Found, writes: false }
  /** Counts and sums over the records that fit a test, whole or by the values of a field. */
  "total": { with: Total, gives: Totals, writes: false }
  /** Finds records of every kind by words, or the beginnings of words. */
  "search": { with: Search, gives: Hits, writes: false }
  /** What has changed since a line of history, or the history of one record. */
  "changes": { with: Since, gives: Lines, writes: false }
  /** The kinds of record and fields you may see. */
  "kinds": { with: Nothing, gives: Shapes, writes: false }
  /** Who you are here. */
  "me": { with: Nothing, gives: Me, writes: false }
  /** Makes records, changes them, and moves them into the trash and back. Kinds, fields, roles, rights and settings are records too. */
  "change": { with: Changes, gives: Touched, writes: true }
  /** Takes back what one call or one import changed and what followed from it, unless somebody has changed it again. */
  "undo": { with: Undo, gives: Touched, writes: true }
  /** Deletes a record for good, with its history. */
  "erase": { with: Erase, gives: Touched, writes: true }
  /** Work that nobody knows the end of, that has been given up, that is under way or that is waiting. */
  "jobs": { with: Nothing, gives: Jobs, writes: false }
  /** Has a job tried again, once somebody has looked. */
  "job.again": { with: ThisJob, gives: Nothing, writes: true }
  /** Leaves a job as it is, for good. */
  "job.drop": { with: ThisJob, gives: Nothing, writes: true }
  /** What has happened with a record: who, when, from what to what, and what was linked to it and taken off. */
  "timeline": { with: ActivityTimeline, gives: ActivityHappenings, writes: false }
  /** Puts a file whose parts have all been sent on a record, or makes it the record's picture. */
  "file.done": { with: FilesFinish, gives: Nothing, writes: true }
  /** Takes the picture of a person, of yourself or of the company away. */
  "picture.drop": { with: FilesDropPicture, gives: Nothing, writes: true }
  /** Which records have a picture, and which file it is. */
  "pictures": { with: FilesPictures, gives: FilesSeen, writes: false }
  /** Gives what a visitor sent to a colleague to answer, with a task. */
  "form.assign": { with: FormsAssignForm, gives: Touched, writes: true }
  /** Starts a deal with whoever sent it, once, and marks it done. */
  "form.deal": { with: FormsDealForm, gives: FormsDealMade, writes: true }
  /** Gives the address at Google where you connect your Gmail for a purpose. Only a browser where you are signed in to Scope can come back from there. */
  "gmail.connect": { with: GmailConnect, gives: GmailThere, writes: false }
  /** Asks Google whether your connections still work, and marks those that have run out. */
  "gmail.check": { with: Nothing, gives: null, writes: true }
  /** Ends a connection of yours. Nothing here can use it from then on, and Google is told too. */
  "gmail.disconnect": { with: GmailDisconnect, gives: Nothing, writes: true }
  /** What waits for you: website forms, tasks, deals that should have closed, applications to look at, and what you left to be done and could not be. What is late comes first, then what is due soonest. */
  "inbox": { with: Nothing, gives: InboxContents, writes: false }
  /** Marks something in your inbox as read, sets it aside until a time, dismisses it as it stands now, or takes it back. */
  "inbox.mark": { with: InboxMark, gives: Nothing, writes: true }
  /** Says how a letter ended that nobody knew the end of, once somebody has looked. */
  "letter.settle": { with: LettersSettleLetter, gives: Nothing, writes: true }
  /** What it takes to write a mail about a record, or to look for one: the addresses you send from, whom it goes to, what can be answered, and yours that nobody knows the end of. */
  "mail.begin": { with: MailAbout, gives: MailBegun, writes: false }
  /** Shows exactly what would be sent, from your own Gmail with your signature there, and what to think of first. Nothing is sent. */
  "mail.review": { with: MailDraft, gives: MailReview, writes: false }
  /** Sends a mail that was reviewed, once, and keeps it as a note on the records you choose. The note says how it went. */
  "mail.write": { with: MailWrite, gives: MailAbout, writes: true }
  /** Says whether a mail of yours was sent, once you have looked in Gmail for one that nobody knows the end of. */
  "mail.settle": { with: MailSettle, gives: Nothing, writes: true }
  /** Looks in your own Gmail. */
  "mail.search": { with: MailSearchMail, gives: MailHits, writes: false }
  /** Reads a message, a conversation or the source of a mail, and says what it can be kept on. Nothing is kept. */
  "mail.open": { with: MailOpen, gives: MailOpened, writes: false }
  /** Keeps mails as notes on the records you choose, each once in the whole company. */
  "mail.log": { with: MailLog, gives: MailLogged, writes: true }
  /** Makes one record of several that are the same. A value that the first one lacks comes from the others, in their order, and what can hold several holds all of them. A yes of any is a yes. */
  "merge": { with: ManyMerge, gives: Touched, writes: true }
  /** Records of a kind that may be the same: people by name, address, phone or LinkedIn, companies by name or LinkedIn. Companies that belong to each other are different ones. */
  "alike": { with: ManyAlike, gives: ManyPairs, writes: false }
  /** How Scope itself stands: its last backup, how much there is, and whether an old program still does some of its work. */
  "production.look": { with: Nothing, gives: ProductionStanding, writes: false }
  /** How many records have a value in each field of a kind, and which views and pages show or go by it. For whoever shapes Scope. */
  "uses": { with: ShapeUses, gives: ShapeUsed, writes: false }
  /** Takes a choice away: from the field, from every record that has it, and from the views and pages that go by it. The records can get another one instead. */
  "choice.drop": { with: ShapeDropChoice, gives: ShapeDropped, writes: true }
}

/** The kinds of record you may see, with the fields a company added. */
export interface Kinds {
  /** Kinds */
  kind: {
    /** Permanent name */
    name: string | null
    /** Name */
    words: string | null
    /** Name of one */
    single: string | null
    /** Icon */
    icon: string | null
    /** Description */
    description: string | null
    /** Records open */
    opens: "beside" | "page" | null
    /** Named by */
    label: string | null
    /** Rows belong to */
    readonly mine: string | null
    /** Seen with */
    readonly on: string | null
    /** Whose it is */
    readonly whose: string | null
    /** Changed */
    readonly changed_at: string | null
    /** Changed by */
    readonly changed_by: Linked | null
    /** Changed through */
    readonly changed_via: string | null
    /** Id */
    readonly id: Id
    /** Made */
    readonly made_at: string | null
    /** Made by */
    readonly made_by: Linked | null
    /** Made through */
    readonly made_via: string | null
    /** In the trash since */
    readonly trashed_at: string | null
  }
  /** Fields */
  field: {
    /** Kind */
    kind: string | null
    /** Permanent name */
    name: string | null
    /** Name */
    words: string | null
    /** Icon */
    icon: string | null
    /** Description */
    description: string | null
    /** Holds */
    type: string | null
    /** Links to */
    links: string | null
    /** Choices */
    choices: unknown | null
    /** Choices that Scope goes by, and why */
    readonly goes_by: unknown | null
    /** How it is shown */
    shown: unknown | null
    /** Worked out from */
    readonly formula: string | null
    /** Fields it reads */
    readonly reads: string[] | null
    /** No two alike */
    one: boolean | null
    /** Hidden until opened */
    closed: boolean | null
    /** Never empty */
    needed: boolean | null
    /** Never rewritten */
    fixed: boolean | null
    /** Filled in by Scope */
    readonly program: boolean | null
    /** Found by search */
    searched: boolean | null
    /** Changed */
    readonly changed_at: string | null
    /** Changed by */
    readonly changed_by: Linked | null
    /** Changed through */
    readonly changed_via: string | null
    /** Id */
    readonly id: Id
    /** Made */
    readonly made_at: string | null
    /** Made by */
    readonly made_by: Linked | null
    /** Made through */
    readonly made_via: string | null
    /** In the trash since */
    readonly trashed_at: string | null
  }
  /** Roles */
  role: {
    /** Permanent name */
    name: string | null
    /** Name */
    words: string | null
    /** Only for Scope */
    readonly program: boolean | null
    /** Changed */
    readonly changed_at: string | null
    /** Changed by */
    readonly changed_by: Linked | null
    /** Changed through */
    readonly changed_via: string | null
    /** Id */
    readonly id: Id
    /** Made */
    readonly made_at: string | null
    /** Made by */
    readonly made_by: Linked | null
    /** Made through */
    readonly made_via: string | null
    /** In the trash since */
    readonly trashed_at: string | null
  }
  /** Rights */
  rights: {
    /** Role */
    role: string | null
    /** Kind or operation */
    kind: string | null
    /** May */
    may: ("see" | "make" | "change" | "trash" | "erase" | "do")[] | null
    /** Closed fields it sees */
    opens: string[] | null
    /** Changed */
    readonly changed_at: string | null
    /** Changed by */
    readonly changed_by: Linked | null
    /** Changed through */
    readonly changed_via: string | null
    /** Id */
    readonly id: Id
    /** Made */
    readonly made_at: string | null
    /** Made by */
    readonly made_by: Linked | null
    /** Made through */
    readonly made_via: string | null
    /** In the trash since */
    readonly trashed_at: string | null
  }
  /** Colleagues */
  member: {
    /** First name */
    given: string | null
    /** Last name */
    family: string | null
    /** Name */
    readonly name: string | null
    /** E-mail */
    email: string | null
    /** Time zone */
    zone: string | null
    /** Left */
    left_at: string | null
    /** Picture */
    readonly picture: Linked | null
    /** Job title */
    title: string | null
    /** Language */
    language: string | null
    /** Look */
    look: "light" | "dark" | null
    /** Text size */
    size: "smaller" | "large" | "larger" | null
    /** Records open */
    opens: "beside" | "page" | null
    /** A week begins on */
    week: "monday" | "saturday" | "sunday" | null
    /** Dates */
    dates: "day_first" | "month_first" | "year_first" | null
    /** Times */
    times: "24" | "12" | null
    /** Numbers */
    numbers: "comma_dot" | "space_comma" | "dot_comma" | "apostrophe_dot" | null
    /** Changed */
    readonly changed_at: string | null
    /** Changed by */
    readonly changed_by: Linked | null
    /** Changed through */
    readonly changed_via: string | null
    /** Id */
    readonly id: Id
    /** Made */
    readonly made_at: string | null
    /** Made by */
    readonly made_by: Linked | null
    /** Made through */
    readonly made_via: string | null
    /** In the trash since */
    readonly trashed_at: string | null
  }
  /** Roles held */
  holds: {
    /** Colleague */
    member: Linked | null
    /** Role */
    role: string | null
    /** Changed */
    readonly changed_at: string | null
    /** Changed by */
    readonly changed_by: Linked | null
    /** Changed through */
    readonly changed_via: string | null
    /** Id */
    readonly id: Id
    /** Made */
    readonly made_at: string | null
    /** Made by */
    readonly made_by: Linked | null
    /** Made through */
    readonly made_via: string | null
    /** In the trash since */
    readonly trashed_at: string | null
  }
  /** Ways in */
  pass: {
    /** Name */
    name: string | null
    /** Hash */
    readonly hash: string | null
    /** Colleague */
    readonly member: Linked | null
    /** Role */
    readonly role: string | null
    /** Ends */
    ends_at: string | null
    /** Changed */
    readonly changed_at: string | null
    /** Changed by */
    readonly changed_by: Linked | null
    /** Changed through */
    readonly changed_via: string | null
    /** Id */
    readonly id: Id
    /** Made */
    readonly made_at: string | null
    /** Made by */
    readonly made_by: Linked | null
    /** Made through */
    readonly made_via: string | null
    /** In the trash since */
    readonly trashed_at: string | null
  }
  /** Settings */
  setting: {
    /** Permanent name */
    name: string | null
    /** What it is */
    words: string | null
    /** Holds */
    readonly type: string | null
    /** Value */
    value: unknown | null
    /** Secret value */
    secret: Secret
    /** Changed */
    readonly changed_at: string | null
    /** Changed by */
    readonly changed_by: Linked | null
    /** Changed through */
    readonly changed_via: string | null
    /** Id */
    readonly id: Id
    /** Made */
    readonly made_at: string | null
    /** Made by */
    readonly made_by: Linked | null
    /** Made through */
    readonly made_via: string | null
    /** In the trash since */
    readonly trashed_at: string | null
  }
  /** What it is about */
  about: {
    /** Item */
    item: Linked | null
    /** Is about */
    target: Linked | null
    /** Changed */
    readonly changed_at: string | null
    /** Changed by */
    readonly changed_by: Linked | null
    /** Changed through */
    readonly changed_via: string | null
    /** Id */
    readonly id: Id
    /** Made */
    readonly made_at: string | null
    /** Made by */
    readonly made_by: Linked | null
    /** Made through */
    readonly made_via: string | null
    /** In the trash since */
    readonly trashed_at: string | null
  }
  /** Legal holds */
  hold: {
    /** Record */
    held: Linked | null
    /** Why */
    why: string | null
    /** Changed */
    readonly changed_at: string | null
    /** Changed by */
    readonly changed_by: Linked | null
    /** Changed through */
    readonly changed_via: string | null
    /** Id */
    readonly id: Id
    /** Made */
    readonly made_at: string | null
    /** Made by */
    readonly made_by: Linked | null
    /** Made through */
    readonly made_via: string | null
    /** In the trash since */
    readonly trashed_at: string | null
  }
  /** Tasks */
  task: {
    /** Title */
    title: string | null
    /** Text */
    body: string | null
    /** Text as the editor keeps it */
    blocks: string | null
    /** For */
    owner: Linked | null
    /** Due */
    due: string | null
    /** State */
    state: "todo" | "doing" | "done" | null
    /** Finished */
    readonly finished_at: string | null
    /** Is about */
    readonly about: Links | null
    /** Id before the import */
    readonly origin: string | null
    /** Owner before the import */
    readonly origin_owner: string | null
    /** Merged into */
    readonly merged_into: Linked | null
    /** Changed */
    readonly changed_at: string | null
    /** Changed by */
    readonly changed_by: Linked | null
    /** Changed through */
    readonly changed_via: string | null
    /** Id */
    readonly id: Id
    /** Made */
    readonly made_at: string | null
    /** Made by */
    readonly made_by: Linked | null
    /** Made through */
    readonly made_via: string | null
    /** In the trash since */
    readonly trashed_at: string | null
  }
  /** Notes */
  note: {
    /** Title somebody wrote */
    heading: string | null
    /** Text */
    body: string | null
    /** Text as the editor keeps it */
    blocks: string | null
    /** Title */
    readonly title: string | null
    /** Kind of note */
    sort: "note" | "call" | "meeting" | "email" | null
    /** Happened */
    happened: string | null
    /** Is about */
    readonly about: Links | null
    /** Id before the import */
    readonly origin: string | null
    /** Owner before the import */
    readonly origin_owner: string | null
    /** From */
    readonly sender: string | null
    /** Direction */
    readonly direction: "received" | "sent" | "internal" | null
    /** Message id */
    readonly message_id: string | null
    /** Message id of the first in the conversation */
    readonly thread_id: string | null
    /** Mailed */
    readonly mailed_at: string | null
    /** How the sending went */
    readonly went: "sending" | "sent" | "unsure" | "not_sent" | null
    /** Why it was not sent */
    readonly went_why: string | null
    /** Merged into */
    readonly merged_into: Linked | null
    /** Changed */
    readonly changed_at: string | null
    /** Changed by */
    readonly changed_by: Linked | null
    /** Changed through */
    readonly changed_via: string | null
    /** Id */
    readonly id: Id
    /** Made */
    readonly made_at: string | null
    /** Made by */
    readonly made_by: Linked | null
    /** Made through */
    readonly made_via: string | null
    /** In the trash since */
    readonly trashed_at: string | null
  }
  /** Mailing lists */
  list: {
    /** Name */
    name: string | null
    /** Description */
    description: string | null
    /** Follows a view of people */
    view: Linked | null
    /** People */
    readonly people: Links | null
    /** Merged into */
    readonly merged_into: Linked | null
    /** Changed */
    readonly changed_at: string | null
    /** Changed by */
    readonly changed_by: Linked | null
    /** Changed through */
    readonly changed_via: string | null
    /** Id */
    readonly id: Id
    /** Made */
    readonly made_at: string | null
    /** Made by */
    readonly made_by: Linked | null
    /** Made through */
    readonly made_via: string | null
    /** In the trash since */
    readonly trashed_at: string | null
  }
  /** On a mailing list */
  listed: {
    /** Mailing list */
    list: Linked | null
    /** Person */
    person: Linked | null
    /** Changed */
    readonly changed_at: string | null
    /** Changed by */
    readonly changed_by: Linked | null
    /** Changed through */
    readonly changed_via: string | null
    /** Id */
    readonly id: Id
    /** Made */
    readonly made_at: string | null
    /** Made by */
    readonly made_by: Linked | null
    /** Made through */
    readonly made_via: string | null
    /** In the trash since */
    readonly trashed_at: string | null
  }
  /** Companies */
  company: {
    /** Name */
    name: string | null
    /** Web address */
    domain: string | null
    /** Street */
    street: string | null
    /** Street, second line */
    street2: string | null
    /** Postcode */
    postcode: string | null
    /** City */
    city: string | null
    /** Region */
    region: string | null
    /** Country */
    country: string | null
    /** LinkedIn */
    linkedin: string | null
    /** Account owner */
    owner: Linked | null
    /** Kind of company */
    sort: "public" | "private" | "telecom" | null
    /** Customer */
    customer: "desired" | "current" | "former" | null
    /** Belongs to */
    parent: Linked | null
    /** Revenue */
    revenue: Money | null
    /** Technologies */
    technologies: string[] | null
    /** Wants to buy */
    interests: string[] | null
    /** Talking about now */
    talks: string[] | null
    /** Deals */
    readonly deals: number | null
    /** Latest activity */
    readonly latest: string | null
    /** People */
    readonly people: Links | null
    /** Its deals */
    readonly deal_list: Links | null
    /** Companies that belong to it */
    readonly below: Links | null
    /** Owner before the import */
    readonly origin_owner: string | null
    /** Logo */
    readonly logo: Linked | null
    /** Web address that the logo was asked from */
    readonly logo_of: string | null
    /** Customer numbers in Kleer */
    kleer_numbers: string[] | null
    /** What Kleer last said of the customer */
    readonly kleer_said: string | null
    /** Invoiced this year */
    readonly invoiced_this_year: Money | null
    /** Invoiced last year */
    readonly invoiced_last_year: Money | null
    /** Invoiced in three months */
    readonly invoiced_three_months: Money | null
    /** Trend */
    readonly trend: number | null
    /** Latest invoice */
    readonly last_invoice: string | null
    /** Buys */
    readonly buys: string[] | null
    /** Invoiced through */
    readonly invoiced_via: string | null
    /** Brokered this year */
    readonly brokered_this_year: Money | null
    /** Brokered last year */
    readonly brokered_last_year: Money | null
    /** Brokered for */
    readonly brokered_for: string | null
    /** Unpaid, with VAT */
    readonly unpaid: Money | null
    /** Unpaid invoices */
    readonly unpaid_count: number | null
    /** Overdue, with VAT */
    readonly overdue: Money | null
    /** Overdue invoices */
    readonly overdue_count: number | null
    /** Overdue since */
    readonly overdue_since: string | null
    /** Pays after days */
    readonly pays_after: number | null
    /** Merged into */
    readonly merged_into: Linked | null
    /** Changed */
    readonly changed_at: string | null
    /** Changed by */
    readonly changed_by: Linked | null
    /** Changed through */
    readonly changed_via: string | null
    /** Id */
    readonly id: Id
    /** Made */
    readonly made_at: string | null
    /** Made by */
    readonly made_by: Linked | null
    /** Made through */
    readonly made_via: string | null
    /** In the trash since */
    readonly trashed_at: string | null
  }
  /** People */
  person: {
    /** First name */
    given: string | null
    /** Last name */
    family: string | null
    /** Name */
    readonly name: string | null
    /** E-mail */
    email: string | null
    /** More e-mail addresses */
    more_emails: string[] | null
    /** Phone */
    phone: string | null
    /** More phone numbers */
    more_phones: string[] | null
    /** Job title */
    title: string | null
    /** LinkedIn */
    linkedin: string | null
    /** Company */
    company: Linked | null
    /** Account */
    readonly account: Linked | null
    /** Picked seller */
    picked: Linked | null
    /** Responsible */
    readonly responsible: Linked | null
    /** Known as */
    known_as: ("customer" | "recruitment" | "broker")[] | null
    /** Role in buying */
    buys_as: "it_manager" | "ceo" | "cfo" | "cio" | "purchasing_manager" | "sales_manager" | "consultant" | null
    /** Interested in */
    interests: string[] | null
    /** Subcontractor */
    subcontractor: boolean | null
    /** Skills */
    skills: string[] | null
    /** Areas of competence */
    competences: string[] | null
    /** Latest activity */
    readonly latest: string | null
    /** Deals */
    readonly deal_list: Links | null
    /** Owner before the import */
    readonly origin_owner: string | null
    /** Mailing lists */
    readonly lists: Links | null
    /** No mailings since */
    blocked_at: string | null
    /** Why mailings were stopped or allowed */
    blocked_why: string | null
    /** Does not want to be measured */
    not_measured: boolean | null
    /** Picture */
    readonly picture: Linked | null
    /** Last ordered */
    readonly last_ordered: string | null
    /** Merged into */
    readonly merged_into: Linked | null
    /** Applications */
    readonly applications: Links | null
    /** Candidate */
    candidate: "warm_up" | "not_ready" | "hot_lead" | "disqualified" | null
    /** How they came in */
    came_from: string | null
    /** Agreed to be in the talent pool */
    pool_consent: string | null
    /** Where that is written */
    pool_evidence: string | null
    /** In the talent pool until */
    readonly pool_until: string | null
    /** Talent pool */
    readonly pool: "in" | "expired" | "review" | null
    /** Changed */
    readonly changed_at: string | null
    /** Changed by */
    readonly changed_by: Linked | null
    /** Changed through */
    readonly changed_via: string | null
    /** Id */
    readonly id: Id
    /** Made */
    readonly made_at: string | null
    /** Made by */
    readonly made_by: Linked | null
    /** Made through */
    readonly made_via: string | null
    /** In the trash since */
    readonly trashed_at: string | null
  }
  /** Deals */
  deal: {
    /** Name */
    name: string | null
    /** Company */
    company: Linked | null
    /** Account */
    readonly account: Linked | null
    /** Contact */
    contact: Linked | null
    /** Seller */
    owner: Linked | null
    /** Kind of deal */
    sort: "consulting" | "recruitment" | "other" | null
    /** Stage */
    stage: "qualification" | "meeting" | "proposal" | "negotiation" | "won" | "lost" | null
    /** Amount */
    amount: Money | null
    /** Chance */
    chance: number | null
    /** Closes */
    closes: string | null
    /** Place */
    place: number | null
    /** Weighted amount */
    readonly weighted: number | null
    /** Latest activity */
    readonly latest: string | null
    /** Owner before the import */
    readonly origin_owner: string | null
    /** Invoiced since it was won */
    readonly invoiced_since_won: Money | null
    /** Months since it was won */
    readonly months_since_won: number | null
    /** Merged into */
    readonly merged_into: Linked | null
    /** Changed */
    readonly changed_at: string | null
    /** Changed by */
    readonly changed_by: Linked | null
    /** Changed through */
    readonly changed_via: string | null
    /** Id */
    readonly id: Id
    /** Made */
    readonly made_at: string | null
    /** Made by */
    readonly made_by: Linked | null
    /** Made through */
    readonly made_via: string | null
    /** In the trash since */
    readonly trashed_at: string | null
  }
  /** Dashboards */
  dashboard: {
    /** Name */
    name: string | null
    /** Layout */
    layout: unknown | null
    /** Changed */
    readonly changed_at: string | null
    /** Changed by */
    readonly changed_by: Linked | null
    /** Changed through */
    readonly changed_via: string | null
    /** Id */
    readonly id: Id
    /** Made */
    readonly made_at: string | null
    /** Made by */
    readonly made_by: Linked | null
    /** Made through */
    readonly made_via: string | null
    /** In the trash since */
    readonly trashed_at: string | null
  }
  /** Files */
  file: {
    /** Name */
    name: string | null
    /** Is on */
    readonly on: Linked | null
    /** What it is */
    readonly type: string | null
    /** Size in bytes */
    readonly size: number | null
    /** Is the picture of its record */
    readonly picture: boolean | null
    /** Changed */
    readonly changed_at: string | null
    /** Changed by */
    readonly changed_by: Linked | null
    /** Changed through */
    readonly changed_via: string | null
    /** Id */
    readonly id: Id
    /** Made */
    readonly made_at: string | null
    /** Made by */
    readonly made_by: Linked | null
    /** Made through */
    readonly made_via: string | null
    /** In the trash since */
    readonly trashed_at: string | null
  }
  /** Website forms */
  form: {
    /** Name */
    name: string | null
    /** What the website calls it */
    source: string | null
    /** Kind of form */
    sort: "contact" | "demo" | "download" | "newsletter" | "event" | "application" | "other" | null
    /** State */
    state: "draft" | "active" | "retired" | null
    /** Responsible */
    owner: Linked | null
    /** Days to answer */
    days: number | null
    /** Makes new people */
    makes_people: boolean | null
    /** Starts a deal at */
    deal_stage: "qualification" | "meeting" | "proposal" | "negotiation" | null
    /** Applications begin at */
    stage: "application" | "interview" | "second_interview" | "technical_interview" | "reference" | "offer" | "on_hold" | null
    /** Applications are for */
    opening: Linked | null
    /** Box that is a yes to the newsletter */
    yes_field: string | null
    /** Words beside that box */
    yes_words: string | null
    /** Made in */
    made_in: string | null
    /** Changed */
    readonly changed_at: string | null
    /** Changed by */
    readonly changed_by: Linked | null
    /** Changed through */
    readonly changed_via: string | null
    /** Id */
    readonly id: Id
    /** Made */
    readonly made_at: string | null
    /** Made by */
    readonly made_by: Linked | null
    /** Made through */
    readonly made_via: string | null
    /** In the trash since */
    readonly trashed_at: string | null
  }
  /** Gmail connections */
  connection: {
    /** Whose */
    readonly member: Linked | null
    /** For */
    readonly purpose: "read" | "send" | "sort" | null
    /** Google account */
    readonly account: string | null
    /** May change labels */
    readonly changes: boolean | null
    /** Google client */
    readonly client: string | null
    /** Key */
    readonly key: Secret
    /** Ran out */
    readonly ended_at: string | null
    /** Disconnected */
    readonly over_at: string | null
    /** Changed */
    readonly changed_at: string | null
    /** Changed by */
    readonly changed_by: Linked | null
    /** Changed through */
    readonly changed_via: string | null
    /** Id */
    readonly id: Id
    /** Made */
    readonly made_at: string | null
    /** Made by */
    readonly made_by: Linked | null
    /** Made through */
    readonly made_via: string | null
    /** In the trash since */
    readonly trashed_at: string | null
  }
  /** Marks in the inbox */
  mark: {
    /** Whose */
    member: Linked | null
    /** Item */
    what: string | null
    /** Read */
    read_at: string | null
    /** Set aside until */
    until: string | null
    /** Dismissed as */
    dismissed_as: string | null
    /** Changed */
    readonly changed_at: string | null
    /** Changed by */
    readonly changed_by: Linked | null
    /** Changed through */
    readonly changed_via: string | null
    /** Id */
    readonly id: Id
    /** Made */
    readonly made_at: string | null
    /** Made by */
    readonly made_by: Linked | null
    /** Made through */
    readonly made_via: string | null
    /** In the trash since */
    readonly trashed_at: string | null
  }
  /** What visitors sent */
  submission: {
    /** Signed with */
    readonly key: string | null
    /** Id on the website */
    readonly outside_id: string | null
    /** Form on the website */
    readonly source: string | null
    /** Received */
    readonly received: string | null
    /** State */
    state: "new" | "open" | "held" | "done" | "spam" | null
    /** Form */
    readonly form: Linked | null
    /** Person */
    person: Linked | null
    /** Task */
    readonly task: Linked | null
    /** Deal */
    readonly deal: Linked | null
    /** Application */
    readonly application: Linked | null
    /** Said yes to the newsletter */
    readonly agreed: boolean | null
    /** Why it needs review */
    readonly why: string | null
    /** Sender */
    readonly sender: string | null
    /** E-mail */
    readonly email: string | null
    /** Company */
    readonly company: string | null
    /** Phone */
    readonly phone: string | null
    /** Message */
    readonly message: string | null
    /** Event */
    readonly event: string | null
    /** Page on the website */
    readonly page: string | null
    /** What the visitor said */
    readonly said: unknown | null
    /** Caught in the trap */
    readonly caught: boolean | null
    /** Changed */
    readonly changed_at: string | null
    /** Changed by */
    readonly changed_by: Linked | null
    /** Changed through */
    readonly changed_via: string | null
    /** Id */
    readonly id: Id
    /** Made */
    readonly made_at: string | null
    /** Made by */
    readonly made_by: Linked | null
    /** Made through */
    readonly made_via: string | null
    /** In the trash since */
    readonly trashed_at: string | null
  }
  /** Deliveries */
  delivery: {
    /** Id with whoever delivered it */
    readonly outside_id: string | null
    /** Everything that came */
    readonly body: unknown | null
    /** Received */
    readonly received: string | null
    /** Changed */
    readonly changed_at: string | null
    /** Changed by */
    readonly changed_by: Linked | null
    /** Changed through */
    readonly changed_via: string | null
    /** Id */
    readonly id: Id
    /** Made */
    readonly made_at: string | null
    /** Made by */
    readonly made_by: Linked | null
    /** Made through */
    readonly made_via: string | null
    /** In the trash since */
    readonly trashed_at: string | null
  }
  /** Letters */
  letter: {
    /** Subject */
    subject: string | null
    /** To */
    recipient: string | null
    /** Text */
    body: string | null
    /** Sent */
    readonly sent_at: string | null
    /** What the mail server said */
    readonly said: string | null
    /** Changed */
    readonly changed_at: string | null
    /** Changed by */
    readonly changed_by: Linked | null
    /** Changed through */
    readonly changed_via: string | null
    /** Id */
    readonly id: Id
    /** Made */
    readonly made_at: string | null
    /** Made by */
    readonly made_by: Linked | null
    /** Made through */
    readonly made_via: string | null
    /** In the trash since */
    readonly trashed_at: string | null
  }
  /** Saved texts */
  phrase: {
    /** Name */
    name: string | null
    /** Subject */
    subject: string | null
    /** Text */
    text: string | null
    /** Changed */
    readonly changed_at: string | null
    /** Changed by */
    readonly changed_by: Linked | null
    /** Changed through */
    readonly changed_via: string | null
    /** Id */
    readonly id: Id
    /** Made */
    readonly made_at: string | null
    /** Made by */
    readonly made_by: Linked | null
    /** Made through */
    readonly made_via: string | null
    /** In the trash since */
    readonly trashed_at: string | null
  }
  /** Menu */
  entry: {
    /** Name */
    name: string | null
    /** Icon */
    icon: string | null
    /** Colour */
    color: string | null
    /** Leads to the kind */
    kind: string | null
    /** Leads to */
    target: Linked | null
    /** Leads to the address */
    address: string | null
    /** In the folder */
    folder: Linked | null
    /** Place */
    place: number | null
    /** Only for */
    member: Linked | null
    /** Takes away */
    hides: Linked | null
    /** Changed */
    readonly changed_at: string | null
    /** Changed by */
    readonly changed_by: Linked | null
    /** Changed through */
    readonly changed_via: string | null
    /** Id */
    readonly id: Id
    /** Made */
    readonly made_at: string | null
    /** Made by */
    readonly made_by: Linked | null
    /** Made through */
    readonly made_via: string | null
    /** In the trash since */
    readonly trashed_at: string | null
  }
  /** News */
  news: {
    /** Day */
    day: string | null
    /** Title */
    title: string | null
    /** Text */
    body: string | null
    /** Address in Scope */
    link: string | null
    /** Words on the link */
    link_words: string | null
    /** Changed */
    readonly changed_at: string | null
    /** Changed by */
    readonly changed_by: Linked | null
    /** Changed through */
    readonly changed_via: string | null
    /** Id */
    readonly id: Id
    /** Made */
    readonly made_at: string | null
    /** Made by */
    readonly made_by: Linked | null
    /** Made through */
    readonly made_via: string | null
    /** In the trash since */
    readonly trashed_at: string | null
  }
  /** Pages */
  page: {
    /** Name */
    name: string | null
    /** Kind of page */
    sort: "record" | "form" | "dashboard" | "own" | null
    /** Kind */
    kind: string | null
    /** Layout */
    layout: unknown | null
    /** Changed */
    readonly changed_at: string | null
    /** Changed by */
    readonly changed_by: Linked | null
    /** Changed through */
    readonly changed_via: string | null
    /** Id */
    readonly id: Id
    /** Made */
    readonly made_at: string | null
    /** Made by */
    readonly made_by: Linked | null
    /** Made through */
    readonly made_via: string | null
    /** In the trash since */
    readonly trashed_at: string | null
  }
  /** Planned pauses */
  pause: {
    /** Begins */
    starts_at: string | null
    /** Ends */
    ends_at: string | null
    /** Read more at */
    link: string | null
    /** Changed */
    readonly changed_at: string | null
    /** Changed by */
    readonly changed_by: Linked | null
    /** Changed through */
    readonly changed_via: string | null
    /** Id */
    readonly id: Id
    /** Made */
    readonly made_at: string | null
    /** Made by */
    readonly made_by: Linked | null
    /** Made through */
    readonly made_via: string | null
    /** In the trash since */
    readonly trashed_at: string | null
  }
  /** Openings */
  opening: {
    /** Name */
    name: string | null
    /** Company */
    company: Linked | null
    /** Owner */
    owner: Linked | null
    /** State */
    state: "draft" | "open" | "closed" | null
    /** Applications */
    readonly applications: Links | null
    /** Place */
    place: number | null
    /** Merged into */
    readonly merged_into: Linked | null
    /** Changed */
    readonly changed_at: string | null
    /** Changed by */
    readonly changed_by: Linked | null
    /** Changed through */
    readonly changed_via: string | null
    /** Id */
    readonly id: Id
    /** Made */
    readonly made_at: string | null
    /** Made by */
    readonly made_by: Linked | null
    /** Made through */
    readonly made_via: string | null
    /** In the trash since */
    readonly trashed_at: string | null
  }
  /** Applications */
  application: {
    /** Name */
    name: string | null
    /** Person */
    person: Linked | null
    /** Opening */
    opening: Linked | null
    /** Stage */
    stage: "application" | "interview" | "second_interview" | "technical_interview" | "reference" | "offer" | "on_hold" | "hired" | "lost" | null
    /** Place */
    place: number | null
    /** Owner */
    owner: Linked | null
    /** Next review */
    review: string | null
    /** Task to review it */
    readonly review_task: Linked | null
    /** Why not */
    why_not: "not_a_fit" | "not_now" | "declined" | null
    /** Closed on, before it came here */
    closed_on: string | null
    /** Its stages were confirmed */
    readonly confirmed_at: string | null
    /** Owner before the import */
    readonly origin_owner: string | null
    /** Case closed */
    readonly closed_at: string | null
    /** Kept until */
    readonly kept_until: string | null
    /** How long it is kept */
    readonly keeping: "open" | "held" | "confirm" | "date" | "unset" | "kept" | "over" | null
    /** Merged into */
    readonly merged_into: Linked | null
    /** Changed */
    readonly changed_at: string | null
    /** Changed by */
    readonly changed_by: Linked | null
    /** Changed through */
    readonly changed_via: string | null
    /** Id */
    readonly id: Id
    /** Made */
    readonly made_at: string | null
    /** Made by */
    readonly made_by: Linked | null
    /** Made through */
    readonly made_via: string | null
    /** In the trash since */
    readonly trashed_at: string | null
  }
  /** Views */
  view: {
    /** Name */
    name: string | null
    /** Icon */
    icon: string | null
    /** Shown as */
    looks: "table" | "board" | "calendar" | "list" | null
    /** What it asks for */
    ask: unknown | null
    /** Kind */
    readonly kind: string | null
    /** Columns */
    columns: unknown | null
    /** Groups */
    groups: unknown | null
    /** Place */
    place: number | null
    /** Only for */
    owner: Linked | null
    /** Changed */
    readonly changed_at: string | null
    /** Changed by */
    readonly changed_by: Linked | null
    /** Changed through */
    readonly changed_via: string | null
    /** Id */
    readonly id: Id
    /** Made */
    readonly made_at: string | null
    /** Made by */
    readonly made_by: Linked | null
    /** Made through */
    readonly made_via: string | null
    /** In the trash since */
    readonly trashed_at: string | null
  }
}

export type Row<K extends keyof Kinds, F extends keyof Kinds[K]> = Pick<Kinds[K], F | ("id" & keyof Kinds[K])>
type Same<A, B> = (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false
/** The fields that can be written: those that are not `readonly`. */
export type Written<K extends keyof Kinds> = { [F in keyof Kinds[K]]: Same<Pick<Kinds[K], F>, { -readonly [G in F]: Kinds[K][G] }> extends true ? F : never }[keyof Kinds[K]]
export type Values<K extends keyof Kinds> = { [F in Written<K>]?: unknown extends Kinds[K][F] ? Kinds[K][F] : [Kinds[K][F]] extends [Secret] ? string | null : Linked extends Kinds[K][F] ? Id | null : Kinds[K][F] }
export interface How { id?: Id; part_of?: Id; through?: string; preview?: boolean; expect?: string | null }

export class Refused extends Error {
  constructor(readonly refusal: Refusal) { super(refusal.sentence) }
}

export function connect(base = "", key?: string) {
  const headers: Record<string, string> = { "content-type": "application/json", ...(key ? { authorization: "Bearer " + key } : {}) }
  /** Several steps as one: all of them happen or none. An answer that was lost on the way is asked for again, which is safe since the id stays the same. */
  async function call(steps: Step[], how: How = {}): Promise<Omit<Answer, "answers"> & { answers: any[] }> {
    const body = JSON.stringify({ id: crypto.randomUUID(), ...how, steps })
    const send = () => fetch(base + "/do", { method: "POST", headers, body })
    let response = await send().catch(() => undefined)
    for (const wait of [300, 1500]) {
      if (response && response.status < 500) break
      await new Promise((next) => setTimeout(next, wait))
      response = await send().catch(() => response)
    }
    if (response?.ok) return response.json()
    const lost: Refusal = { code: "busy", sentence: "Scope cannot be reached. Try again." }
    throw new Refused(response ? await response.json().catch(() => lost) : lost)
  }
  async function act<N extends keyof Operations>(name: N, input: Operations[N]["with"], how?: How) {
    const { answers, ...rest } = await call([{ do: name, with: input }], how)
    return { answer: answers[0] as Operations[N]["gives"], ...rest }
  }
  async function find<K extends keyof Kinds, const F extends keyof Kinds[K] & string>(kind: K, ask: Omit<Find, "kind" | "fields"> & { fields: F[] }) {
    const { answer } = await act("find", { kind, ...ask })
    return { rows: answer.rows as Row<K, F>[], rests: answer.rests }
  }
  const change = (changes: Change[], how?: How) => act("change", { changes }, how)

  // One stream for the page. It says which kinds were touched, and every open question that rests on one is asked again.
  const open = new Set<{ rests: string[]; ask: () => void }>()
  const tell = (kinds: string[]) => { for (const one of open) if (kinds.includes("*") || one.rests.includes("*") || one.rests.some((kind) => kinds.includes(kind))) one.ask() }
  let hearing = false
  async function hear() {
    if (hearing) return
    hearing = true
    while (open.size) {
      const stop = new AbortController()
      // The server says something every 20 seconds. A line that has gone without a word, as when a computer slept, is left for a new one.
      let silence = setTimeout(() => stop.abort(), 45_000)
      try {
        const answer = await fetch(base + "/live", { headers, signal: stop.signal })
        tell(["*"]) // whatever happened while nobody listened, and whoever has been signed out is told so
        if (!answer.ok) { await new Promise((next) => setTimeout(next, 5_000)); throw answer.status }
        const reader = answer.body!.pipeThrough(new TextDecoderStream()).getReader()
        for (let rest = "", part = await reader.read(); !part.done && open.size; part = await reader.read()) {
          clearTimeout(silence)
          silence = setTimeout(() => stop.abort(), 45_000)
          const lines = (rest + part.value).split("\n")
          rest = lines.pop()!
          for (const line of lines) if (line.startsWith("data: ")) tell(line.slice(6).split(" "))
        }
      } catch {}
      clearTimeout(silence)
      stop.abort()
      if (open.size) await new Promise((next) => setTimeout(next, 500))
    }
    hearing = false
  }
  /** Asks, shows, and asks again when somebody changes what the answer rests on. Call what it gives back to stop. */
  function watch<T extends { rests: string[] }>(ask: () => Promise<T>, show: (answer: T) => void, sorry: (e: unknown) => void = () => {}) {
    let busy = false, again = false, last = ""
    const entry = { rests: ["*"], ask: async () => {
      if (busy) { again = true; return }
      busy = true
      do {
        again = false
        try {
          const answer = await ask()
          entry.rests = answer.rests
          const text = JSON.stringify(answer)
          if (open.has(entry) && text !== last) { last = text; show(answer) }
        } catch (e) { sorry(e) }
      } while (again)
      busy = false
    } }
    open.add(entry)
    void entry.ask()
    void hear()
    return () => void open.delete(entry)
  }
  return {
    call, act, find, change, watch,
    make: <K extends keyof Kinds & string>(kind: K, set: Values<K>, id: Id = crypto.randomUUID(), how?: How) => change([{ kind, id, make: true, set }], how),
    /** `from` holds the values you saw. The change is refused if somebody has changed one of them. */
    set: <K extends keyof Kinds & string>(kind: K, id: Id, set: Values<K>, from?: Values<K>, how?: How) => change([{ kind, id, set, from }], how),
  }
}
