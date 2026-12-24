#!/usr/bin/env bun
// Brings the old program's news, which were a file and in no database:
//
//     SCOPE_ADDRESS=https://crm.example.com SCOPE_KEY=scope_... bun move/news/news.ts news.json
//
// The key is one that may write news, such as `scope key news owner` gives. Doing it again brings only what is new in the file. There is no
// way back, since the old program still has its own.
import { connect, type Id } from '../../server/client/scope.ts';

type Old = { date: string; title: string; text: string; link?: { label: string; href: string } };

const [file] = process.argv.slice(2);
const { SCOPE_ADDRESS, SCOPE_KEY } = process.env;
if (!file || !SCOPE_ADDRESS || !SCOPE_KEY) throw new Error('usage: SCOPE_ADDRESS=... SCOPE_KEY=... news.ts news.json');
const scope = connect(SCOPE_ADDRESS.replace(/\/$/, ''), SCOPE_KEY);

/** The same news has the same id each time. */
const idOf = ({ date, title }: Old): Id => {
  const hex = new Bun.CryptoHasher('sha256').update(`news ${date} ${title}`).digest('hex');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-8${hex.slice(13, 16)}-8${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
};

const all: Old[] = await Bun.file(file).json();
const { rows } = await scope.find('news', { fields: ['title'], limit: 2000 });
const there = new Set(rows.map(({ id }) => id));
// The newest stands first in the file, and of one day the page shows last what was written first.
const missing = all.filter((one) => !there.has(idOf(one))).reverse();
for (const one of missing)
  await scope.make('news', { day: one.date, title: one.title, body: one.text, link: one.link?.href, link_words: one.link?.label }, idOf(one));
console.log(`${missing.length} brought, ${all.length - missing.length} were here.`);
