import { visit } from '~/areas/news/NewsPage';

it('marks what has come since the last visit, and nothing in a browser that remembers nothing', () => {
  localStorage.setItem('crm-news-seen', '2026-12-20');
  const isNew = visit();
  expect(isNew('2026-12-21')).toBe(true);
  expect(isNew('2026-12-20')).toBe(false);
  expect(visit()('2026-12-21')).toBe(
    new Date().toLocaleDateString('sv-SE') < '2026-12-21',
  );
  jest.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
    throw new Error();
  });
  expect(visit()('2099-01-01')).toBe(false);
});
