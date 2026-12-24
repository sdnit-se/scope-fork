import { Dropdown } from 'twenty-ui/components/navigation';
import { Loader } from 'twenty-ui/primitives/feedback';

import { useButton } from '@/command-menu-item/hooks/useButton';
import { type Button } from '~/areas/area';

export const CommandMenuDropdownActionItem = ({
  button,
}: {
  button: Button;
}) => {
  const { label, isAtWork, press } = useButton(button);

  return (
    <Dropdown.ActionItem
      disabled={isAtWork}
      onClick={press}
      closeOnClick={false}
      startIcon={<button.Icon />}
      endIcon={isAtWork ? <Loader /> : undefined}
    >
      {label}
    </Dropdown.ActionItem>
  );
};
