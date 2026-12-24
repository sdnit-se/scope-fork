import { MAIL, parseRoute, renamed } from '../route.ts';

const ID = '80000000-0000-4000-8000-000000000001';

it('has a page for each tab, for a new mail, and for writing and seeing each mail and design', () => {
  for (const [address, route] of [
    [MAIL.home, { screen: 'mail', tab: 'emails' }],
    [`${MAIL.home}/`, { screen: 'mail', tab: 'emails' }],
    [MAIL.designs, { screen: 'mail', tab: 'designs' }],
    [MAIL.brand, { screen: 'mail', tab: 'brand' }],
    [MAIL.archive, { screen: 'mail', tab: 'archive' }],
    [MAIL.new, { screen: 'newMail' }],
    [MAIL.designer('email', ID), { screen: 'designer', kind: 'email', id: ID }],
    [MAIL.designer('design', ID.toUpperCase()), { screen: 'designer', kind: 'design', id: ID }],
    [MAIL.recipients(ID), { screen: 'designer', kind: 'email', id: ID, step: 'recipients' }],
    [MAIL.review(ID), { screen: 'designer', kind: 'email', id: ID, step: 'review' }],
    [MAIL.preview('design', ID), { screen: 'mailPreview', kind: 'design', id: ID }],
  ] as const)
    expect([address, parseRoute(address)]).toEqual([address, route]);

  for (const rest of ['email', 'email/no-id', `email/${ID}/send`, `other/${ID}`, 'new/more', `design/${ID}/review`])
    expect(parseRoute(`${MAIL.home}/${rest}`)).toEqual({ screen: 'unknown' });
});

it('leads an address from when they were in Swedish to the one of today', () => {
  for (const [before, now] of [
    ['/shebang/epost', MAIL.home],
    ['/shebang/epost/designer', MAIL.designs],
    ['/shebang/epost/varumarke', MAIL.brand],
    ['/shebang/epost/arkiv', MAIL.archive],
    ['/shebang/epost/nytt', MAIL.new],
    [`/shebang/epost/mejl/${ID}`, MAIL.designer('email', ID)],
    [`/shebang/epost/design/${ID}/forhandsgranska`, MAIL.preview('design', ID)],
  ] as const) {
    expect(renamed(before)).toBe(now);
    expect(renamed(now)).toBe(now);
  }
});
