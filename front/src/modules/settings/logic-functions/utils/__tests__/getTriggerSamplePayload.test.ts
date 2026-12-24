import {
  buildDatabaseEventPayload,
  buildHttpPayload,
} from '@/settings/logic-functions/utils/getTriggerSamplePayload';
import { HTTPMethod } from 'twenty-shared/types';

describe('buildHttpPayload', () => {
  it('omits the body for GET requests', () => {
    expect(
      buildHttpPayload({
        path: '/hello',
        httpMethod: HTTPMethod.GET,
        isAuthRequired: false,
      }),
    ).toMatchObject({
      body: null,
      requestContext: { http: { method: HTTPMethod.GET, path: '/s/hello' } },
    });
  });

  it('includes an empty body for non-GET requests', () => {
    expect(
      buildHttpPayload({
        path: '/hello',
        httpMethod: HTTPMethod.POST,
        isAuthRequired: false,
      }),
    ).toMatchObject({
      body: {},
      requestContext: { http: { method: HTTPMethod.POST, path: '/s/hello' } },
    });
  });
});

describe('buildDatabaseEventPayload', () => {
  it('returns null before for created events', () => {
    expect(
      buildDatabaseEventPayload({ eventName: 'person.created' }),
    ).toMatchObject({
      name: 'person.created',
      objectMetadata: { nameSingular: 'person' },
      properties: { after: {}, before: null, updatedFields: [] },
    });
  });

  it('returns an empty before for non-created events', () => {
    expect(
      buildDatabaseEventPayload({ eventName: 'person.updated' }),
    ).toMatchObject({
      properties: { after: {}, before: {}, updatedFields: [] },
    });
  });

  it('threads updatedFields through', () => {
    expect(
      buildDatabaseEventPayload({
        eventName: 'person.updated',
        updatedFields: ['name'],
      }),
    ).toMatchObject({ properties: { updatedFields: ['name'] } });
  });
});
