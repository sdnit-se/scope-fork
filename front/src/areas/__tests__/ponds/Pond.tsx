import { useLingui } from '@lingui/react/macro';
import { useParams } from 'react-router-dom';

export default function Pond() {
  const { id = 'none' } = useParams();
  const { t } = useLingui();

  return <h1>{t`This is pond ${id}`}</h1>;
}
