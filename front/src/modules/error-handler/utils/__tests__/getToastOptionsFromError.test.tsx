import { Refused } from 'scope';

import { getToastOptionsFromError } from '@/error-handler/utils/getToastOptionsFromError';

it('says why something was refused', () => {
  const error = new Refused({
    code: 'forbidden',
    sentence: 'Your role may not change Companies.',
  });
  expect(getToastOptionsFromError({ error })).toEqual({
    status: 'error',
    children: 'Your role may not change Companies.',
  });
});

it('says no more than that something went wrong when it is a fault', () => {
  expect(
    getToastOptionsFromError({ error: new TypeError('x is undefined') }),
  ).toEqual({ status: 'error', children: 'An error occurred.' });
});

it('says what the screen says when it has words of its own', () => {
  expect(
    getToastOptionsFromError({ error: new Error(), children: 'Not sent.' })
      ?.children,
  ).toBe('Not sent.');
});

it('says nothing of what somebody stopped themselves', () => {
  expect(
    getToastOptionsFromError({ error: new DOMException('', 'AbortError') }),
  ).toBeUndefined();
});
