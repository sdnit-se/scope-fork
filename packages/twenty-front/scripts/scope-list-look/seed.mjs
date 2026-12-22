import { PNG } from 'pngjs';

const uploadPhoto = async ({ context, metadata }, fieldMetadataId, index) => {
  const image = new PNG({ width: 32, height: 32 });
  for (let y = 0; y < 32; y++) {
    for (let x = 0; x < 32; x++) {
      const portrait =
        (x - 16) ** 2 + (y - 11) ** 2 < 36 ||
        (x - 16) ** 2 + (y - 31) ** 2 < 121;
      image.data.set(
        portrait ? [255, 224, 161, 255] : [37, 50 + (index % 160), 170, 255],
        (y * 32 + x) * 4,
      );
    }
  }
  const data = PNG.sync.write(image);
  const label = `portrait-${index}.png`;
  const { createFileUpload: target } = await metadata(
    'mutation ($name: String!, $size: Float!, $field: String!) { createFileUpload(filename:$name, size:$size, fileFolder:FilesField, fieldMetadataId:$field) { fileId uploadUrl contentType } }',
    { name: label, size: data.length, field: fieldMetadataId },
  );
  const response = await context.request.put(target.uploadUrl, {
    headers: {
      origin: new URL(target.uploadUrl).origin,
      'Content-Type': target.contentType,
    },
    data,
  });
  if (!response.ok())
    throw new Error(`Photo upload failed (${response.status()})`);
  await metadata(
    'mutation ($id: String!) { completeFileUpload(fileId:$id) { id } }',
    { id: target.fileId },
  );
  return [{ fileId: target.fileId, label }];
};

const SYLLABLES = [
  'ka',
  'lo',
  'mi',
  'ren',
  'tor',
  'vel',
  'sa',
  'bri',
  'dun',
  'qua',
  'zel',
  'fo',
  'nim',
  'pra',
  'gu',
  'hel',
  'jor',
  'wis',
];
const COLORS = [
  'green',
  'blue',
  'orange',
  'red',
  'purple',
  'turquoise',
  'sky',
  'pink',
  'yellow',
  'gray',
];

let state = 7;
const random = () =>
  (state = (state * 1103515245 + 12345) % 2147483648) / 2147483648;
const pick = (items) => items[Math.floor(random() * items.length)];
const word = (syllables = 2 + Math.floor(random() * 2)) => {
  const text = Array.from({ length: syllables }, () => pick(SYLLABLES)).join(
    '',
  );
  return text[0].toUpperCase() + text.slice(1);
};
const sometimes = (value, share = 0.8) => (random() < share ? value : null);
const day = (offset) =>
  new Date(Date.UTC(2026, 0, 1) + offset * 86400000).toISOString().slice(0, 10);
const options = (labels) =>
  labels.map((label, position) => ({
    label,
    value: label.toUpperCase().replace(/ /g, '_'),
    color: COLORS[position % COLORS.length],
    position,
  }));
const batches = (items, size = 100) =>
  Array.from({ length: Math.ceil(items.length / size) }, (_, i) =>
    items.slice(i * size, (i + 1) * size),
  );

export const signIn = async (browser, origin) => {
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
  });
  const page = await context.newPage();
  await page.goto(`${origin}/welcome`);
  try {
    await page.getByRole('button', { name: 'Continue', exact: true }).click();
    await page.getByRole('button', { name: 'Sign in' }).click();
    await page.waitForURL(
      (url) =>
        !url.pathname.startsWith('/welcome') &&
        !url.pathname.startsWith('/verify'),
      { timeout: 60000 },
    );
  } catch (error) {
    const text = await page.evaluate(() => document.body.innerText);
    throw new Error(
      `Signing in failed at ${page.url()}, showing: ${text.slice(0, 600)}`,
      { cause: error },
    );
  }
  const call = async (path, query, variables) => {
    for (let attempt = 0; ; attempt++) {
      const response = await context.request.post(`${origin}/${path}`, {
        headers: { origin },
        data: { query, variables },
      });
      const answer = await response.json();
      if (!answer.errors) return answer.data;
      if (
        !JSON.stringify(answer.errors).includes(
          'DEFERRED_WORKSPACE_MIGRATION_ACTIONS_IN_PROGRESS',
        ) ||
        attempt > 100
      ) {
        throw new Error(
          `${path}: ${JSON.stringify(answer.errors).slice(0, 400)}`,
        );
      }
      await new Promise((resolve) => setTimeout(resolve, 2000));
    }
  };
  await page.close();
  return {
    context,
    graphql: (query, variables) => call('graphql', query, variables),
    metadata: (query, variables) => call('metadata', query, variables),
  };
};

const objectsQuery =
  '{ objects(paging: { first: 200 }) { edges { node { id nameSingular namePlural fields(paging: { first: 300 }) { edges { node { id name } } } } } } }';

const VIEWS = [
  {
    key: 'companies',
    object: 'company',
    columns: [
      ['name', 180],
      ['domainName', 150],
      ['people', 220],
      ['accountOwner', 150],
      ['annualRevenue', 150],
      ['address', 200],
      ['linkedinLink', 160],
    ],
  },
  {
    key: 'companies-narrow',
    object: 'company',
    columns: [
      ['name', 120],
      ['people', 120],
      ['domainName', 104],
    ],
  },
  {
    key: 'companies-filtered',
    object: 'company',
    columns: [
      ['name', 180],
      ['people', 200],
      ['annualRevenue', 150],
    ],
    filter: { field: 'name', operand: 'CONTAINS', value: 'Labs' },
  },
  {
    key: 'people',
    object: 'person',
    columns: [
      ['name', 180],
      ['emails', 180],
      ['phones', 160],
      ['company', 160],
      ['jobTitle', 150],
      ['linkedinLink', 150],
      ['createdBy', 140],
    ],
  },
  {
    key: 'people-narrow',
    object: 'person',
    columns: [
      ['name', 133],
      ['company', 133],
      ['jobTitle', 133],
      ['emails', 133, false],
    ],
  },
  {
    key: 'opportunities',
    object: 'opportunity',
    columns: [
      ['name', 180],
      ['stage', 140],
      ['amount', 140],
      ['closeDate', 160],
      ['company', 160],
      ['pointOfContact', 170],
    ],
  },
  {
    key: 'projects-a',
    object: 'project',
    columns: [
      ['name', 180],
      ['status', 150],
      ['budget', 150],
      ['billable', 130],
      ['headcount', 130],
      ['startDate', 150],
      ['tags', 200],
    ],
  },
  {
    key: 'projects-b',
    object: 'project',
    columns: [
      ['name', 180],
      ['brief', 200],
      ['hotline', 170],
      ['keywords', 200],
      ['externalRef', 200],
    ],
  },
  { key: 'projects-no-columns', object: 'project', columns: [] },
  {
    key: 'projects-sum',
    object: 'project',
    columns: [
      ['name', 240],
      ['headcount', 240, true, 'SUM'],
    ],
  },
  {
    key: 'opportunities-sum',
    filter: { field: 'name', operand: 'CONTAINS', value: 'Deal ' },
    object: 'opportunity',
    columns: [
      ['name', 240],
      ['amount', 240, true, 'SUM'],
    ],
  },
  {
    key: 'notes',
    object: 'note',
    columns: [
      ['title', 200],
      ['noteTargets', 420],
      ['bodyV2', 200],
    ],
  },
  {
    key: 'tasks',
    object: 'task',
    columns: [
      ['title', 200],
      ['status', 130],
      ['taskTargets', 420],
      ['dueAt', 160],
    ],
  },
];

const PROJECT_FIELDS = [
  {
    type: 'SELECT',
    name: 'status',
    label: 'Status',
    options: options(['Planned', 'Running', 'Paused', 'Done']),
  },
  {
    type: 'MULTI_SELECT',
    name: 'tags',
    label: 'Tags',
    options: options(['Alpha', 'Beta', 'Gamma', 'Delta', 'Epsilon']),
  },
  { type: 'CURRENCY', name: 'budget', label: 'Budget' },
  { type: 'BOOLEAN', name: 'billable', label: 'Billable', defaultValue: false },
  { type: 'NUMBER', name: 'headcount', label: 'Headcount' },
  { type: 'DATE', name: 'startDate', label: 'Start date' },
  { type: 'RICH_TEXT', name: 'brief', label: 'Brief' },
  { type: 'PHONES', name: 'hotline', label: 'Hotline' },
  { type: 'ARRAY', name: 'keywords', label: 'Keywords' },
  { type: 'UUID', name: 'externalRef', label: 'External ref' },
];

const LONG_COMPANIES = [
  'Kvarnberga Profilering och Utveckling Aktiebolag',
  'Lindqvarn Fastighetsförvaltning Norrlandsgruppen',
  'Torsavel Professionella Tjänster Internationella',
];
const LONG_PEOPLE = [
  [
    'Maximiliana',
    'Kristoffersdotter-Lindqvarn',
    'Head of Strategic Partnerships and Regional Development',
  ],
  [
    'Fredrikalotta',
    'Vallentunasson',
    'Senior Procurement Officer, Northern Region',
  ],
  ['Bo', 'Ek', 'CTO'],
];

// Ids that sort in the order their rows are made. Twenty reads a cell's related records in no set order, so the
// database answers a small table in id order and a large one in row order; with these ids both orders agree.
const ascendingIds = (count) =>
  Array.from({ length: count }, () => crypto.randomUUID()).sort();

export const seed = async (session, { extraPeople = 0 } = {}) => {
  const { graphql, metadata } = session;
  let objects = (await metadata(objectsQuery)).objects.edges.map(
    (edge) => edge.node,
  );
  const object = (name) => objects.find((item) => item.nameSingular === name);

  await metadata(
    'mutation ($input: CreateOneObjectInput!) { createOneObject(input: $input) { id } }',
    {
      input: {
        object: {
          nameSingular: 'project',
          namePlural: 'projects',
          labelSingular: 'Project',
          labelPlural: 'Projects',
          icon: 'IconBriefcase',
          isLabelSyncedWithName: false,
        },
      },
    },
  );
  objects = (await metadata(objectsQuery)).objects.edges.map(
    (edge) => edge.node,
  );
  for (const field of PROJECT_FIELDS) {
    await metadata(
      'mutation ($input: CreateOneFieldMetadataInput!) { createOneField(input: $input) { id } }',
      {
        input: {
          field: {
            objectMetadataId: object('project').id,
            icon: 'IconHash',
            isLabelSyncedWithName: false,
            ...field,
          },
        },
      },
    );
  }
  objects = (await metadata(objectsQuery)).objects.edges.map(
    (edge) => edge.node,
  );

  await metadata(
    'mutation ($id: UUID!, $update: UpdateFieldInput!) { updateOneField(input:{id:$id,update:$update}) { id } }',
    {
      id: object('person').fields.edges.find(
        ({ node }) => node.name === 'emails',
      ).node.id,
      update: { settings: { maxNumberOfValues: 3 } },
    },
  );

  const companyData = [
    ...LONG_COMPANIES.map((name, index) => ({ name, position: -9000 + index })),
    ...Array.from({ length: 40 }, (_, index) => ({
      name: `${word()} ${pick(['AB', 'Labs', 'Works', 'Group', 'Systems'])} ${index + 1}`,
      position: -8000 + index,
      domainName: sometimes({
        primaryLinkUrl: `https://${word().toLowerCase()}${index}.example`,
      }),
      annualRevenue: sometimes({
        amountMicros: Math.floor(random() * 9000) * 1000 * 1_000_000,
        currencyCode: pick(['SEK', 'EUR', 'USD']),
      }),
      linkedinLink: sometimes(
        {
          primaryLinkUrl: `https://social.example/${word().toLowerCase()}${index}`,
        },
        0.5,
      ),
      address: sometimes({
        addressStreet1: `${word()}gatan ${index + 3}`,
        addressCity: pick(['Brennholm', 'Vexby', 'Talmora']),
        addressCountry: 'Sweden',
      }),
    })),
  ];
  const companies = [];
  for (const data of batches(companyData)) {
    companies.push(
      ...(
        await graphql(
          'mutation ($data: [CompanyCreateInput!]!) { createCompanies(data: $data) { id } }',
          { data },
        )
      ).createCompanies.map((company) => company.id),
    );
  }

  const peopleData = [
    ...LONG_PEOPLE.map(([firstName, lastName, jobTitle], index) => ({
      name: { firstName, lastName },
      jobTitle,
      companyId: companies[index],
      position: -9000 + index,
    })),
    ...Array.from({ length: 120 + extraPeople }, (_, index) => {
      const firstName = word();
      const lastName = word(3);
      return {
        name: { firstName, lastName },
        position: -8000 + index,
        emails: sometimes({
          primaryEmail:
            `${firstName}.${lastName}.${index}@example.com`.toLowerCase(),
        }),
        phones: sometimes(
          {
            primaryPhoneNumber: `70${String(Math.floor(random() * 1e7)).padStart(7, '0')}`,
            primaryPhoneCountryCode: 'SE',
            primaryPhoneCallingCode: '+46',
          },
          0.5,
        ),
        jobTitle: sometimes(
          pick(['Buyer', 'Engineer', 'Head of Sales', 'Planner', 'Analyst']),
          0.6,
        ),
        linkedinLink: sometimes(
          {
            primaryLinkUrl: `https://social.example/${firstName.toLowerCase()}${index}`,
          },
          0.4,
        ),
        companyId: sometimes(companies[3 + Math.floor(random() * 25)], 0.85),
      };
    }),
  ];
  const avatarField = object('person').fields.edges.find(
    ({ node }) => node.name === 'avatarFile',
  ).node;
  for (const index of [0, 1, 2, 45, 50, 93, 112]) {
    peopleData[index].avatarFile = await uploadPhoto(
      session,
      avatarField.id,
      index,
    );
  }
  const peopleIds = ascendingIds(peopleData.length);
  peopleData.forEach((person, index) => (person.id = peopleIds[index]));
  const people = [];
  for (const data of batches(peopleData)) {
    people.push(
      ...(
        await graphql(
          'mutation ($data: [PersonCreateInput!]!) { createPeople(data: $data) { id } }',
          { data },
        )
      ).createPeople.map((person) => person.id),
    );
  }

  const opportunities = (
    await graphql(
      'mutation ($data: [OpportunityCreateInput!]!) { createOpportunities(data: $data) { id } }',
      {
        data: Array.from({ length: 25 }, (_, index) => ({
          name: `Deal ${word()} ${index + 1}`,
          position: -8000 + index,
          stage: pick(['NEW', 'SCREENING', 'MEETING', 'PROPOSAL', 'CUSTOMER']),
          amount: sometimes({
            amountMicros: Math.floor(random() * 900) * 1000 * 1_000_000,
            currencyCode: 'SEK',
          }),
          closeDate: sometimes(
            new Date(
              Date.UTC(2026, 11, 1) + Math.floor(random() * 120) * 86400000,
            ).toISOString(),
          ),
          companyId: sometimes(companies[3 + index]),
          pointOfContactId: sometimes(people[3 + index]),
        })),
      },
    )
  ).createOpportunities.map((opportunity) => opportunity.id);

  const projects = (
    await graphql(
      'mutation ($data: [ProjectCreateInput!]!) { createProjects(data: $data) { id } }',
      {
        data: Array.from({ length: 40 }, (_, index) => ({
          name: `${word()} ${pick(['Launch', 'Migration', 'Rollout', 'Audit', 'Pilot'])} ${index + 1}`,
          position: -8000 + index,
          status: sometimes(pick(['PLANNED', 'RUNNING', 'PAUSED', 'DONE'])),
          tags: sometimes(
            ['ALPHA', 'BETA', 'GAMMA', 'DELTA', 'EPSILON'].filter(
              () => random() < 0.5,
            ),
          ),
          budget: sometimes({
            amountMicros: Math.floor(random() * 5000) * 1000 * 1_000_000,
            currencyCode: pick(['SEK', 'EUR', 'USD']),
          }),
          billable: random() < 0.5,
          headcount: sometimes(Math.floor(random() * 40)),
          startDate: sometimes(day(Math.floor(random() * 500) - 200)),
          ...(random() < 0.7
            ? {
                brief: {
                  markdown: `${word()} ${word().toLowerCase()} for the ${word().toLowerCase()} team, with ${word().toLowerCase()} checks.`,
                },
              }
            : {}),
          hotline: sometimes(
            {
              primaryPhoneNumber: `70${String(Math.floor(random() * 1e7)).padStart(7, '0')}`,
              primaryPhoneCountryCode: 'SE',
              primaryPhoneCallingCode: '+46',
            },
            0.7,
          ),
          keywords: sometimes(
            Array.from({ length: 1 + Math.floor(random() * 4) }, () =>
              word().toLowerCase(),
            ),
            0.7,
          ),
          externalRef: sometimes(crypto.randomUUID()),
        })),
      },
    )
  ).createProjects.map((project) => project.id);

  const targets = [
    ['targetCompanyId', companies[0]],
    ['targetCompanyId', companies[4]],
    ['targetPersonId', people[0]],
    ['targetPersonId', people[5]],
    ['targetPersonId', people[2]],
    ['targetOpportunityId', opportunities[0]],
    ['targetProjectId', projects[0]],
  ];
  for (const [kind, Name] of [
    ['note', 'Note'],
    ['task', 'Task'],
  ]) {
    const id = (
      await graphql(
        `mutation ($data: ${Name}CreateInput!) { create${Name}(data: $data) { id } }`,
        {
          data: {
            title: `Seven targets of four objects (${kind})`,
            position: -9000,
          },
        },
      )
    )[`create${Name}`].id;
    const joinIds = ascendingIds(targets.length);
    for (const [index, [field, targetId]] of targets.entries()) {
      await graphql(
        `mutation ($data: ${Name}TargetCreateInput!) { create${Name}Target(data: $data) { id } }`,
        {
          data: { id: joinIds[index], [`${kind}Id`]: id, [field]: targetId },
        },
      );
    }
  }

  const views = [];
  for (const view of VIEWS) {
    const target = object(view.object);
    const fieldId = (name) =>
      target.fields.edges.find((edge) => edge.node.name === name).node.id;
    const { createView } = await metadata(
      'mutation ($input: CreateViewInput!) { createView(input: $input) { id } }',
      {
        input: {
          name: `Look: ${view.key}`,
          objectMetadataId: target.id,
          type: 'TABLE',
          icon: 'IconTable',
        },
      },
    );
    for (const [
      position,
      [name, size, isVisible = true, aggregateOperation],
    ] of view.columns.entries()) {
      await metadata(
        'mutation ($input: CreateViewFieldInput!) { createViewField(input: $input) { id } }',
        {
          input: {
            viewId: createView.id,
            fieldMetadataId: fieldId(name),
            position,
            isVisible,
            size,
            aggregateOperation,
          },
        },
      );
    }
    if (view.filter) {
      await metadata(
        'mutation ($input: CreateViewFilterInput!) { createViewFilter(input: $input) { id } }',
        {
          input: {
            viewId: createView.id,
            fieldMetadataId: fieldId(view.filter.field),
            operand: view.filter.operand,
            value: view.filter.value,
          },
        },
      );
    }
    views.push({
      key: view.key,
      plural: target.namePlural,
      viewId: createView.id,
    });
  }
  return views;
};
