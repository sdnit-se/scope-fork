import { SESSION_COOKIE_OPT_IN_HEADER_NAME } from 'twenty-shared/constants';
import { websiteSubmission, websiteSubmissionsPage } from 'twenty-shared/types';
import { z } from 'zod';
import { REACT_APP_SERVER_BASE_URL } from '~/config';

const url = `${REACT_APP_SERVER_BASE_URL}/rest/metadata/website-submissions`;
const receipt = z.object({ submission: websiteSubmission });
const request = async <TReply>(
  path: string,
  schema: z.ZodType<TReply>,
  options: RequestInit = {},
) => {
  const response = await fetch(url + path, {
    credentials: 'include',
    headers: {
      [SESSION_COOKIE_OPT_IN_HEADER_NAME]: '1',
      ...(options.body !== undefined && { 'Content-Type': 'application/json' }),
    },
    ...options,
  });
  if (!response.ok) throw new Error();
  return schema.parse(await response.json());
};

export const websiteFormsApi = {
  list: (query: string, signal: AbortSignal) =>
    request('?' + query, websiteSubmissionsPage, { signal }),
  detail: (id: string, signal: AbortSignal) =>
    request('/' + encodeURIComponent(id), receipt, { signal }),
  change: (id: string, action: 'triage' | 'assign' | 'deal', body: object) =>
    request('/' + id + '/' + action, receipt, {
      method: action === 'triage' ? 'PATCH' : 'POST',
      body: JSON.stringify(body),
    }),
  requeue: (id: string) =>
    request('/' + id + '/requeue', z.object({ requeued: z.literal(true) }), {
      method: 'POST',
    }),
  owner: (id: string, followUpOwnerId: string | null) =>
    request(
      '/forms/' + id + '/owner',
      z.object({ id: z.uuid(), followUpOwnerId: z.uuid().nullable() }),
      { method: 'PATCH', body: JSON.stringify({ followUpOwnerId }) },
    ),
};
