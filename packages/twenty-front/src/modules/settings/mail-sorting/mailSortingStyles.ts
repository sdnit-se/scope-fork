import { css } from '@linaria/core';
import { themeCssVariables as theme } from 'twenty-ui/theme';

const primary = theme.font.color.primary;
const secondary = theme.font.color.secondary;
const tertiary = theme.font.color.tertiary;
const hairline = theme.border.color.light;
const line = theme.border.color.medium;
const wash = theme.background.transparent.lighter;
const hover = theme.background.transparent.light;
const amberText = theme.tag.text.amber;
const amberWash = theme.tag.background.amber;
const small = theme.font.size.sm;
const medium = theme.font.weight.medium;
const ring = `2px solid ${theme.color.blue}`;
// Clears Twenty's floating Home and Search pill on phones.
const PHONE_FLOOR = '96px';

export const page = css`
  color: ${secondary};
  display: flex;
  flex: 1;
  flex-direction: column;
  font-size: ${theme.font.size.md};
  min-height: 0;
  padding: 0 clamp(16px, 4%, 32px);
  & :focus:not(:focus-visible) {
    outline: none;
  }
`;

export const loading = css`
  display: grid;
  gap: 14px;
  padding: 18px 0;
  & > div {
    align-items: center;
    display: flex;
    gap: 12px;
  }
  & > div:first-child > span {
    display: grid;
    gap: 6px;
  }
  & > div:nth-child(2) {
    border-bottom: 1px solid ${hairline};
    gap: 20px;
    padding: 10px 0 14px;
  }
`;

export const statusBar = css`
  align-items: center;
  display: flex;
  gap: 8px;
  min-height: 60px;
  padding: 10px 0;
  & > i {
    background: ${tertiary};
    border-radius: 50%;
    corner-shape: round;
    flex-shrink: 0;
    height: 8px;
    margin: 0 6px 0 2px;
    width: 8px;
  }
  &[data-state='active'] > i {
    background: ${theme.color.green};
    box-shadow: 0 0 0 3px
      color-mix(in srgb, ${theme.color.green} 22%, transparent);
  }
  &:is([data-state='retrying'], [data-state='interrupted']) > i {
    background: ${theme.color.amber};
    box-shadow: 0 0 0 3px
      color-mix(in srgb, ${theme.color.amber} 24%, transparent);
  }
  & > div {
    display: grid;
    flex: 1;
    gap: 1px;
    line-height: 1.4;
    min-width: 0;
  }
  & strong {
    color: ${primary};
    font-weight: ${medium};
  }
  & small {
    color: ${tertiary};
    font-size: ${small};
    text-wrap: pretty;
  }
  @media (max-width: 480px) {
    & [data-wide] {
      display: none;
    }
  }
  @media (max-width: 360px) {
    & [data-narrow] {
      display: none;
    }
  }
  @media (prefers-reduced-motion: no-preference) {
    &[data-state='active'] > i {
      animation: mail-sorting-breathe 2.8s ease-in-out infinite;
    }
    @keyframes mail-sorting-breathe {
      50% {
        box-shadow: 0 0 0 5px
          color-mix(in srgb, ${theme.color.green} 8%, transparent);
      }
    }
  }
`;

export const tabs = css`
  display: flex;
  flex: 1;
  flex-direction: column;
  min-height: 0;
  & > div {
    flex: 1;
    min-height: 0;
  }
  & [role='tablist'] {
    flex: none;
    overflow-x: auto;
    scrollbar-width: none;
  }
  & [role='tablist'] > [role='tab'] {
    flex-shrink: 0;
  }
  & [role='tab'] b {
    color: ${tertiary};
    font-size: ${small};
    font-variant-numeric: tabular-nums;
    font-weight: ${medium};
    margin-left: 2px;
  }
  & [role='tab'] b[data-hot] {
    background: ${amberWash};
    border-radius: 9px;
    color: ${amberText};
    line-height: 18px;
    min-width: 18px;
    padding: 0 5px;
    text-align: center;
  }
  & [role='tabpanel'] {
    display: flex;
    flex-direction: column;
    outline-offset: -2px;
  }
`;

export const notice = css`
  align-items: center;
  background: ${theme.background.secondary};
  border: 1px solid ${hairline};
  border-radius: ${theme.border.radius.md};
  color: ${secondary};
  display: flex;
  flex: none;
  gap: 10px;
  line-height: 1.45;
  margin: 12px 0 0;
  padding: 6px 6px 6px 12px;
  & > svg {
    color: ${tertiary};
    flex: none;
  }
  & > span {
    flex: 1;
    min-width: 0;
    padding: 3px 0;
    text-wrap: pretty;
  }
  &[data-tone='warning'] {
    background: color-mix(
      in srgb,
      ${theme.color.amber} 9%,
      ${theme.background.primary}
    );
    border-color: color-mix(in srgb, ${theme.color.amber} 34%, transparent);
    color: ${primary};
  }
  &[data-tone='warning'] > svg {
    color: ${amberText};
  }
`;

export const dot = css`
  border-radius: 50%;
  corner-shape: round;
  display: block;
  height: 6px;
  width: 6px;
`;

export const chips = css`
  display: flex;
  flex: none;
  gap: 6px;
  margin: 0 -16px;
  mask-image: linear-gradient(
    to right,
    transparent,
    ${theme.background.primary} 16px,
    ${theme.background.primary} calc(100% - 24px),
    transparent
  );
  overflow-x: auto;
  padding: 4px 16px 10px;
  scrollbar-width: none;
  &::-webkit-scrollbar {
    display: none;
  }
  & > button {
    align-items: center;
    background: transparent;
    border: 1px solid ${line};
    border-radius: 14px;
    color: ${secondary};
    cursor: pointer;
    display: inline-flex;
    flex: none;
    font: inherit;
    font-size: ${small};
    font-weight: ${medium};
    gap: 6px;
    height: 28px;
    padding: 0 10px;
    white-space: nowrap;
  }
  & > button:hover {
    background: ${hover};
  }
  & > button:focus-visible {
    outline: ${ring};
    outline-offset: 1px;
  }
  & b {
    color: ${tertiary};
    font-variant-numeric: tabular-nums;
    font-weight: ${medium};
  }
  & > button[data-hot] b {
    color: ${amberText};
  }
  & i {
    border-radius: 50%;
    corner-shape: round;
    height: 8px;
    width: 8px;
  }
  & > button[aria-pressed='true'] {
    background: ${primary};
    border-color: ${primary};
    color: ${theme.background.primary};
  }
  & > button[aria-pressed='true'] b {
    color: color-mix(in srgb, ${theme.background.primary} 70%, transparent);
  }
`;

export const detail = css`
  color: ${secondary};
  display: grid;
  font-size: ${theme.font.size.md};
  gap: 12px;
  line-height: 1.5;
  overflow-wrap: anywhere;
  & > header {
    display: grid;
    gap: 2px;
  }
  & > header strong {
    color: ${primary};
    font-size: ${theme.font.size.lg};
    font-weight: ${theme.font.weight.semiBold};
    line-height: 1.35;
  }
  & > header small {
    color: ${tertiary};
    font-size: ${small};
  }
  & > header b {
    color: ${primary};
    font-weight: ${medium};
  }
  & p {
    margin: 0;
  }
  & .why {
    background: ${wash};
    border: 1px solid ${hairline};
    border-radius: ${theme.border.radius.md};
    display: grid;
    gap: 8px;
    padding: 10px 12px;
  }
  & .why > p {
    align-items: baseline;
    display: flex;
    flex-wrap: wrap;
    gap: 4px 8px;
  }
  & .why > p > span:first-child {
    align-self: center;
  }
  & .why > p:not([data-placement]) > span:last-child::first-letter {
    text-transform: uppercase;
  }
  & .why > [data-placement] {
    align-items: flex-start;
    color: ${tertiary};
    flex-wrap: nowrap;
    gap: 8px;
  }
  & .why > [data-placement] > svg {
    flex: none;
    margin-top: 3px;
  }
  & .why b {
    color: ${primary};
    font-weight: ${medium};
  }
  & .badges,
  & .choices,
  & .actions {
    align-items: center;
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }
  & section {
    display: grid;
    gap: 8px;
  }
  & h5 {
    color: ${tertiary};
    font-size: ${small};
    font-weight: ${medium};
    margin: 0;
  }
  & h5 small {
    font-weight: ${theme.font.weight.regular};
    margin-left: 8px;
  }
  & .choices > button {
    background: none;
    border: 0;
    border-radius: 6px;
    cursor: pointer;
    padding: 0;
  }
  & .choices > button > span {
    font-size: ${theme.font.size.md};
    height: 28px;
    padding: 0 10px;
  }
  & .choices > button[aria-pressed='true'] > span {
    box-shadow: inset 0 0 0 1px currentColor;
  }
  & .choices > button:disabled {
    cursor: default;
    opacity: 0.55;
  }
  & .choices > button:focus-visible {
    outline: ${ring};
    outline-offset: 1px;
  }
  & .offer {
    align-items: center;
    color: ${primary};
    display: flex;
    flex-wrap: wrap;
    gap: 6px 8px;
  }
  & .offer > span {
    flex: 1 1 100%;
  }
`;

export const toast = css`
  align-items: center;
  animation: mail-sorting-toast 6s ease-out forwards;
  background: ${theme.background.primary};
  border: 1px solid ${line};
  border-radius: ${theme.border.radius.md};
  bottom: 24px;
  box-shadow: ${theme.boxShadow.strong};
  box-sizing: border-box;
  color: ${primary};
  display: flex;
  flex-wrap: wrap;
  font-size: ${theme.font.size.md};
  gap: 6px 8px;
  left: 50%;
  line-height: 1.4;
  max-width: min(560px, calc(100vw - 32px));
  padding: 8px 8px 8px 14px;
  position: fixed;
  transform: translateX(-50%);
  width: max-content;
  z-index: 50;
  & > span {
    flex: 1 1 auto;
    min-width: 0;
  }
  &:is(:hover, :focus-within) {
    animation-play-state: paused;
  }
  @media (max-width: 660px) {
    bottom: 84px;
    width: calc(100vw - 32px);
  }
  @keyframes mail-sorting-toast {
    0% {
      opacity: 0;
      translate: 0 6px;
    }
    4%,
    92% {
      opacity: 1;
      translate: 0;
    }
    100% {
      opacity: 0;
    }
  }
`;

export const sheet = css`
  inset: auto 0 0;
  position: fixed;
  & :focus:not(:focus-visible) {
    outline: none;
  }
  & > div {
    border-radius: 14px 14px 0 0;
    inline-size: 100%;
    max-block-size: min(86dvh, 720px);
    padding: 0 16px calc(20px + env(safe-area-inset-bottom));
    transition:
      transform 260ms cubic-bezier(0.2, 0.8, 0.2, 1),
      opacity 160ms;
  }
  & > div[data-starting-style],
  & > div[data-ending-style] {
    opacity: 1;
    transform: translateY(100%);
  }
  & > div > button:first-child {
    background: none;
    border: 0;
    border-radius: 6px;
    cursor: pointer;
    flex: none;
    height: 22px;
    margin: 0 auto 6px;
    padding: 0;
    width: 56px;
  }
  & > div > button:first-child:focus-visible {
    outline: ${ring};
  }
  & > div > button:first-child::after {
    background: ${theme.border.color.strong};
    border-radius: 2px;
    content: '';
    display: block;
    height: 4px;
    margin: 9px auto 0;
    width: 36px;
  }
`;

export const activity = css`
  container-type: inline-size;
  display: flex;
  flex: 1;
  flex-direction: column;
  min-height: 0;
  & .toolbar {
    align-items: center;
    display: flex;
    flex: none;
    gap: 4px;
    padding: 12px 0 8px;
  }
  & .toolbar > label {
    align-items: center;
    background: ${wash};
    border: 1px solid ${hairline};
    border-radius: ${theme.border.radius.md};
    color: ${tertiary};
    display: flex;
    flex: 1;
    gap: 8px;
    height: 32px;
    margin-right: 4px;
    min-width: 0;
    padding: 0 8px 0 10px;
  }
  & .toolbar > label:focus-within {
    border-color: color-mix(in srgb, ${theme.color.blue} 60%, transparent);
  }
  & .toolbar > label > :nth-child(2) {
    flex: 1;
    min-width: 0;
  }
  & kbd {
    border: 1px solid ${line};
    border-radius: 4px;
    color: ${tertiary};
    font: inherit;
    font-size: ${theme.font.size.xs};
    line-height: 16px;
    padding: 0 5px;
  }
  & .list {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-height: 0;
    overflow: auto;
    padding-bottom: 32px;
  }
  & h4 {
    color: ${tertiary};
    font-size: ${small};
    font-weight: ${medium};
    margin: 14px 10px 4px;
  }
  & [data-entry] {
    align-items: center;
    background: transparent;
    border: 0;
    border-radius: 6px;
    color: ${primary};
    cursor: pointer;
    display: grid;
    flex: none;
    font: inherit;
    gap: 12px;
    grid-template-columns:
      minmax(0, 0.9fr) minmax(0, 1.5fr) minmax(0, 1.3fr)
      96px 44px;
    min-height: 40px;
    padding: 0 10px;
    text-align: left;
    width: 100%;
  }
  & [data-entry]:is(:hover, [aria-expanded='true']) {
    background: ${wash};
  }
  & [data-entry]:focus-visible {
    outline: ${ring};
    outline-offset: -2px;
  }
  & [data-entry] > * {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  & [data-entry] > b {
    font-weight: ${medium};
  }
  & [data-entry] > span:nth-child(2) {
    color: ${secondary};
  }
  & .tags {
    align-items: center;
    display: flex;
    gap: 4px;
  }
  & .tags > small {
    color: ${tertiary};
    flex: none;
    font-size: ${theme.font.size.xs};
    font-weight: ${medium};
  }
  & .place {
    align-items: center;
    color: ${tertiary};
    display: flex;
    font-size: ${small};
    gap: 5px;
  }
  & .place > svg {
    flex: none;
  }
  & .place[data-place='review'] {
    color: ${amberText};
  }
  & time {
    color: ${tertiary};
    font-size: ${small};
    font-variant-numeric: tabular-nums;
    text-align: right;
  }
  & .inline {
    background: ${theme.background.secondary};
    border: 1px solid ${hairline};
    border-radius: ${theme.border.radius.md};
    margin: 4px 0 10px;
    padding: 14px 16px 16px;
  }
  & .none {
    color: ${tertiary};
    margin: 32px auto 12px;
    text-align: center;
  }
  & .more {
    display: flex;
    flex: none;
    justify-content: center;
    padding-top: 12px;
  }
  @container (max-width: 480px) {
    & .toolbar [data-wide] {
      display: none;
    }
  }
  @container (max-width: 660px) {
    & kbd {
      display: none;
    }
    & [data-entry] {
      gap: 2px 8px;
      grid-template-areas: 'from time' 'subject subject' 'tags place';
      grid-template-columns: minmax(0, 1fr) auto;
      min-height: 0;
      padding: 10px 12px;
    }
    & [data-entry] > b {
      font-weight: ${theme.font.weight.semiBold};
      grid-area: from;
    }
    & [data-entry] > span:nth-child(2) {
      grid-area: subject;
    }
    & .tags {
      grid-area: tags;
      margin-top: 5px;
    }
    & .tags:empty {
      display: none;
    }
    & .place {
      border: 1px solid ${line};
      border-radius: 4px;
      font-size: ${theme.font.size.xs};
      grid-area: place;
      height: 20px;
      justify-self: end;
      margin-top: 5px;
      padding: 0 6px;
    }
    & .place[data-place='inbox'] {
      display: none;
    }
    & time {
      grid-area: time;
    }
    & .list {
      margin: 0 -12px;
      padding-bottom: ${PHONE_FLOOR};
    }
    & h4 {
      margin-inline: 12px;
    }
  }
`;

export const emptyCard = css`
  align-self: center;
  border: 1px solid ${hairline};
  border-radius: 12px;
  box-sizing: border-box;
  display: grid;
  gap: 16px;
  margin: 24px 0 ${PHONE_FLOOR};
  max-width: 460px;
  padding: 20px;
  width: 100%;
  &[data-center] {
    justify-items: center;
    text-align: center;
  }
  & h3 {
    color: ${primary};
    font-size: ${theme.font.size.lg};
    font-weight: ${theme.font.weight.semiBold};
    margin: 0;
  }
  & p {
    line-height: 1.5;
    margin: -8px 0 0;
    text-wrap: balance;
  }
  & ul {
    display: grid;
    gap: 14px;
    list-style: none;
    margin: 0;
    padding: 0;
  }
  & li {
    align-items: start;
    display: grid;
    gap: 12px;
    grid-template-columns: auto 1fr;
  }
  & li b {
    color: ${primary};
    display: block;
    font-weight: ${medium};
  }
  & li small {
    color: ${tertiary};
    font-size: ${small};
    line-height: 1.45;
  }
  & .actions {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    padding-top: 4px;
  }
  &[data-center] .actions {
    justify-content: center;
  }
  @container (max-width: 480px) {
    &:not([data-center]) .actions > * {
      flex: 1 1 auto;
    }
    &:not([data-center]) .actions > :first-child {
      flex-basis: 100%;
    }
  }
`;

export const labelsView = css`
  container-type: inline-size;
  flex: 1;
  min-height: 0;
  overflow: auto;
  padding: 0 4px 40px 0;
  & > header {
    align-items: center;
    display: grid;
    gap: 4px 16px;
    grid-template-areas: 'title action' 'about action';
    grid-template-columns: minmax(0, 1fr) auto;
    padding: 18px 0 6px;
  }
  & h3 {
    color: ${primary};
    font-size: ${theme.font.size.lg};
    font-weight: ${theme.font.weight.semiBold};
    grid-area: title;
    margin: 0;
  }
  & header p {
    grid-area: about;
    line-height: 1.5;
    margin: 0;
    text-wrap: pretty;
  }
  & header > button {
    grid-area: action;
  }
  & h4 {
    color: ${tertiary};
    font-size: ${small};
    font-weight: ${medium};
    margin: 20px 0 6px;
  }
  & section {
    display: grid;
  }
  & .row {
    align-items: center;
    border-bottom: 1px solid ${hairline};
    column-gap: 10px;
    display: grid;
    grid-template-areas:
      'dot name place switch chevron'
      '. about place switch chevron'
      '. rules place switch chevron';
    grid-template-columns: 8px minmax(0, 1fr) auto auto 16px;
    padding: 12px 4px 12px 10px;
    position: relative;
  }
  & .row:hover {
    background: ${wash};
  }
  & .row > i {
    border-radius: 50%;
    corner-shape: round;
    grid-area: dot;
    height: 8px;
    width: 8px;
  }
  & .row > button {
    background: none;
    border: 0;
    color: ${primary};
    cursor: pointer;
    font: inherit;
    font-weight: ${medium};
    grid-area: name;
    overflow: hidden;
    padding: 0;
    text-align: left;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  & .row > button::after {
    content: '';
    inset: 0;
    position: absolute;
  }
  & .row > button:focus-visible {
    outline: none;
  }
  & .row:has(> button:focus-visible) {
    outline: ${ring};
    outline-offset: -2px;
  }
  & .row > button small {
    color: ${tertiary};
    font-size: ${small};
    font-weight: ${theme.font.weight.regular};
    margin-left: 4px;
  }
  & .row[data-off] > :is(button, p, i) {
    opacity: 0.55;
  }
  & .row > p {
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    color: ${tertiary};
    display: -webkit-box;
    font-size: ${small};
    grid-area: about;
    line-height: 1.45;
    margin: 2px 0 0;
    overflow: hidden;
  }
  & .row > p:empty {
    display: none;
  }
  & .place {
    align-items: center;
    color: ${tertiary};
    display: flex;
    font-size: ${small};
    gap: 5px;
    grid-area: place;
    white-space: nowrap;
  }
  & .rules {
    display: flex;
    flex-wrap: wrap;
    gap: 4px;
    grid-area: rules;
    margin-top: 6px;
  }
  & .rules > span {
    background: ${hover};
    border-radius: 4px;
    color: ${secondary};
    font-size: ${small};
    line-height: 20px;
    max-width: 100%;
    overflow: hidden;
    padding: 0 6px;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  & .switch {
    display: flex;
    grid-area: switch;
    margin-left: 8px;
    position: relative;
    z-index: 1;
  }
  & .row > svg {
    color: ${tertiary};
    grid-area: chevron;
  }
  & .invite {
    align-items: center;
    background: none;
    border: 1px dashed ${line};
    border-radius: ${theme.border.radius.md};
    color: ${tertiary};
    cursor: pointer;
    display: flex;
    font: inherit;
    gap: 10px;
    line-height: 1.45;
    padding: 14px 16px;
    text-align: left;
  }
  & .invite:hover {
    background: ${wash};
    color: ${secondary};
  }
  & .invite > svg {
    flex: none;
  }
  @container (max-width: 560px) {
    & > header {
      grid-template-areas: 'title action' 'about about';
    }
    & .row {
      grid-template-areas:
        'dot name name switch chevron'
        '. about about about about'
        '. place rules rules rules';
      grid-template-columns: 8px auto minmax(0, 1fr) auto 16px;
      padding-left: 6px;
    }
    & .place {
      margin: 6px 8px 0 0;
    }
  }
  @container (max-width: 660px) {
    & {
      padding-bottom: ${PHONE_FLOOR};
    }
  }
`;

export const panelScrim = css`
  display: none;
  @media (max-width: 660px) {
    background: ${theme.background.overlayPrimary};
    display: block;
    inset: 0;
    position: fixed;
    z-index: 39;
  }
`;

export const panel = css`
  inset: 0 0 0 auto;
  line-height: 1.45;
  position: fixed;
  width: min(400px, 100%);
  z-index: 40;
  & :focus:not(:focus-visible) {
    outline: none;
  }
  & > div {
    border-left: 1px solid ${line};
    border-radius: 0;
    box-shadow: ${theme.boxShadow.strong};
    height: 100%;
    max-height: 100%;
    overflow: hidden;
    width: 100%;
  }
  & header {
    align-items: center;
    border-bottom: 1px solid ${hairline};
    display: flex;
    flex: none;
    gap: 8px;
    justify-content: space-between;
    min-height: 48px;
    padding: 0 8px 0 16px;
  }
  & header h2 {
    font-size: ${theme.font.size.md};
    margin: 0;
  }
  & .body {
    display: flex;
    flex: 1;
    flex-direction: column;
    gap: 22px;
    overflow: auto;
    padding: 16px;
  }
  & section {
    display: grid;
    gap: 6px;
  }
  & h5 {
    color: ${primary};
    font-size: ${small};
    font-weight: ${theme.font.weight.semiBold};
    margin: 0;
  }
  & small {
    color: ${tertiary};
    font-size: ${small};
    line-height: 1.4;
  }
  & section > button {
    justify-self: start;
  }
  & .card {
    background: ${wash};
    border: 1px solid ${hairline};
    border-radius: ${theme.border.radius.md};
    color: ${secondary};
    line-height: 1.5;
    margin: 0;
    padding: 10px 12px;
  }
  & .rule {
    align-items: center;
    display: grid;
    gap: 6px;
    grid-template-columns: 104px minmax(0, 1fr) auto;
  }
  & .rule input {
    min-width: 0;
  }
  & .add {
    align-items: center;
    display: flex;
    flex-wrap: wrap;
    gap: 4px 10px;
  }
  & .toggle {
    align-items: center;
    border: 1px solid ${hairline};
    border-radius: ${theme.border.radius.md};
    color: ${primary};
    cursor: pointer;
    display: flex;
    font-weight: ${medium};
    gap: 12px;
    justify-content: space-between;
    padding: 10px 12px;
  }
  & .hits {
    align-self: flex-start;
    background: ${hover};
    border-radius: 12px;
    color: ${secondary};
    font-size: ${small};
    font-variant-numeric: tabular-nums;
    margin: -6px 0 0;
    padding: 2px 10px;
  }
  & [role='alert'] {
    color: ${theme.font.color.danger};
    font-size: ${small};
  }
  & footer {
    align-items: center;
    border-top: 1px solid ${hairline};
    display: flex;
    flex: none;
    gap: 8px;
    padding: 12px 16px;
  }
  & footer > span {
    flex: 1;
  }
  @media (prefers-reduced-motion: no-preference) {
    animation: mail-sorting-drawer 200ms cubic-bezier(0.2, 0.8, 0.2, 1);
    @keyframes mail-sorting-drawer {
      from {
        opacity: 0;
        transform: translateX(24px);
      }
    }
  }
  @media (max-width: 660px) {
    inset: auto 0 0 0;
    width: 100%;
    & > div {
      border-left: 0;
      border-radius: 14px 14px 0 0;
      border-top: 1px solid ${line};
      height: auto;
      max-height: 88dvh;
    }
    & header {
      border-bottom: 0;
      padding-top: 10px;
      position: relative;
    }
    & header::before {
      background: ${theme.border.color.strong};
      border-radius: 2px;
      content: '';
      height: 4px;
      left: calc(50% - 18px);
      position: absolute;
      top: 6px;
      width: 36px;
    }
    & footer {
      padding-bottom: calc(12px + env(safe-area-inset-bottom));
    }
    @media (prefers-reduced-motion: no-preference) {
      animation-name: mail-sorting-sheet;
      @keyframes mail-sorting-sheet {
        from {
          transform: translateY(100%);
        }
      }
    }
  }
`;

export const intro = css`
  align-items: center;
  border-bottom: 1px solid ${hairline};
  display: flex;
  flex: none;
  flex-wrap: wrap;
  gap: 12px 24px;
  padding: 18px 0;
  & > div {
    flex: 1 1 320px;
    min-width: 0;
  }
  & h2 {
    color: ${primary};
    font-size: ${theme.font.size.lg};
    font-weight: ${theme.font.weight.semiBold};
    margin: 0 0 4px;
  }
  & p {
    line-height: 1.5;
    margin: 0;
    max-width: 640px;
    text-wrap: pretty;
  }
  & small {
    color: ${tertiary};
  }
`;

export const mailSorting = css`
  --quiet: ${tertiary};
  color: ${secondary};
  container-type: inline-size;
  display: flex;
  flex: 1;
  flex-direction: column;
  min-height: 0;
  & .head {
    align-items: center;
    display: flex;
    flex: none;
    gap: 8px;
    min-height: 44px;
    padding-top: 6px;
  }
  & .head > svg {
    color: ${tertiary};
    flex: none;
  }
  & .head > span {
    flex: 1;
    line-height: 1.45;
    min-width: 0;
  }
  & .head b {
    color: ${primary};
    font-weight: ${medium};
  }
  & .head small {
    color: ${tertiary};
    font-size: ${small};
    white-space: nowrap;
  }
  & .body {
    display: grid;
    flex: 1;
    gap: 16px;
    grid-template-columns: 196px minmax(0, 1fr);
    min-height: 0;
    padding-top: 8px;
  }
  &[data-compact='true'] .body {
    grid-template-columns: minmax(0, 1fr);
    padding-top: 0;
  }
  & :is(nav, main, .list) {
    display: flex;
    flex-direction: column;
    min-height: 0;
  }
  & :is(nav, .list) {
    overflow: auto;
  }
  & nav section {
    align-items: center;
    color: ${tertiary};
    display: flex;
    font-size: ${small};
    font-weight: ${medium};
    justify-content: space-between;
    margin: 14px 0 2px 8px;
  }
  & .rail {
    align-items: center;
    display: flex;
    gap: 2px;
  }
  & .rail > :first-child {
    flex: 1;
    min-width: 0;
  }
  & .rail [data-hot] {
    background: ${amberWash};
    border-radius: 9px;
    color: ${amberText};
    font-weight: ${medium};
    padding: 0 6px;
  }
  & .rail:not(:hover):not(:focus-within) > button + button {
    opacity: 0;
  }
  & nav small {
    color: ${tertiary};
    font-size: ${small};
    line-height: 1.45;
    margin-top: auto;
    padding: 16px 8px;
  }
  & main {
    border: 1px solid ${hairline};
    border-bottom: 0;
    border-radius: 8px 8px 0 0;
  }
  &[data-compact='true'] main {
    border: 0;
    border-radius: 0;
  }
  & .search {
    align-items: center;
    border-bottom: 1px solid ${hairline};
    color: ${tertiary};
    display: flex;
    flex: none;
    gap: 8px;
    height: 40px;
    padding: 0 12px;
  }
  & .search > :nth-child(2) {
    flex: 1;
    min-width: 0;
  }
  & .keys {
    color: ${theme.font.color.light};
    font-size: ${theme.font.size.xs};
    white-space: nowrap;
  }
  @container (max-width: 980px) {
    & .keys {
      display: none;
    }
  }
  & .progress {
    background: ${hairline};
    flex: none;
    height: 2px;
    overflow: hidden;
    position: relative;
  }
  & .progress > i {
    background: ${theme.color.blue};
    inset: 0 auto 0 0;
    position: absolute;
    transition: width 240ms linear;
    width: 30%;
  }
  & .progress > i:not([style]) {
    animation: mail-sorting-indeterminate 1.1s ease-in-out infinite;
  }
  @keyframes mail-sorting-indeterminate {
    from {
      transform: translateX(-100%);
    }
    to {
      transform: translateX(340%);
    }
  }
  & .list {
    flex: 1;
    outline: none;
    padding-bottom: 24px;
  }
  & h4 {
    background: ${theme.background.primary};
    border-bottom: 1px solid ${theme.background.tertiary};
    color: ${tertiary};
    font-size: ${small};
    font-weight: ${medium};
    margin: 0;
    padding: 10px 12px 6px;
    position: sticky;
    top: 0;
    z-index: 2;
  }
  & .line {
    align-items: center;
    border-bottom: 1px solid ${theme.background.tertiary};
    display: grid;
    flex: none;
    gap: 8px;
    grid-template-columns: minmax(0, 1fr) fit-content(42%) 16px 46px;
    padding-right: 12px;
    position: relative;
  }
  & .line:is(:hover, [data-open='true']) {
    background: ${wash};
  }
  & .line[data-open='true'] {
    box-shadow: inset 2px 0 ${theme.color.blue};
  }
  & .open {
    align-items: center;
    background: none;
    border: 0;
    color: ${primary};
    cursor: pointer;
    display: grid;
    font: inherit;
    gap: 12px;
    grid-template-columns: min(20cqi, 160px) minmax(0, 1fr);
    height: 36px;
    padding: 0 0 0 12px;
    text-align: left;
  }
  & .open::after {
    content: '';
    inset: 0;
    position: absolute;
  }
  & .open:focus-visible {
    outline: none;
  }
  & .line:has(> .open:focus-visible) {
    outline: ${ring};
    outline-offset: -2px;
  }
  & .open > span {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  & .from {
    font-weight: ${medium};
  }
  & em {
    color: ${tertiary};
    font-style: normal;
  }
  & .line[data-quiet='true'] :is(.from, .subject) {
    color: var(--quiet);
    font-weight: ${theme.font.weight.regular};
  }
  & .pick {
    align-items: center;
    background: none;
    border: 0;
    border-radius: 6px;
    color: inherit;
    display: flex;
    font: inherit;
    gap: 4px;
    justify-content: flex-end;
    min-width: 0;
    overflow: hidden;
    padding: 2px;
    position: relative;
  }
  & button.pick:not(:disabled) {
    cursor: pointer;
  }
  & button.pick:not(:disabled):hover {
    background: ${hover};
  }
  & button.pick:focus-visible {
    outline: ${ring};
  }
  & .pick > small {
    color: ${tertiary};
    flex: none;
    font-size: ${theme.font.size.xs};
    font-weight: ${medium};
  }
  & .ask,
  & .out,
  & .none {
    align-items: center;
    border-radius: 4px;
    display: inline-flex;
    flex: none;
    font-size: ${small};
    font-weight: ${medium};
    gap: 4px;
    height: 20px;
    padding: 0 7px;
    white-space: nowrap;
  }
  & .ask {
    background: ${amberWash};
    color: ${amberText};
  }
  & .ask[aria-disabled='true'] {
    opacity: 0.75;
  }
  & .out {
    border: 1px solid ${line};
    color: ${tertiary};
    font-weight: ${theme.font.weight.regular};
    padding: 0 6px;
  }
  & .none {
    color: ${tertiary};
    font-weight: ${theme.font.weight.regular};
  }
  & .marks {
    color: ${tertiary};
    display: flex;
  }
  & time {
    color: ${tertiary};
    font-size: ${small};
    font-variant-numeric: tabular-nums;
    text-align: right;
  }
  & .line + article {
    background: ${theme.background.secondary};
    border-bottom: 1px solid ${hairline};
    padding: 14px 16px 16px clamp(12px, 100% - 520px, 174px);
  }
  & .ghost {
    display: grid;
    gap: 7px;
    padding: 12px;
  }
  & .ghost > i {
    animation: mail-sorting-shimmer 1.2s linear infinite;
    background: linear-gradient(
      90deg,
      ${theme.background.tertiary},
      ${theme.background.quaternary},
      ${theme.background.tertiary}
    );
    background-size: 200% 100%;
    border-radius: 5px;
    height: 10px;
    width: 42%;
  }
  & .ghost > i:nth-child(2) {
    width: 76%;
  }
  & .ghost > i:nth-child(3) {
    width: 28%;
  }
  @keyframes mail-sorting-shimmer {
    to {
      background-position: -200% 0;
    }
  }
  & .list > p,
  & .done {
    color: ${tertiary};
    margin: 48px auto;
    text-align: center;
  }
  & .list > p.disclosure {
    font-size: ${small};
    line-height: 1.45;
    margin: 20px 0 4px;
    text-align: left;
  }
  & .done {
    align-items: center;
    display: grid;
    gap: 6px;
    justify-items: center;
  }
  & .done > svg {
    color: ${theme.color.green};
  }
  & .done strong {
    color: ${primary};
    font-weight: ${theme.font.weight.semiBold};
  }
  & .done > button {
    margin-top: 8px;
  }
  &[data-compact='true'] .line {
    display: block;
    padding: 9px 16px 10px;
  }
  &[data-compact='true'] .open {
    display: block;
    height: auto;
    padding: 0;
    width: 100%;
  }
  &[data-compact='true'] .open > span {
    display: block;
  }
  &[data-compact='true'] .from {
    font-weight: ${theme.font.weight.semiBold};
    margin-right: 56px;
  }
  &[data-compact='true'] .subject {
    color: ${secondary};
    margin-top: 1px;
  }
  &[data-compact='true'] em {
    display: none;
  }
  &[data-compact='true'] .pick {
    justify-content: flex-start;
    margin-top: 6px;
    padding: 0;
    pointer-events: none;
  }
  &[data-compact='true'] .pick:not(:has(> *)) {
    display: none;
  }
  &[data-compact='true'] time {
    pointer-events: none;
    position: absolute;
    right: 16px;
    top: 10px;
  }
  &[data-compact='true'] .list {
    margin: 0 -16px;
    padding-bottom: ${PHONE_FLOOR};
  }
  &[data-compact='true'] h4 {
    padding-inline: 16px;
  }
  &[data-compact='true'] .search {
    background: ${wash};
    border: 1px solid ${hairline};
    border-radius: ${theme.border.radius.md};
    height: 34px;
    margin-bottom: 8px;
  }
  &[data-compact='true'] .progress {
    margin: 0 -16px;
  }
  @media (prefers-reduced-motion: no-preference) {
    & .line {
      transition: background 100ms;
    }
    & .line + article {
      animation: mail-sorting-appear 140ms ease-out;
    }
    @keyframes mail-sorting-appear {
      from {
        opacity: 0;
        transform: translateY(-3px);
      }
    }
  }
`;

export const accountName = css`
  display: block;
  max-width: min(36vw, 320px);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
`;

export const confirmation = css`
  max-width: 100%;
  min-width: 0;
  overflow-wrap: anywhere;
  & :is(h2, p) {
    text-align: left;
  }
  & .stack {
    display: grid;
    gap: 14px;
  }
  & p {
    line-height: 1.5;
    margin: 0;
  }
  & ul {
    display: grid;
    gap: 10px;
    list-style: none;
    margin: 0;
    padding: 0;
  }
  & li {
    align-items: flex-start;
    color: ${secondary};
    display: flex;
    gap: 10px;
    line-height: 1.5;
  }
  & li > svg,
  & aside > svg {
    color: ${tertiary};
    flex: none;
    margin-top: 2px;
  }
  & label {
    align-items: center;
    border: 1px solid ${hairline};
    border-radius: ${theme.border.radius.md};
    color: ${primary};
    cursor: pointer;
    display: flex;
    font-weight: ${medium};
    gap: 10px;
    padding: 10px 12px;
  }
  & label:has(:checked),
  & label:has([data-checked]) {
    border-color: color-mix(in srgb, ${theme.color.blue} 45%, transparent);
  }
  & aside {
    background: color-mix(
      in srgb,
      ${theme.color.blue} 7%,
      ${theme.background.primary}
    );
    border: 1px solid color-mix(in srgb, ${theme.color.blue} 22%, transparent);
    border-radius: ${theme.border.radius.md};
    color: ${secondary};
    display: flex;
    font-size: ${small};
    gap: 10px;
    line-height: 1.5;
    padding: 10px 12px;
  }
`;
