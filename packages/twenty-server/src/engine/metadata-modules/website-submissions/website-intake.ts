import {
  BadGatewayException,
  HttpException,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import {
  websiteIntakeItem,
  websiteIntakePage,
  websiteSubmissionCursor,
  websiteTriageState,
  type WebsiteIntakeItem,
} from 'twenty-shared/types';
import { z } from 'zod';

export const submissionQuery = z.strictObject({
  view: z.enum(['open', 'handled', 'spam', 'all']).default('open'),
  sourceFormId: z.string().trim().min(1).max(200).optional(),
  event: z.string().trim().min(1).max(5000).optional(),
  state: z.enum(['pending', 'processed', 'held']).optional(),
  q: z.string().trim().max(500).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(50),
  cursor: websiteSubmissionCursor.optional(),
});
export const triagePatch = z.strictObject({ triageState: websiteTriageState });
const receipt = z.object({ submission: websiteIntakeItem });

export const marketingUrl = () => {
  const url = process.env.MARKETING_INTERNAL_URL?.trim().replace(/\/+$/, '');
  if (!url)
    throw new ServiceUnavailableException(
      'Website forms service is not configured.',
    );
  return url + '/intake/submissions';
};

export class WebsiteIntake {
  constructor(
    private readonly url: string,
    private readonly token: string,
    private readonly signal = AbortSignal.timeout(15000),
  ) {}

  private async request<TReply>(
    path: string,
    schema: z.ZodType<TReply>,
    method = 'GET',
    body?: object,
  ) {
    try {
      const response = await fetch(this.url + path, {
        method,
        redirect: 'error',
        signal: this.signal,
        headers: {
          Authorization: 'Bearer ' + this.token,
          ...(body && { 'Content-Type': 'application/json' }),
        },
        body: body ? JSON.stringify(body) : undefined,
      });
      if (!response.ok)
        throw new HttpException(
          'Website forms request failed.',
          response.status,
        );
      return schema.parse(await response.json());
    } catch (error) {
      if (error instanceof HttpException && error.getStatus() < 500)
        throw error;
      throw new BadGatewayException('Website forms service unavailable.');
    }
  }

  list(query: z.infer<typeof submissionQuery>) {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(query))
      if (value !== undefined) params.set(key, String(value));
    return this.request('?' + params, websiteIntakePage);
  }

  // Marketing exposes only cursor reads. "all" excludes spam, including manual dismissals.
  async find(id: string): Promise<WebsiteIntakeItem> {
    for (const view of ['all', 'spam'] as const) {
      let cursor: string | undefined;
      do {
        const page = await this.list({ view, limit: 100, cursor });
        const item = page.submissions.find((row) => row.id === id);
        if (item) return item;
        if (page.nextCursor && page.nextCursor === cursor)
          throw new BadGatewayException();
        cursor = page.nextCursor ?? undefined;
      } while (cursor);
    }
    throw new NotFoundException();
  }

  async patch(
    id: string,
    patch: z.infer<typeof triagePatch> & { opportunityId?: string },
  ) {
    const { submission } = await this.request(
      '/' + id + '/triage',
      receipt,
      'PATCH',
      patch,
    );
    if (submission.id !== id) throw new BadGatewayException();
    return submission;
  }

  requeue(id: string) {
    return this.request(
      '/' + id + '/requeue',
      z.object({ requeued: z.literal(true) }),
      'POST',
    );
  }
}
