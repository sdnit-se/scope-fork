import { styled } from '@linaria/react';
import { useLingui } from '@lingui/react/macro';
import { useState } from 'react';
import { scope, sentence } from 'scope';
import { LightIconButton } from 'twenty-ui/components/input';
import { useToast } from 'twenty-ui/components/feedback';
import { Dropdown } from 'twenty-ui/components/navigation';
import {
  IconCalendar,
  IconDotsVertical,
  IconDownload,
  IconPencil,
  IconTrash,
} from 'twenty-ui/icon';
import { Card } from 'twenty-ui/primitives/surfaces';
import { OverflowingTextWithTooltip } from 'twenty-ui/primitives/typography';
import { themeCssVariables, useTheme } from 'twenty-ui/theme';

import { FileIcon } from '@/file/components/FileIcon';
import { fileAddress, type KeptFile } from '@/file/files';
import { SettingsTextInput } from '@/ui/input/components/SettingsTextInput';
import { DropdownContent } from '@/ui/layout/dropdown/components/DropdownContent';
import { DropdownRoot } from '@/ui/layout/dropdown/components/DropdownRoot';
import { GenericDropdownContentWidth } from '@/ui/layout/dropdown/constants/GenericDropdownContentWidth';
import { isNavigationModifierPressed } from '@/ui/navigation/utils/isNavigationModifierPressed';
import { formatToHumanReadableDate } from '~/utils/date-utils';

const StyledRow = styled(Card.Content)`
  align-items: center;
  display: flex;
  gap: ${themeCssVariables.spacing[2]};
  height: ${themeCssVariables.spacing[12]};
  padding: 0 ${themeCssVariables.spacing[4]};
`;

const StyledLeftContent = styled.div`
  align-items: center;
  display: flex;
  flex: 1;

  gap: ${themeCssVariables.spacing[3]};
  overflow: auto;
  width: 100%;
`;

const StyledRightContent = styled.div`
  align-items: center;
  display: flex;
  gap: ${themeCssVariables.spacing['0.5']};
`;

const StyledCalendarIconContainer = styled.div`
  align-items: center;
  color: ${themeCssVariables.font.color.light};
  display: flex;
`;

const StyledLink = styled.a`
  align-items: center;
  color: ${themeCssVariables.font.color.primary};
  cursor: pointer;
  display: flex;
  text-decoration: none;
  width: 100%;

  :hover {
    color: ${themeCssVariables.font.color.secondary};
  }
`;

const StyledLinkContainer = styled.div`
  overflow: auto;
  width: 100%;
`;

const StyledTextInputContainer = styled.div`
  width: 100%;
`;

type FileRowProps = {
  file: KeptFile;
  /** Whether the colleague may change what the file is on, and so its files. */
  canChange: boolean;
  divider: boolean;
  onShow: () => void;
};

export const FileRow = ({ file, canChange, divider, onShow }: FileRowProps) => {
  const { t } = useLingui();
  const theme = useTheme();
  const { enqueueToast } = useToast();
  const whole = file.name ?? '';
  const [, name, extension] = /^(.+?)(\.[^.]*)?$/s.exec(whole) ?? [
    '',
    whole,
    '',
  ];
  // Only while somebody writes another name. The ending stays.
  const [typed, setTyped] = useState<string>();
  const address = fileAddress(file.id);

  const tell = (e: unknown) =>
    enqueueToast({ status: 'error', children: sentence(e) });

  const rename = () => {
    if (typed === undefined) return;
    setTyped(undefined);
    const next = `${typed.trim()}${extension ?? ''}`;
    if (typed.trim() !== '' && next !== whole)
      scope.set('file', file.id, { name: next }, { name: whole }).catch(tell);
  };

  return (
    <StyledRow
      divider={divider}
      data-row={file.id}
      onClick={({ target }) => {
        if (
          typed === undefined &&
          !(target instanceof Element && target.closest('a, button, input'))
        )
          onShow();
      }}
    >
      <Card.Action
        aria-label={whole}
        onClick={onShow}
        disabled={typed !== undefined}
      />
      <StyledLeftContent>
        <FileIcon name={whole} thumbnailUrl={address} />
        {typed !== undefined ? (
          <Card.Control
            render={
              <StyledTextInputContainer
                onClick={(event) => event.stopPropagation()}
              />
            }
          >
            <SettingsTextInput
              instanceId={`file-${file.id}-name`}
              value={typed}
              onChange={setTyped}
              onBlur={rename}
              autoFocus
              onKeyDown={(event) => {
                if (event.nativeEvent.isComposing) return;
                if (event.key === 'Enter') rename();
                if (event.key === 'Escape') {
                  // The box itself would only put the old name back.
                  event.stopPropagation();
                  setTyped(undefined);
                }
              }}
            />
          </Card.Control>
        ) : (
          <StyledLinkContainer>
            <Card.Control
              render={
                <StyledLink
                  onClick={(event) => {
                    event.stopPropagation();
                    // Whoever wants it in a tab of its own gets that.
                    if (isNavigationModifierPressed(event)) return;
                    event.preventDefault();
                    onShow();
                  }}
                  href={address}
                  target="_blank"
                  rel="noopener noreferrer"
                />
              }
            >
              <OverflowingTextWithTooltip text={whole} />
            </Card.Control>
          </StyledLinkContainer>
        )}
      </StyledLeftContent>
      <Card.Control render={<StyledRightContent />}>
        <StyledCalendarIconContainer>
          <IconCalendar size={theme.icon.size.md} />
        </StyledCalendarIconContainer>
        {formatToHumanReadableDate(file.made_at ?? '')}
        <DropdownRoot dropdownId={`${file.id}-file-dropdown`} type="menu">
          <Dropdown.Trigger
            render={
              <LightIconButton emphasis="subtle" aria-label={t`More options`}>
                <IconDotsVertical />
              </LightIconButton>
            }
          />
          <DropdownContent
            align="end"
            width={GenericDropdownContentWidth.Narrow}
          >
            <Dropdown.Section>
              <Dropdown.ActionItem
                startIcon={<IconDownload />}
                onClick={() =>
                  window.location.assign(fileAddress(file.id, true))
                }
              >
                {t`Download`}
              </Dropdown.ActionItem>
              {canChange && (
                <>
                  <Dropdown.ActionItem
                    startIcon={<IconPencil />}
                    onClick={() => setTyped(name)}
                  >
                    {t`Rename`}
                  </Dropdown.ActionItem>
                  <Dropdown.ActionItem
                    color="danger"
                    startIcon={<IconTrash />}
                    onClick={() =>
                      scope
                        .change([{ kind: 'file', id: file.id, trash: true }])
                        .catch(tell)
                    }
                  >
                    {t`Delete`}
                  </Dropdown.ActionItem>
                </>
              )}
            </Dropdown.Section>
          </DropdownContent>
        </DropdownRoot>
      </Card.Control>
    </StyledRow>
  );
};
