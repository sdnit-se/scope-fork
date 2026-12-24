import { css } from '@linaria/core';
import { type ThemeColor, themeCssVariables } from 'twenty-ui/theme';

const tagClassName = css`
  align-items: center;
  border-radius: ${themeCssVariables.border.radius.smRound};
  box-sizing: content-box;
  corner-shape: round;
  display: inline-flex;
  font-size: ${themeCssVariables.font.size.md};
  font-weight: ${themeCssVariables.font.weight.regular};
  gap: ${themeCssVariables.spacing[1]};
  height: ${themeCssVariables.spacing[5]};
  min-width: 0;
  overflow: hidden;
  padding: 0 ${themeCssVariables.spacing[2]};
`;

const contentClassName = css`
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
`;

export const ScopeListTag = ({
  color,
  label,
}: {
  color: ThemeColor;
  label: string;
}) => (
  <span
    className={tagClassName}
    style={{
      background:
        themeCssVariables.tag.background[color] ??
        themeCssVariables.tag.background.gray,
      color:
        themeCssVariables.tag.text[color] ??
        themeCssVariables.font.color.secondary,
    }}
  >
    <span className={contentClassName}>{label}</span>
  </span>
);
