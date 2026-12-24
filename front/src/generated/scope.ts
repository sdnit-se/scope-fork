export type Refusal = {
  code: string;
  sentence: string;
  field?: string | null;
  updatedAt?: string | null;
};

export type DescribeObject = {
  object: string;
};

export type FieldInfo = {
  name: string;
  label: string;
  type: string;
  sortable: boolean;
  options?: Choice[] | null;
  target?: string | null;
  relation?: string | null;
};

export type Choice = {
  value: string;
  label: string;
  color: string | null;
};

export type Description = {
  label: string;
  fields: FieldInfo[];
};

export type Sort = {
  field: string;
  direction?: Direction;
};

export type Direction = "asc" | "desc";

export type Cursor = {
  key?: string | null;
  id: string;
};

export type Filter = {
  field: string;
  operand: string;
  value?: string;
  subFieldName?: string | null;
};

export type FindRecords = {
  object: string;
  fields?: string[] | null;
  sort?: Sort | null;
  search?: string | null;
  after?: Cursor | null;
  limit?: number | null;
  filters?: Filter[] | null;
  deletedSince?: string | null;
  relatedSince?: string | null;
  short?: boolean;
};

export type Related = {
  id: string;
  name: string;
  image?: string | {
  [field: string]: unknown;
} | {
  [field: string]: unknown;
}[];
  object?: string;
};

export type RelatedMany = {
  count: number;
  first: ({
  id: string;
  name: string;
  image?: string | {
  [field: string]: unknown;
} | {
  [field: string]: unknown;
}[];
  object?: string;
})[];
};

export type FoundRecords = {
  rows: {
  id: string;
  [field: string]: unknown;
}[];
  next: Cursor | null;
  withheld: string[];
  deleted?: string[] | null;
  asOf: string;
};

export type SearchLabel = {
  value: string;
  label: string;
};

export type SearchRecords = {
  object: string;
  search: string;
  currencies?: SearchLabel[] | null;
};

export type SearchMatch = {
  id: string;
  field: string;
  snippet: string;
};

export type SearchResults = {
  matches: SearchMatch[];
};

export type PersonChanges = {
  name?: SetName | null;
  jobTitle?: string | null;
  emails?: SetEmails | null;
};

export type SetName = {
  first: string;
  last: string;
};

export type SetEmails = {
  primary?: string | null;
  additional: string[];
};

export type UpdatePerson = {
  id: string;
  ifUpdatedAt: string;
  set: PersonChanges;
  dryRun?: boolean;
};

export type Person = {
  id: string;
  name: Name;
  emails: Emails | null;
  jobTitle: string | null;
  company: Company | null;
  updatedAt: string;
};

export type Name = {
  first: string;
  last: string;
};

export type Emails = {
  primary: string | null;
  additional: string[];
};

export type Company = {
  id: string;
  name: string;
};

export type Settable = "name" | "jobTitle" | "emails";

export type PersonField = "emails" | "jobTitle" | "company";

export type UpdatedPerson = {
  person: Person;
  changed: Settable[];
  withheld: PersonField[];
};

export type ScopeOperations = {
  'records.describe': { input: DescribeObject; output: Description };
  'records.find': { input: FindRecords; output: FoundRecords };
  'records.search': { input: SearchRecords; output: SearchResults };
  'people.update': { input: UpdatePerson; output: UpdatedPerson };
};
