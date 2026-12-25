import { useStore } from 'jotai';
import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import { type Find, rowsAsStood, scope, sentence, standing, type Where } from 'scope';

import { see } from '@/records/seen';
import { type Row } from '@/records/values';
import { word } from '~/areas/word';

export const PAGE = 100;

/** A hundred rows of a list, or of one of its groups. */
export type Wanted = { part: string; where?: Where; page: number };

type Page = { ask: string; page: number; rows?: Row[]; stop: () => void };

/**
 * What stands in each hundred. Two of them are not asked at the same moment, so a record that goes from one to the next can be in both answers.
 * It stands once, in the first, or whoever goes down the list would come to it a second time.
 */
const arranged = (pages: Map<string, Page>) => {
  const met = new Set<string>();
  return new Map(
    [...pages].toSorted(([, a], [, b]) => a.page - b.page).map(([place, { rows }]) => [place, rows?.filter(({ id }) => !met.has(id) && met.add(id))]),
  );
};

/**
 * The rows of a list that are on the screen, a hundred at a time, each hundred true for as long as it shows. While another
 * question waits for its answer, the rows of the one before go on showing.
 */
export const usePages = (ask: Omit<Find, 'limit' | 'skip' | 'where'>, wanted: Wanted[]) => {
  const store = useStore();
  const [, draw] = useReducer((n: number) => n + 1, 0);
  const [sorry, setSorry] = useState<string>();
  const pages = useRef(new Map<string, Page>());
  const stood = useRef<ReturnType<typeof arranged>>(undefined);
  const asked = JSON.stringify(ask);
  const names = wanted.map(({ part, page }) => `${part} ${page}`).join('\n');
  const question = asked + JSON.stringify(wanted.map(({ where }) => where ?? null));

  useEffect(() => {
    const open = pages.current;
    return () => {
      open.forEach(({ stop }) => stop());
      open.clear();
    };
  }, []);

  useEffect(() => {
    const open = pages.current;
    for (const { part, where, page } of wanted) {
      const place = `${part} ${page}`;
      const own = JSON.stringify([ask, where]);
      const was = open.get(place);
      if (was?.ask === own) continue;
      was?.stop();
      const now: Page = { ask: own, page, rows: was?.rows, stop: () => undefined };
      open.set(place, now);
      const { hear, leave } = standing<{ rows: Row[] }>(({ rows }) => {
        see(store, ask.kind, rows);
        now.rows = rows;
        stood.current = undefined;
        setSorry(undefined);
        draw();
      }, rowsAsStood);
      const stop = scope.watch(
        () => scope.act('find', { ...ask, where, limit: PAGE, skip: page * PAGE }).then(({ answer }) => answer),
        (answer) => open.get(place) === now && hear({ rows: answer.rows as Row[] }),
        (error) => {
          if (open.get(place) !== now) return;
          now.rows = undefined;
          stood.current = undefined;
          setSorry(word(sentence(error)));
        },
      );
      now.stop = () => {
        stop();
        leave();
      };
    }
    const still = new Set(names.split('\n'));
    for (const [place, { stop }] of open) {
      if (still.has(place)) continue;
      stop();
      open.delete(place);
    }
    stood.current = undefined;
    // The text of the question is all it rests on.
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, [store, question, names]);

  const at = useCallback((part: string, n: number) => (stood.current ??= arranged(pages.current)).get(`${part} ${Math.floor(n / PAGE)}`)?.[n % PAGE], []);
  /** How many are known to be there, before anybody has counted. */
  const known = useCallback((part: string) => pages.current.get(`${part} 0`)?.rows?.length, []);

  return { at, known, sorry };
};
