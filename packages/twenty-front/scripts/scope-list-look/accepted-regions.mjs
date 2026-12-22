export const ACCEPTED_REGIONS = [
  {
    name: 'header sort arrow',
    find: () =>
      [...document.querySelectorAll('svg')]
        .filter((icon) => {
          const box = icon.getBoundingClientRect();
          return box.top > 88 && box.bottom < 122;
        })
        .filter((icon) => {
          const cell = icon.parentElement;
          return (
            cell &&
            cell.querySelectorAll('svg').length > 1 &&
            cell.lastElementChild === icon
          );
        })
        .map((icon) => icon.getBoundingClientRect()),
  },
  {
    name: 'the "+" column',
    find: () =>
      [...document.querySelectorAll('[aria-label="Add column"]')]
        .map((button) => button.closest('.header-cell') ?? button)
        .map((cell) => {
          const box = cell.getBoundingClientRect();
          return {
            left: box.left,
            top: 0,
            right: innerWidth,
            bottom: innerHeight,
          };
        }),
  },
  {
    name: 'the "Add New" row',
    find: () =>
      [...document.querySelectorAll('span, div')]
        .filter(
          (element) =>
            element.childElementCount === 0 &&
            element.textContent.trim() === 'Add New' &&
            element.getBoundingClientRect().left > 220,
        )
        .map((element) => {
          const box = element.getBoundingClientRect();
          return {
            left: 220,
            top: box.top - 8,
            right: innerWidth,
            bottom: box.bottom + 8,
          };
        }),
  },
  {
    name: 'the footer',
    find: () =>
      [...document.querySelectorAll('span, div')]
        .filter(
          (element) =>
            element.childElementCount === 0 &&
            element.textContent.trim() === 'Calculate',
        )
        .map((element) => {
          const box = element.getBoundingClientRect();
          return {
            left: 220,
            top: box.top - 10,
            right: innerWidth,
            bottom: innerHeight,
          };
        }),
  },
];
