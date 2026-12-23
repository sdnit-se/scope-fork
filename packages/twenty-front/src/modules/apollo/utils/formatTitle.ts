import { OperationType } from '@/apollo/types/OperationType';
import { doNotTranslate } from 'twenty-shared/i18n';

const operationTypeColors = {
  query: '#03A9F4',
  mutation: '#61A600',
  subscription: '#61A600',
  error: '#F51818',
  default: '#61A600',
};

const getOperationColor = (operationType: OperationType) => {
  return operationTypeColors[operationType] ?? operationTypeColors.default;
};

const formatTitle = (
  operationType: OperationType,
  schemaName: string,
  queryName: string,
  time: string | number,
) => {
  const headerCss = [
    'color: gray; font-weight: lighter', // title
    `color: ${getOperationColor(operationType)}; font-weight: bold;`, // operationType
    'color: gray; font-weight: lighter;', // schemaName
    'color: black; font-weight: bold;', // queryName
  ];

  const parts = [
    doNotTranslate('%c apollo'),
    `%c${operationType}`,
    `%c${schemaName}::%c${queryName}`,
  ];

  if (operationType !== OperationType.Subscription) {
    parts.push(doNotTranslate(`%c(in ${time} ms)`));
    headerCss.push('color: gray; font-weight: lighter;'); // time
  } else {
    parts.push(doNotTranslate(`%c(@ ${time})`));
    headerCss.push('color: gray; font-weight: lighter;'); // time
  }

  return [parts.join(' '), ...headerCss];
};

export default formatTitle;
