import { type LogicFunctionTestData } from '@/logic-functions/states/logicFunctionTestDataFamilyState';
import { t } from '@lingui/core/macro';
import {
  type ExecutionStatus,
  LogicFunctionExecutionResultPanel,
} from '@/logic-functions/components/LogicFunctionExecutionResultPanel';
import { LogicFunctionExecutionStatus } from '~/generated-metadata/graphql';

export const LogicFunctionExecutionResult = ({
  logicFunctionTestData,
  isTesting = false,
}: {
  logicFunctionTestData: LogicFunctionTestData;
  isTesting?: boolean;
}) => {
  const result =
    logicFunctionTestData.output.data ||
    logicFunctionTestData.output.error ||
    (logicFunctionTestData.output.status === LogicFunctionExecutionStatus.IDLE
      ? t`Enter an input above then press "Test"`
      : '');

  const isSuccess =
    logicFunctionTestData.output.status ===
    LogicFunctionExecutionStatus.SUCCESS;

  const isError =
    logicFunctionTestData.output.status === LogicFunctionExecutionStatus.ERROR;

  const duration = logicFunctionTestData.output.duration ?? 0;
  const status: ExecutionStatus = {
    isSuccess,
    isError,
    successMessage: isSuccess ? t`200 OK - ${duration}ms` : undefined,
    errorMessage: isError ? t`500 Error - ${duration}ms` : undefined,
  };

  return (
    <LogicFunctionExecutionResultPanel
      result={result}
      language={logicFunctionTestData.language}
      height={150}
      status={status}
      isTesting={isTesting}
      loadingMessage={t`Running function`}
      idleMessage={t`Output`}
    />
  );
};
