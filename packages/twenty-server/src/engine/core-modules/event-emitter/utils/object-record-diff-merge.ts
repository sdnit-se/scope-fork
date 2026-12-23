export function objectRecordDiffMerge(
  oldRecord: Record<string, any>,
  newRecord: Record<string, any>,
): Record<string, any> {
  const result: Record<string, any> = { diff: {} };

  Object.keys(oldRecord.diff ?? {}).forEach((key) => {
    if (newRecord.diff && newRecord.diff[key]) {
      result.diff[key] = {
        before: oldRecord.diff[key].before,
        after: newRecord.diff[key].after,
      };
    } else {
      result.diff[key] = oldRecord.diff[key];
    }
  });

  Object.keys(newRecord.diff ?? {}).forEach((key) => {
    if (!result.diff[key]) {
      result.diff[key] = newRecord.diff[key];
    }
  });

  return result;
}
