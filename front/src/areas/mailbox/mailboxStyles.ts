import { css } from '@linaria/core';
import { themeCssVariables as theme } from 'twenty-ui/theme';

const hairline = theme.border.color.light;
const line = theme.border.color.medium;
const primary = theme.font.color.primary;
const secondary = theme.font.color.secondary;
const small = theme.font.size.sm;
const radius = theme.border.radius.sm;

const cut = `
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
`;

export const mailbox = css`
  color: ${secondary};
  display: grid;
  flex: 1;
  font-size: ${theme.font.size.md};
  grid-template-columns: minmax(280px, 380px) minmax(0, 1fr);
  min-height: 0;
  & p {
    margin: 0;
    padding: 16px;
  }
  & input[type='search'],
  & select,
  & textarea {
    background: ${theme.background.primary};
    border: 1px solid ${line};
    border-radius: ${theme.border.radius.md};
    box-sizing: border-box;
    color: ${primary};
    font: inherit;
    padding: 6px 8px;
  }
  & em,
  & i {
    border: 1px solid ${line};
    border-radius: ${radius};
    flex: none;
    font-size: ${small};
    font-style: normal;
    padding: 0 6px;
    white-space: nowrap;
  }
  & em[data-state='needs_reply'] {
    color: ${primary};
    font-weight: ${theme.font.weight.semiBold};
  }
  & em[data-state='unsure'],
  & [role='alert'] {
    color: ${theme.font.color.danger};
  }
  & time {
    font-size: ${small};
    white-space: nowrap;
  }

  & > section:first-child {
    border-right: 1px solid ${hairline};
    min-height: 0;
    overflow: auto;
    & > div {
      align-items: center;
      background: ${theme.background.primary};
      border-bottom: 1px solid ${hairline};
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      padding: 10px 12px;
      position: sticky;
      top: 0;
    }
    & input {
      flex: 1 1 140px;
      min-width: 0;
    }
    & [role='tab'] {
      background: none;
      border: 0;
      border-radius: ${theme.border.radius.md};
      color: inherit;
      cursor: pointer;
      font: inherit;
      padding: 4px 10px;
    }
    & [role='tab'][aria-selected='true'] {
      background: ${theme.background.tertiary};
      color: ${primary};
      font-weight: ${theme.font.weight.semiBold};
    }
    & [role='tab'] span {
      color: ${secondary};
      font-weight: ${theme.font.weight.regular};
    }
    & ul {
      list-style: none;
      margin: 0;
      padding: 0;
    }
    & li > button {
      background: none;
      border: 0;
      border-bottom: 1px solid ${hairline};
      color: inherit;
      cursor: pointer;
      display: grid;
      font: inherit;
      gap: 2px;
      outline-offset: -2px;
      padding: 10px 14px;
      text-align: left;
      width: 100%;
    }
    & li > button:hover {
      background: ${theme.background.transparent.light};
    }
    & li > button[aria-current] {
      background: ${theme.background.tertiary};
      box-shadow: inset 3px 0 0 ${primary};
    }
    & li > button > span {
      align-items: baseline;
      color: ${primary};
      display: flex;
      gap: 8px;
      min-width: 0;
    }
    & li > button > span:last-child {
      color: inherit;
    }
    & li > button > span:nth-child(2) {
      display: block;
      ${cut}
    }
    & strong,
    & li > button > span > span {
      flex: 1;
      font-weight: ${theme.font.weight.regular};
      ${cut}
    }
    & strong[data-waits='true'] {
      font-weight: ${theme.font.weight.semiBold};
    }
    & li time {
      color: ${secondary};
    }
  }

  & > section + section {
    min-height: 0;
    min-width: 0;
    overflow: auto;
  }
  & article {
    max-width: 760px;
    padding: 16px 24px 32px;
    & > [data-back] {
      display: none;
      margin-bottom: 8px;
    }
    & > header {
      align-items: baseline;
      display: flex;
      gap: 12px;
      justify-content: space-between;
    }
    & h2 {
      color: ${primary};
      font-size: ${theme.font.size.lg};
      margin: 0 0 8px;
      overflow-wrap: anywhere;
    }
    & summary {
      color: ${primary};
      cursor: pointer;
      font-weight: ${theme.font.weight.semiBold};
    }
    & summary span {
      color: ${secondary};
      font-weight: ${theme.font.weight.regular};
    }
    & dl {
      display: grid;
      gap: 2px 12px;
      grid-template-columns: max-content 1fr;
      margin: 8px 0;
    }
    & dt,
    & dd {
      margin: 0;
    }
    & dd {
      color: ${primary};
      overflow-wrap: anywhere;
    }
    & div {
      align-items: center;
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      margin: 8px 0;
    }
    & a {
      color: ${theme.color.blue};
      text-decoration: none;
    }
    & ol {
      list-style: none;
      margin: 12px 0 0;
      padding: 0;
    }
    & li {
      border-top: 1px solid ${hairline};
      padding: 12px 0;
      /* So that what is done with it is seen too. */
      scroll-margin-bottom: 100px;
    }
    & li[data-ours='true'] {
      box-shadow: inset 2px 0 0 ${line};
      padding-left: 16px;
    }
    & li > header {
      display: flex;
      flex-wrap: wrap;
      gap: 0 12px;
      justify-content: space-between;
    }
    & li > header > span {
      align-items: center;
      display: flex;
      font-size: ${small};
      gap: 10px;
    }
    & li strong {
      color: ${primary};
      overflow-wrap: anywhere;
    }
    & li small {
      display: block;
    }
    & li > a {
      align-items: center;
      display: flex;
      gap: 6px;
      margin-top: 6px;
    }
    & li > button {
      background: ${theme.background.tertiary};
      border: 0;
      border-radius: ${radius};
      color: inherit;
      cursor: pointer;
      line-height: 1;
      padding: 0 8px 4px;
    }
    & li p,
    & blockquote {
      color: ${primary};
      line-height: 1.55;
      margin: 8px 0;
      overflow-wrap: anywhere;
      padding: 0;
      white-space: pre-wrap;
    }
    & blockquote {
      border-left: 1px solid ${line};
      color: ${secondary};
      padding-left: 12px;
    }
    & > section {
      border-top: 1px solid ${hairline};
      display: grid;
      gap: 8px;
      grid-template-columns: minmax(0, 1fr);
      justify-items: start;
      padding-top: 12px;
    }
    & > section p {
      padding: 0;
    }
    & select {
      max-width: 100%;
    }
    & label:has([type='file']) {
      align-items: center;
      color: ${theme.color.blue};
      cursor: pointer;
      display: flex;
      gap: 6px;
    }
    & label:focus-within {
      outline: 1px solid ${theme.color.blue};
      outline-offset: 2px;
    }
    & [type='file'] {
      height: 1px;
      opacity: 0;
      position: absolute;
      width: 1px;
    }
    & span > button {
      background: none;
      border: 0;
      color: inherit;
      cursor: pointer;
      padding: 2px;
      vertical-align: middle;
    }
    & textarea {
      resize: vertical;
      width: 100%;
    }
    & fieldset {
      border: 0;
      display: grid;
      gap: 4px;
      margin: 0;
      padding: 0;
    }
    & legend {
      margin-bottom: 4px;
      padding: 0;
    }
    & iframe {
      background: #ffffff;
      border: 1px solid ${line};
      border-radius: ${radius};
      box-sizing: border-box;
      height: 420px;
      padding: 12px;
      width: 100%;
    }
  }

  &[data-alone] {
    display: block;
    overflow: auto;
  }

  @media (max-width: 760px) {
    grid-template-columns: minmax(0, 1fr);
    padding-bottom: calc(56px + env(safe-area-inset-bottom));
    & > section:first-child {
      border-right: 0;
    }
    &[data-open='true'] > section:first-child,
    &[data-open='false'] > section + section {
      display: none;
    }
    & article {
      padding: 12px 14px 20px;
      & > [data-back] {
        display: inline-flex;
      }
    }
  }
`;
