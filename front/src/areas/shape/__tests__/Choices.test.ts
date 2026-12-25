import { pasted, written } from '~/areas/shape/Choices';

const began = written([
  { is: 'java', words: 'Java' },
  { is: 'react', words: 'Raect' },
  { is: 'go', words: 'Go' },
  { is: 'customer', words: 'Customer' },
  { is: 'customer_old', words: 'Customer old' },
]);

/** Which choice each line is, and `+` for a new one. */
const means = (...lines: string[]) =>
  pasted(lines.join('\n'), began)
    .map(({ is }) => is || '+')
    .join(' ');

it('keeps the choices whose words are corrected, also when others are added and taken away', () => {
  const all = 'java react go customer customer_old';
  expect(means('Java', 'React', 'Go', 'Customer', 'Customer new')).toBe(all);
  expect(means('JAVA ', 'React', '', 'Go', 'Customer', 'Customer old', 'Rust')).toBe(`${all} +`);
  expect(means('Java 21', 'Raect', 'Golang', 'Customer')).toBe('java react go customer');
  expect(pasted('Java\nReact\nGo', began)[1]).toMatchObject({ is: 'react', words: 'React' });
});

it('finds them again in another order', () => {
  expect(means('Go', 'Java', 'Raect')).toBe('go java react');
});

it('takes a line for a new choice when nobody can say which one it was', () => {
  expect(means('X', 'Y', 'Z', 'A', 'B')).toBe('+ + + + +');
  expect(means('Java', 'X', 'Y', 'Customer', 'Customer old')).toBe('java + + customer customer_old');
  expect(means('JavaRaect', 'Go', 'Customer', 'Customer old')).toBe('+ go customer customer_old');
  expect(means('Java', 'React', 'Go', 'Raect')).toBe('java + go react');
  expect(means('Java', 'Raect', 'Customer', 'Customer old', 'Golang')).toBe('java react customer customer_old +');
});
