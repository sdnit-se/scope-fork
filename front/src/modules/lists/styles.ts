import { css } from '@linaria/core';
import { themeCssVariables } from 'twenty-ui/theme';

export const ROW = 33;
export const GUTTER = 12;
export const CHECK = 28;
export const TRAIL = 32;

export const rowClass = css`
  contain: strict;
  cursor: pointer;
  display: flex;
  height: ${ROW}px;
  left: 0;
  position: absolute;
  width: 100%;

  /* Over the colour of the cell and not in its place, or what is scrolled away under the first column would be seen through it. */
  &:hover > * {
    background-image: linear-gradient(
      ${themeCssVariables.background.transparent.lighter} 0 0
    );
  }

  &[data-spot] > * {
    background-image: linear-gradient(
      ${themeCssVariables.accent.quaternary} 0 0
    );
    border-color: ${themeCssVariables.border.color.medium};
  }

  &[data-picked] > * {
    background-image: linear-gradient(
      ${themeCssVariables.accent.quaternary} 0 0
    );
  }
`;

/** A row of a list without columns. */
export const plainClass = css`
  align-items: center;
  border-radius: ${themeCssVariables.border.radius.sm};
  box-sizing: border-box;
  gap: ${themeCssVariables.spacing[3]};
  padding: 0 ${themeCssVariables.spacing[2]};

  & > div {
    align-items: center;
    display: flex;
    gap: ${themeCssVariables.spacing[3]};
    margin-left: auto;
    min-width: 0;
    overflow: hidden;
  }

  & > div > span {
    display: flex;
    flex-shrink: 0;
    max-width: 200px;
    overflow: hidden;
  }
`;

export const cellClass = css`
  align-items: center;
  background: ${themeCssVariables.background.primary};
  border-bottom: 1px solid ${themeCssVariables.border.color.light};
  border-right: 1px solid ${themeCssVariables.border.color.light};
  box-sizing: border-box;
  color: ${themeCssVariables.font.color.primary};
  display: flex;
  flex-shrink: 0;
  height: ${ROW}px;
  min-width: 0;
  overflow: hidden;
  padding: 0 ${themeCssVariables.spacing[2]};
  position: relative;
  white-space: nowrap;

  &[data-spot]::after {
    border-radius: ${themeCssVariables.border.radius.sm};
    content: '';
    inset: 0;
    outline: 1px solid ${themeCssVariables.color.blue8};
    outline-offset: -1px;
    pointer-events: none;
    position: absolute;
  }
`;

/** The first column stays where it is when one scrolls sideways. */
export const stuckClass = css`
  left: 0;
  position: sticky;
  z-index: 1;

  &:not(:first-child) {
    left: ${CHECK}px;
  }
`;

export const headClass = css`
  align-items: center;
  background: ${themeCssVariables.background.primary};
  border-bottom: 1px solid ${themeCssVariables.border.color.light};
  border-right: 1px solid ${themeCssVariables.border.color.light};
  box-sizing: border-box;
  color: ${themeCssVariables.font.color.tertiary};
  cursor: pointer;
  display: flex;
  flex-shrink: 0;
  font-weight: ${themeCssVariables.font.weight.medium};
  gap: ${themeCssVariables.spacing[1]};
  height: ${ROW - 1}px;
  padding: 0 ${themeCssVariables.spacing[2]};
  position: relative;
  user-select: none;

  &:hover {
    background: ${themeCssVariables.background.secondary};
  }

  &[data-over='before'] {
    box-shadow: inset 2px 0 0 ${themeCssVariables.color.blue};
  }

  &[data-over='after'] {
    box-shadow: inset -2px 0 0 ${themeCssVariables.color.blue};
  }

  & > button {
    align-items: center;
    display: flex;
    flex-shrink: 0;
  }

  /* The name takes all the room there is, and the funnel covers its end while somebody is there. */
  & > button[data-name] {
    align-self: stretch;
    background: none;
    border: none;
    color: inherit;
    cursor: pointer;
    flex: 1;
    font: inherit;
    gap: ${themeCssVariables.spacing[1]};
    min-width: 0;
    padding: 0;
  }

  & > button > span {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  & > button[data-test] {
    background: ${themeCssVariables.background.secondary};
    opacity: 0;
    position: absolute;
    right: ${themeCssVariables.spacing[2]};
  }

  & > button[data-test][data-tested] {
    color: ${themeCssVariables.color.blue};
  }

  &:hover > button[data-test],
  & > button[data-test][data-tested],
  & > button[data-test]:focus-visible,
  & > button[data-test][aria-expanded='true'] {
    opacity: 1;
  }
`;

export const footClass = css`
  align-items: center;
  background: ${themeCssVariables.background.primary};
  box-sizing: border-box;
  color: ${themeCssVariables.font.color.tertiary};
  cursor: pointer;
  display: flex;
  flex-shrink: 0;
  font-weight: ${themeCssVariables.font.weight.medium};
  gap: ${themeCssVariables.spacing[1]};
  height: ${ROW - 1}px;
  overflow: hidden;
  padding: 0 ${themeCssVariables.spacing[2]};
  white-space: nowrap;

  /* What it is called gives way to the figure where a column is narrow. */
  & > span {
    overflow: hidden;
    text-overflow: ellipsis;
  }

  & > b {
    color: ${themeCssVariables.font.color.primary};
    flex-shrink: 0;
    font-weight: ${themeCssVariables.font.weight.medium};
    max-width: 100%;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  & > i {
    display: none;
    font-style: normal;
  }

  &:hover > i {
    display: inline;
  }
`;

export const checkClass = css`
  align-items: center;
  background: ${themeCssVariables.background.primary};
  border-bottom: 1px solid ${themeCssVariables.border.color.light};
  box-sizing: border-box;
  cursor: pointer;
  display: flex;
  flex: 0 0 ${CHECK}px;
  height: ${ROW}px;
  justify-content: center;
  left: 0;
  position: sticky;
  z-index: 1;
`;
