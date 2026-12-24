import { css } from '@linaria/core';
import { themeCssVariables as theme } from 'twenty-ui/theme';

const line = theme.border.color.light;
const muted = theme.font.color.secondary;
const primary = theme.font.color.primary;
const wash = theme.background.secondary;
const small = theme.font.size.sm;
const radius = theme.border.radius.md;
const hover = theme.background.transparent.light;

export const page = css`
  color: ${muted};
  display: flex;
  flex: 1;
  flex-direction: column;
  font-size: ${theme.font.size.md};
  min-height: 0;
  padding: 0 clamp(12px, 3%, 28px);
  & > div,
  & [role='tabpanel'] {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-height: 0;
  }
  & [role='tabpanel'][hidden] {
    display: none;
  }
  & [role='tablist'] {
    flex: none;
  }
  & footer {
    border-top: 1px solid ${line};
    font-size: ${small};
    line-height: 1.5;
    padding: 12px 0;
  }
  & select {
    max-width: 100%;
  }
  @media (max-width: 760px) {
    & footer {
      padding-bottom: calc(68px + env(safe-area-inset-bottom));
    }
  }
`;

export const toolbar = css`
  align-items: center;
  display: grid;
  gap: 10px 24px;
  grid-template-columns: minmax(0, 1fr) minmax(140px, 240px);
  padding: 16px 0;
  & label,
  & select {
    align-items: center;
    background: ${theme.background.primary};
    border: 1px solid ${theme.border.color.medium};
    border-radius: ${radius};
    color: ${muted};
    display: flex;
    font: inherit;
    gap: 6px;
    min-height: 32px;
    padding: 0 10px;
  }
  & label:focus-within {
    outline: 2px solid ${theme.color.blue};
  }
  & input {
    background: transparent;
    border: 0;
    color: ${primary};
    font: inherit;
    min-width: 0;
    outline: 0;
    width: 100%;
  }
  @media (max-width: 950px) {
    grid-template-columns: minmax(0, 1fr);
    gap: 8px;
    & label {
      grid-row: 1;
    }
  }
`;

export const pills = css`
  display: flex;
  gap: 4px;
  overflow-x: auto;
  scrollbar-width: thin;
  & button {
    background: none;
    border: 0;
    border-radius: 20px;
    cursor: pointer;
    font: inherit;
    color: ${muted};
    padding: 7px 11px;
    white-space: nowrap;
    outline-offset: -2px;
  }
  & button:hover {
    background: ${hover};
  }
  & button[aria-pressed='true'] {
    background: ${theme.tag.background.blue};
    color: ${theme.tag.text.blue};
    font-weight: ${theme.font.weight.medium};
  }
  & b {
    font-variant-numeric: tabular-nums;
    margin-left: 6px;
  }
`;

export const split = css`
  border-top: 1px solid ${line};
  display: grid;
  flex: 1;
  grid-template-columns: minmax(280px, 34%) minmax(0, 1fr);
  min-height: 0;
  &[data-mobile='true'] {
    grid-template-columns: minmax(0, 1fr);
  }
`;
export const queue = css`
  display: flex;
  flex-direction: column;
  min-height: 0;
  overflow: auto;
  & > button {
    flex: none;
  }
  & > button[data-submission] {
    background: none;
    border: 0;
    border-bottom: 1px solid ${line};
    border-left: 3px solid transparent;
    color: ${muted};
    cursor: pointer;
    display: grid;
    font: inherit;
    gap: 6px;
    grid-template-columns: minmax(0, 1fr);
    outline-offset: -2px;
    padding: 15px 14px;
    text-align: left;
  }
  & > button[data-submission]:hover {
    background: ${hover};
  }
  & > button[aria-pressed='true'] {
    background: ${wash};
    border-left-color: ${theme.color.blue};
  }
  & > button > span {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  & > button > span:empty {
    display: none;
  }
  & > button > span:first-child,
  & > button > span:last-child {
    align-items: center;
    display: flex;
    font-size: ${small};
    gap: 8px;
    justify-content: space-between;
  }
  & > button > span:last-child {
    margin-top: 4px;
  }
  & strong {
    color: ${primary};
    font-size: ${theme.font.size.md};
    overflow: hidden;
    text-overflow: ellipsis;
  }
  & time {
    flex: none;
  }
`;
export const reading = css`
  border-left: 1px solid ${line};
  outline-offset: -2px;
  overflow: auto;
  padding: 0 clamp(16px, 4%, 44px);
`;
export const empty = css`
  display: grid;
  gap: 12px;
  padding: 24px;
`;
export const detail = css`
  color: ${muted};
  font-size: ${theme.font.size.md};
  line-height: 1.55;
  min-height: 0;
  overflow: auto;
  overflow-wrap: anywhere;
  padding: 22px 0;
  & header {
    display: grid;
    gap: 6px;
  }
  & header > div {
    align-items: center;
    display: flex;
    flex-wrap: wrap;
    gap: 8px 14px;
  }
  & h2 {
    color: ${primary};
    font-size: ${theme.font.size.xl};
    line-height: 1.3;
    margin: 10px 0 0;
  }
  & time {
    font-size: ${small};
  }
  & p {
    color: ${primary};
    line-height: 1.7;
    margin: 22px 0;
    white-space: pre-wrap;
  }
  & a {
    color: ${theme.tag.text.blue};
    text-decoration: none;
  }
  & a:hover {
    text-decoration: underline;
  }
  & dl {
    display: grid;
    gap: 10px 18px;
    grid-template-columns: minmax(80px, 28%) minmax(0, 1fr);
    margin: 20px 0 28px;
  }
  & dl > div {
    display: contents;
  }
  & dd {
    color: ${primary};
    margin: 0;
    white-space: pre-wrap;
  }
`;
export const context = css`
  background: ${wash};
  border-radius: ${radius};
  display: flex;
  flex-wrap: wrap;
  gap: 8px 18px;
  margin: 18px 0;
  padding: 12px 14px;
  & strong {
    color: ${primary};
  }
`;
export const warning = css`
  align-items: center;
  background: ${theme.tag.background.amber};
  border-radius: ${radius};
  color: ${theme.tag.text.amber};
  display: flex;
  gap: 12px;
  justify-content: space-between;
  margin: 12px 0;
  padding: 12px 14px;
`;
export const selector = css`
  & select {
    background: ${theme.background.primary};
    border: 1px solid ${theme.border.color.medium};
    border-radius: ${radius};
    color: ${primary};
    font: inherit;
    max-width: 100%;
    min-width: 0;
    padding: 6px 8px;
  }
`;
export const actions = css`
  align-items: center;
  border-top: 1px solid ${line};
  display: flex;
  flex-wrap: wrap;
  gap: 10px 14px;
  padding-top: 18px;
  & label {
    align-items: center;
    display: flex;
    gap: 6px;
    max-width: 100%;
  }
`;
export const activeForms = css`
  overflow: auto;
  & header,
  & section {
    align-items: center;
    border-bottom: 1px solid ${line};
    display: grid;
    gap: 12px;
    grid-template-columns: minmax(0, 1fr) minmax(95px, 20%) minmax(130px, 32%);
    padding: 16px 4px;
  }
  & header {
    font-size: ${small};
  }
  & strong {
    color: ${primary};
    overflow-wrap: anywhere;
  }
  & small {
    display: block;
    font-size: ${small};
    margin-top: 5px;
  }
  & [role='alert'] {
    color: ${theme.tag.text.red};
    grid-column: 1/-1;
  }
  @media (max-width: 650px) {
    & header,
    & section {
      grid-template-columns: minmax(0, 1fr) auto;
    }
    & section > span:last-of-type {
      grid-column: 1/-1;
    }
    & header span:last-child {
      display: none;
    }
  }
`;
