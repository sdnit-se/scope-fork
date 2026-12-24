import { currentWorkspaceMemberState } from '@/auth/states/currentWorkspaceMemberState';
import { PictureInput } from '@/file/components/PictureInput';
import { usePicture } from '@/file/pictures';
import { useCanEditProfileField } from '@/settings/profile/hooks/useCanEditProfileField';
import { useAtomStateValue } from '@/ui/utilities/state/jotai/hooks/useAtomStateValue';

type WorkspaceMemberPictureUploaderProps = {
  workspaceMemberId: string;
  disabled?: boolean;
};

export const WorkspaceMemberPictureUploader = ({
  workspaceMemberId,
  disabled = false,
}: WorkspaceMemberPictureUploaderProps) => {
  const me = useAtomStateValue(currentWorkspaceMemberState);
  const { canEdit } = useCanEditProfileField('profilePicture');

  return (
    <PictureInput
      of={workspaceMemberId}
      picture={usePicture(workspaceMemberId)}
      disabled={me?.id === workspaceMemberId ? !canEdit : disabled}
    />
  );
};
