import { useStore } from 'jotai';
import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import { type Find, scope, sentence, type Where } from 'scope';

import { see } from '@/records/seen';
import { type Row } from '@/records/values';
import { word } from '~/areas/word';

export const PAGE = 100;

/** A hundred rows of a list, or of one of its groups. */
export type Wanted = { part: string; where?: Where; page: number };

type Page = { ask: string; rows?: Row[]; stop: () => void };

/**
 * The rows of a list that are on the screen, a hundred at a time, each hundred true for as long as it shows. While another
 * question waits for its answer, the rows of the one before go on showing.
 */
export const usePages = (ask: Omit<Find, 'limit' | 'skip' | 'where'>, wanted: Wanted[]) => {
  const store = useStore();
  const [, draw] = useReducer((n: number) => n + 1, 0);
  const [sorry, setSorry] = useState<string>();
  const pages = useRef(new Map<string, Page>());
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
      const now: Page = { ask: own, rows: was?.rows, stop: () => undefined };
      open.set(place, now);
      now.stop = scope.watch(
        () => scope.act('find', { ...ask, where, limit: PAGE, skip: page * PAGE }).then(({ answer }) => answer),
        ({ rows }) => {
          if (open.get(place) !== now) return;
          see(store, ask.kind, rows as Row[]);
          now.rows = rows as Row[];
          setSorry(undefined);
          draw();
        },
        (error) => {
          if (open.get(place) !== now) return;
          now.rows = undefined;
          setSorry(word(sentence(error)));
        },
      );
    }
    const still = new Set(names.split('\n'));
    for (const [place, { stop }] of open) {
      if (still.has(place)) continue;
      stop();
      open.delete(place);
    }
    // The text of the question is all it rests on.
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, [store, question, names]);

  const at = useCallback((part: string, n: number) => pages.current.get(`${part} ${Math.floor(n / PAGE)}`)?.rows?.[n % PAGE], []);
  /** How many are known to be there, before anybody has counted. */
  const known = useCallback((part: string) => pages.current.get(`${part} 0`)?.rows?.length, []);

  return { at, known, sorry };
};
