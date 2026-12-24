import { SESSION_COOKIE_OPT_IN_HEADER_NAME } from 'twenty-shared/constants';
import {
  inboxResponseSchema,
  inboxSummarySchema,
  type InboxItemPatch,
} from 'twenty-shared/types';
import { REACT_APP_SERVER_BASE_URL } from '~/config';

const request = async (path: string, options: RequestInit = {}) => {
  const response = await fetch(
    `${REACT_APP_SERVER_BASE_URL}/rest/metadata/inbox${path}`,
    {
      credentials: 'include',
      headers: {
        [SESSION_COOKIE_OPT_IN_HEADER_NAME]: '1',
        ...(options.body !== undefined && {
          'Content-Type': 'application/json',
        }),
      },
      ...options,
    },
  );
  if (!response.ok) throw new Error();
  return response;
};

export const inboxApi = {
  list: async (query: string, signal: AbortSignal) =>
    inboxResponseSchema.parse(
      await (await request('?' + query, { signal })).json(),
    ),
  summary: async () =>
    inboxSummarySchema.parse(await (await request('/summary')).json()),
  patch: (key: string, patch: InboxItemPatch) =>
    request('/' + encodeURIComponent(key), {
      method: 'PATCH',
      body: JSON.stringify(patch),
    }),
  complete: (id: string) =>
    request('/tasks/' + encodeURIComponent(id) + '/complete', {
      method: 'POST',
    }),
};
