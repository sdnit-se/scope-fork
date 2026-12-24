/** Where a link leads, short enough to be read: `boats.test/offer`. */
export const where = (link: string) => {
  try {
    const { hostname, pathname } = new URL(link);

    return `${hostname.replace(/^www\./, '')}${decodeURI(pathname).replace(/\/$/, '')}`;
  } catch {
    return link;
  }
};
