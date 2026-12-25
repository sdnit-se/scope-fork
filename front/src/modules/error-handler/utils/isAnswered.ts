/** Whether the server answers. A page that is loaded again without a line gives way to one of the browser's own, which says that there is none. */
export const isAnswered = () =>
  fetch('/build-version.txt', { cache: 'no-store' }).then(
    ({ ok }) => ok,
    () => false,
  );
