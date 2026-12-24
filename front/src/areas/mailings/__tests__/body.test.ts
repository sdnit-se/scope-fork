import { pageOf } from '../body';

const words = (text: string, ...marks: object[]) => ({
  type: 'text',
  text,
  marks,
});

it('draws what the first tool kept as a tree, and nothing that somebody typed becomes code', () => {
  const body = {
    type: 'doc',
    content: [
      { type: 'heading', attrs: { level: 1 }, content: [words('Hi & welcome')] },
      {
        type: 'paragraph',
        content: [
          words('<script>', { type: 'bold' }),
          { type: 'hardBreak' },
          words('here', {
            type: 'link',
            attrs: { href: 'https://example.test/?a="b"' },
          }),
        ],
      },
      { type: 'bulletList', content: [{ type: 'listItem', content: [words('One')] }] },
      { type: 'button', attrs: { href: 'https://example.test/', label: 'Come' } },
      { type: 'somethingNew', content: [words('stays')] },
    ],
  };

  expect(pageOf(JSON.stringify(body))).toBe(
    '<h1>Hi &amp; welcome</h1><p><strong>&lt;script&gt;</strong><br><a href="https://example.test/?a=&quot;b&quot;">here</a></p><ul><li>One</li></ul><p><a href="https://example.test/">Come</a></p>stays',
  );
});

it('shows a page as it is, and plain words in paragraphs', () => {
  expect(pageOf('<p class="a">Hi</p>')).toBe('<p class="a">Hi</p>');
  expect(pageOf('Hi\nyou\n\n1 < 2')).toBe('<p>Hi<br>you</p><p>1 &lt; 2</p>');
});
