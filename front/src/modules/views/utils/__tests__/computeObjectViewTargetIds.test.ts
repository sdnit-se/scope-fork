import { computeObjectViewTargetIds } from '@/views/utils/computeObjectViewTargetIds';
import { ViewKey, ViewType } from '~/types/old';

const makeView = (
  id: string,
  position: number,
  key: ViewKey | null,
) => ({
  id,
  objectMetadataId: 'metadata-1',
  key,
  type: ViewType.TABLE,
  position,
});

const indexView = makeView('view-index', 0, ViewKey.INDEX);
const firstSelectableView = makeView('view-first-selectable', 1, null);
const userView = makeView('view-user', 7, null);

describe('computeObjectViewTargetIds', () => {
  it('should resolve the lowest-positioned non-index view regardless of array order', () => {
    const result = computeObjectViewTargetIds({
      views: [userView, indexView, firstSelectableView],
      objectMetadataId: 'metadata-1',
    });

    expect(result.firstSelectableViewId).toBe('view-first-selectable');
    expect(result.indexViewId).toBe('view-index');
  });

  it('should ignore views belonging to another object', () => {
    const result = computeObjectViewTargetIds({
      views: [indexView, firstSelectableView],
      objectMetadataId: 'metadata-2',
    });

    expect(result.indexViewId).toBeUndefined();
  });
});
