import { fieldsWidgetGroupExpandedByKeyState } from '@/page-layout/widgets/fields/states/fieldsWidgetGroupExpandedByKeyState';
import { useAtomState } from '@/ui/utilities/state/jotai/hooks/useAtomState';
import { styled } from '@linaria/react';
import { useState } from 'react';
import { isDefined } from 'twenty-shared/utils';
import { Section } from 'twenty-ui/components/layout';
import { IconChevronDown } from 'twenty-ui/icon';
import { Collapsible } from 'twenty-ui/primitives/layout';
import { useTheme, themeCssVariables } from 'twenty-ui/theme';

const StyledHeader = styled.header`
  align-items: center;
  cursor: pointer;
  display: flex;
  height: 24px;
  justify-content: space-between;
`;

const StyledTitleLabel = styled.div`
  color: ${themeCssVariables.font.color.tertiary};
  font-weight: ${themeCssVariables.font.weight.medium};
`;

const StyledChevronWrapper = styled.div<{ isExpanded: boolean }>`
  color: ${themeCssVariables.font.color.tertiary};
  display: flex;
  transform: ${({ isExpanded }) =>
    isExpanded ? 'rotate(180deg)' : 'rotate(0deg)'};
  transition: transform
    calc(${themeCssVariables.animation.duration.normal} * 1s) ease;
`;

type FieldsWidgetGroupContainerProps = {
  children: React.ReactNode;
  title: string;
  defaultExpanded?: boolean;
  persistenceKey?: string;
};

export const FieldsWidgetGroupContainer = ({
  children,
  title,
  defaultExpanded = true,
  persistenceKey,
}: FieldsWidgetGroupContainerProps) => {
  const theme = useTheme();
  const [fieldsWidgetGroupExpandedByKey, setFieldsWidgetGroupExpandedByKey] =
    useAtomState(fieldsWidgetGroupExpandedByKeyState);
  const [localIsExpanded, setLocalIsExpanded] = useState(defaultExpanded);

  const expandedMap = fieldsWidgetGroupExpandedByKey ?? {};

  const isExpanded = isDefined(persistenceKey)
    ? (expandedMap[persistenceKey] ?? defaultExpanded)
    : localIsExpanded;

  const handleToggleGroup = () => {
    if (isDefined(persistenceKey)) {
      setFieldsWidgetGroupExpandedByKey((previous) => {
        const previousMap = previous ?? {};

        return {
          ...previousMap,
          [persistenceKey]: !(previousMap[persistenceKey] ?? defaultExpanded),
        };
      });

      return;
    }

    setLocalIsExpanded((previousIsExpanded) => !previousIsExpanded);
  };

  return (
    <Section.Root>
      <StyledHeader onClick={handleToggleGroup}>
        <StyledTitleLabel>{title}</StyledTitleLabel>
        <StyledChevronWrapper isExpanded={isExpanded}>
          <IconChevronDown
            size={theme.icon.size.md}
            stroke={theme.icon.stroke.sm}
          />
        </StyledChevronWrapper>
      </StyledHeader>
      <Collapsible.Root open={isExpanded}>
        <Collapsible.Panel>{children}</Collapsible.Panel>
      </Collapsible.Root>
    </Section.Root>
  );
};
