import { pasted, written, type Written } from '~/areas/shape/Choices';

const began = written([
  { is: 'java', words: 'Java', color: 'blue' },
  { is: 'react', words: 'Raect', color: 'red' },
  { is: 'go', words: 'Go', color: 'green' },
]);

/** What becomes of the choices when the text goes through these, one after the other, as while somebody types. */
const through = (...texts: string[]) =>
  texts
    .reduce<Written[]>((now, text) => pasted(text, now, began), began)
    .map(({ is, words }) => `${is || '+'}=${words}`)
    .join(' ');

const typed = (before: string, words: string[], after: string) =>
  words.map((word) => `${before}\n${word}\n${after}`);

it('keeps a choice whose words are corrected letter by letter, and then another one', () => {
  const first = typed('Java', ['Raec', 'Rae', 'Ra', 'Re', 'Rea', 'Reac', 'React'], 'Go');
  expect(through(...first)).toBe('java=Java react=React go=Go');
  expect(through(...first, 'Java\nReact\nG', 'Java\nReact\nGo', 'Java\nReact\nGol')).toBe('java=Java react=React go=Gol');
  // Written anew from an empty line, and by way of another choice's words.
  expect(through(...typed('Java', ['', 'R', 'React'], 'Go'))).toBe('java=Java react=React go=Go');
  expect(through(...typed('Java', ['Go', 'Golang'], 'Go'))).toBe('java=Java react=Golang go=Go');
});

it('finds a choice again that went for a moment, as when two lines are joined by a slip', () => {
  expect(through('JavaRaect\nGo', 'Java\nRaect\nGo')).toBe('java=Java react=Raect go=Go');
});

it('makes a new choice of a line that is added, and of several that are pasted, and lets go of what is taken away', () => {
  expect(through('Java\nRaect\nGo\nR', 'Java\nRaect\nGo\nRust')).toBe('java=Java react=Raect go=Go +=Rust');
  expect(through('Java\nRust\nZig')).toBe('java=Java +=Rust +=Zig');
  expect(through('Java\nGo\nRust')).toBe('java=Java go=Go +=Rust');
  expect(through('Java\nGo')).toBe('java=Java go=Go');
  // The words of a choice that has others now are a choice of their own.
  expect(through(...typed('Java', ['React'], 'Go'), 'Java\nReact\nGo\nRaect')).toBe('java=Java react=React go=Go +=Raect');
});
