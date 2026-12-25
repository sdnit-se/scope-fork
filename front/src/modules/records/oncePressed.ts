/** As long as a double click may take, for whoever takes their time. */
const DOUBLE = 700;

let isUnderWay = false;
let pressedAt = -Infinity;

/**
 * Does what a press on "New" asks for, and nothing for a press that comes while that is on its way or right after it. Many press everything
 * twice, or once more when nothing comes at once, and would have an empty record beside the one that they wanted.
 */
export const oncePressed = async (work: () => Promise<void>) => {
  if (isUnderWay || performance.now() - pressedAt < DOUBLE) return;
  isUnderWay = true;
  pressedAt = performance.now();
  try {
    await work();
  } finally {
    isUnderWay = false;
  }
};
