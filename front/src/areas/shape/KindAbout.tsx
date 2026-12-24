import { styled } from '@linaria/react';
import { useLingui } from '@lingui/react/macro';
import { themeCssVariables } from 'twenty-ui/theme';

import { IconPicker } from '@/ui/input/components/IconPicker';
import { SettingsTextInput } from '@/ui/input/components/SettingsTextInput';
import { TextArea } from '@/ui/input/components/TextArea';

const StyledLabel = styled.span`
  color: ${themeCssVariables.font.color.light};
  font-size: ${themeCssVariables.font.size.xs};
  font-weight: ${themeCssVariables.font.weight.semiBold};
  margin-bottom: ${themeCssVariables.spacing[1]};
`;

const StyledRow = styled.div`
  display: flex;
  gap: ${themeCssVariables.spacing[2]};
  margin-bottom: ${themeCssVariables.spacing[2]};

  > div:not(:first-child) {
    flex: 1;
  }
`;

const StyledIcon = styled.div`
  display: flex;
  flex-direction: column;
`;

export type About = {
  icon: string;
  single: string;
  words: string;
  description: string;
};

/** What a kind of record is called, and its icon. */
export const KindAbout = ({
  value,
  onChange,
}: {
  value: About;
  onChange: (next: About) => void;
}) => {
  const { t } = useLingui();

  return (
    <div>
      <StyledRow>
        <StyledIcon>
          <StyledLabel>{t`Icon`}</StyledLabel>
          <IconPicker
            selectedIconKey={value.icon}
            onChange={({ iconKey }) => onChange({ ...value, icon: iconKey })}
          />
        </StyledIcon>
        <SettingsTextInput
          instanceId="kind-single"
          label={t`Singular`}
          placeholder={t`Listing`}
          value={value.single}
          onChange={(single) => onChange({ ...value, single })}
          autoFocusOnMount={value.single === ''}
          fullWidth
        />
        <SettingsTextInput
          instanceId="kind-words"
          label={t`Plural`}
          placeholder={t`Listings`}
          value={value.words}
          onChange={(words) => onChange({ ...value, words })}
          fullWidth
        />
      </StyledRow>
      <TextArea
        textAreaId="kind-description"
        placeholder={t`Write a description`}
        minRows={4}
        value={value.description}
        onChange={(description) => onChange({ ...value, description })}
      />
    </div>
  );
};
