import { useEffect, useRef, useState } from 'react';

type Taker = { take: (files: File[]) => void; over: (isOver: boolean) => void };

/** What is on the page that takes files, the last one to come first. */
const takers: Taker[] = [];

const hasFiles = ({ dataTransfer }: DragEvent) =>
  dataTransfer?.types?.includes('Files') ?? false;

// The browser would open a file that is dropped where nobody takes it, in place of Scope and of all that somebody was doing there. What takes one
// itself, such as the text of a note, has said so by now.
window.addEventListener('dragenter', (event) => {
  // Safari 26 lets nothing fall on what it has only just come to, unless this says that something may. Where it may, `dragover` says a moment later.
  event.preventDefault();
  if (hasFiles(event)) takers.at(-1)?.over(true);
});
window.addEventListener('dragleave', (event) => {
  if (event.relatedTarget === null) takers.at(-1)?.over(false);
});
window.addEventListener('dragover', (event) => {
  if (!hasFiles(event) || event.defaultPrevented) return;
  event.preventDefault();
  if (event.dataTransfer)
    event.dataTransfer.dropEffect = takers.length > 0 ? 'copy' : 'none';
});
window.addEventListener('drop', (event) => {
  if (!hasFiles(event)) return;
  const taker = takers.at(-1);
  taker?.over(false);
  if (event.defaultPrevented) return;
  event.preventDefault();
  taker?.take([...(event.dataTransfer?.files ?? [])]);
});

/** Takes the files that are dropped anywhere on the page, if there is something to do with them. It says whether some are held over it. */
export const useDropped = (take: ((files: File[]) => void) | undefined) => {
  const [isOver, setIsOver] = useState(false);
  const latest = useRef(take);
  useEffect(() => {
    latest.current = take;
  });

  const takes = take !== undefined;
  useEffect(() => {
    if (!takes) return undefined;
    const taker: Taker = {
      take: (files) => latest.current?.(files),
      over: setIsOver,
    };
    takers.push(taker);

    return () => void takers.splice(takers.indexOf(taker), 1);
  }, [takes]);

  return isOver && takes;
};
