import { HTTPMethod } from 'twenty-shared/types';
import {
  type DatabaseEventTriggerSettings,
  type HttpRouteTriggerSettings,
} from 'twenty-shared/application';

export type TriggerKind = 'http' | 'cron' | 'databaseEvent';

export const buildHttpPayload = (
  settings: HttpRouteTriggerSettings,
): object => {
  return {
    headers: {},
    queryStringParameters: {},
    pathParameters: {},
    body: settings.httpMethod === HTTPMethod.GET ? null : {},
    isBase64Encoded: false,
    requestContext: {
      http: {
        method: settings.httpMethod,
        path: `/s${settings.path}`,
      },
    },
  };
};

export const buildDatabaseEventPayload = (
  settings: DatabaseEventTriggerSettings,
): object => {
  const [object, action] = settings.eventName.split('.');
  return {
    name: settings.eventName,
    objectMetadata: { nameSingular: object },
    properties: {
      after: {},
      before: action === 'created' ? null : {},
      updatedFields: settings.updatedFields ?? [],
    },
  };
};
