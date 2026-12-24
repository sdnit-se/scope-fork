import { css } from '@linaria/core';
import { themeCssVariables as theme } from 'twenty-ui/theme';

export const page = css`
  color: ${theme.font.color.secondary};
  flex: 1;
  font-size: ${theme.font.size.md};
  line-height: 1.5;
  min-height: 0;
  overflow: auto;
  padding: 16px clamp(16px, 3%, 32px) 48px;
  & h2 {
    align-items: center;
    color: ${theme.font.color.primary};
    display: flex;
    flex-wrap: wrap;
    font-size: ${theme.font.size.lg};
    font-weight: ${theme.font.weight.semiBold};
    gap: 12px;
    justify-content: space-between;
    margin: 32px 0 4px;
  }
  & h3 {
    color: ${theme.font.color.primary};
    font-size: ${theme.font.size.md};
    font-weight: ${theme.font.weight.medium};
    margin: 16px 0 4px;
  }
  & p {
    margin: 0 0 8px;
    max-width: 720px;
  }
  & [role='alert'] {
    color: ${theme.font.color.danger};
  }
  @media (max-width: 760px) {
    padding-bottom: calc(68px + env(safe-area-inset-bottom));
  }
`;

export const list = css`
  list-style: none;
  margin: 0;
  max-width: 860px;
  padding: 0;
  & > li {
    align-items: center;
    border-bottom: 1px solid ${theme.border.color.light};
    display: flex;
    flex-wrap: wrap;
    gap: 4px 16px;
    min-height: 40px;
    padding: 4px 0;
  }
  & > li > :first-child {
    display: flex;
    flex: 1 1 220px;
    flex-wrap: wrap;
    gap: 4px;
    min-width: 0;
  }
  & a {
    color: ${theme.font.color.primary};
    font-weight: ${theme.font.weight.medium};
  }
  & small,
  & time {
    color: ${theme.font.color.tertiary};
    font-size: ${theme.font.size.sm};
  }
`;

export const record = css`
  border-bottom: 1px solid ${theme.border.color.light};
  max-width: 860px;
  & > summary {
    align-items: center;
    cursor: pointer;
    display: flex;
    flex-wrap: wrap;
    gap: 8px 16px;
    min-height: 40px;
  }
  & > summary::before {
    color: ${theme.font.color.tertiary};
    content: '›';
    width: 8px;
  }
  &[open] > summary::before {
    transform: rotate(90deg);
  }
  & > summary > :first-child {
    flex: 1 1 200px;
    min-width: 0;
  }
  & fieldset {
    border: 0;
    display: flex;
    gap: 12px;
    margin: 0;
    padding: 0;
  }
  & label {
    align-items: center;
    cursor: pointer;
    display: flex;
    gap: 4px;
  }
  & dl {
    display: grid;
    gap: 4px 16px;
    grid-template-columns: minmax(96px, 200px) minmax(0, 1fr);
    margin: 0 0 12px;
  }
  & dt {
    color: ${theme.font.color.tertiary};
  }
  & dd {
    margin: 0;
    overflow-wrap: anywhere;
    white-space: pre-wrap;
  }
`;

export const last = css`
  border: 1px solid ${theme.border.color.danger};
  border-radius: ${theme.border.radius.md};
  margin-top: 40px;
  max-width: 828px;
  padding: 16px;
  & > div {
    display: flex;
    gap: 8px;
  }
`;
