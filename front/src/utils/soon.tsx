import {
  type ComponentType,
  lazy,
  type ReactNode,
  Suspense,
  useState,
} from 'react';

type Loaded<P> = { default: ComponentType<P> };

const waiting: (() => Promise<unknown>)[] = [];

/**
 * A part of the screen that the first page does without. It is loaded when somebody comes to it, or before that, when the first page has been
 * there for a moment, and then it is there at once. With `meanwhile` that stands in its place while it loads, and otherwise all of the page waits.
 */
export const soon = <P extends object>(
  load: () => Promise<Loaded<P>>,
  meanwhile?: ReactNode,
) => {
  let there: ComponentType<P> | undefined;
  const loading = (): Promise<Loaded<P>> =>
    load().then(
      (loaded) => {
        there = loaded.default;

        return loaded;
      },
      async (error) => {
        if (navigator.onLine) throw error;
        // The line is gone and not the part. What somebody reads stays there, and this comes when the line does.
        await new Promise((go) =>
          window.addEventListener('online', go, { once: true }),
        );

        return loading();
      },
    );
  const Later = lazy(loading);
  waiting.push(loading);

  return function Soon(props: P) {
    // What it is stays the same for as long as it shows, or what somebody has typed in it would be gone.
    const [Shown] = useState<ComponentType<P>>(() => there ?? Later);

    return meanwhile === undefined ? (
      <Shown {...props} />
    ) : (
      <Suspense fallback={meanwhile}>
        <Shown {...props} />
      </Suspense>
    );
  };
};

/** Loads all of them, one after the other. One that cannot be loaded now is tried again when somebody comes to it. */
export const loadTheRest = async () => {
  for (const load of waiting.splice(0)) await load().catch(() => undefined);
};
