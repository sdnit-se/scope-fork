import type { Attachment } from 'svelte/attachments';

export const css =
  (styles: Record<string, string | number | undefined>): Attachment<HTMLElement> =>
  (element) => {
    const set = Object.entries(styles).filter((entry): entry is [string, string | number] => entry[1] !== undefined && entry[1] !== '');

    for (const [property, value] of set) element.style.setProperty(property, String(value));

    return () => {
      for (const [property] of set) element.style.removeProperty(property);
    };
  };

export const px = (value: number | undefined): string => `${value ?? 0}px`;
