import { css } from '@linaria/core';
import { themeCssVariables as theme } from 'twenty-ui/theme';

export const badge = css`
  background: ${theme.tag.background.blue};
  border-radius: 12px;
  color: ${theme.tag.text.blue};
  font-size: ${theme.font.size.sm};
  font-variant-numeric: tabular-nums;
  font-weight: ${theme.font.weight.medium};
  line-height: 18px;
  min-width: 10px;
  padding: 0 5px;
  text-align: center;
`;

export const inbox = css`
  color: ${theme.font.color.secondary};
  display: flex;
  flex: 1;
  flex-direction: column;
  font-size: ${theme.font.size.md};
  min-height: 0;
  padding: 0 clamp(12px, 3%, 28px);
  & nav {
    align-items: center;
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    justify-content: space-between;
    padding: 14px 0;
  }
  & nav:first-child {
    border-bottom: 1px solid ${theme.border.color.light};
  }
  & nav + nav {
    padding: 10px 0;
  }
  & nav button {
    align-items: center;
    display: inline-flex;
    gap: 6px;
  }
  @media (max-width: 760px) {
    padding-bottom: calc(68px + env(safe-area-inset-bottom));
  }
`;

export const list = css`
  min-height: 0;
  overflow: auto;
  & button {
    background: transparent;
    border: 0;
    border-bottom: 1px solid ${theme.border.color.light};
    border-left: 3px solid transparent;
    color: inherit;
    cursor: pointer;
    display: grid;
    font: inherit;
    gap: 6px;
    grid-template-columns: minmax(0, 1fr);
    outline-offset: -2px;
    padding: 16px;
    text-align: left;
    width: 100%;
  }
  & button:hover {
    background: ${theme.background.transparent.light};
  }
  & button[aria-pressed='true'] {
    background: ${theme.background.secondary};
    border-left-color: ${theme.color.blue};
  }
  & span,
  & strong {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  & span:first-child {
    align-items: center;
    display: flex;
    font-size: ${theme.font.size.sm};
    gap: 6px;
  }
  & strong {
    color: ${theme.font.color.primary};
    font-weight: ${theme.font.weight.medium};
  }
  & button[data-unread='true'] strong {
    font-weight: 600;
  }
  & i {
    background: ${theme.color.blue};
    border-radius: 50%;
    height: 7px;
    width: 7px;
  }
  & time {
    margin-left: auto;
  }
  & [data-urgent='true'] time {
    color: ${theme.tag.text.amber};
  }
`;

export const controls = css`
  align-items: center;
  border-bottom: 1px solid ${theme.border.color.light};
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  padding: 16px 0;
  & select {
    background: ${theme.background.primary};
    border: 1px solid ${theme.border.color.medium};
    border-radius: ${theme.border.radius.md};
    color: ${theme.font.color.primary};
    font: inherit;
    max-width: 100%;
    padding: 6px;
  }
`;
