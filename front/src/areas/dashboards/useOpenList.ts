import { useNavigate } from 'react-router-dom';
import { type Where } from 'scope';

import { many } from '@/records/kinds';

/** Opens the list of a kind with exactly the records that pass a test. */
export const useOpenList = () => {
  const navigate = useNavigate();

  return (kind: string, where: Where | undefined) =>
    navigate(
      `/objects/${many(kind)}${where ? `?where=${encodeURIComponent(JSON.stringify(where))}` : ''}`,
    );
};
