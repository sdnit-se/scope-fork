import { useFieldHere } from '@/records/useFieldHere';

/** Whether the field is edited where it stands, without anything that opens: a tick box. */
export const useIsFieldInputOnly = () => useFieldHere().field?.type === 'flag';
