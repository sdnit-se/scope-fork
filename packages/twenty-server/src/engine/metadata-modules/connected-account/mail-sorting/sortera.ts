import { ForbiddenException, Logger } from '@nestjs/common';
import { execFile } from 'node:child_process';
import { createInterface } from 'node:readline';
import { type Auth } from 'googleapis';

import { CacheLockException } from 'src/engine/core-modules/cache-lock/exceptions/cache-lock.exception';
import { z } from 'zod';

export const BUILT_INS = [
  'kunder',
  'uppdrag',
  'kandidater',
  'moten',
  'ekonomi',
  'aviseringar',
  'nyhetsbrev',
  'saljmail',
];
export const key = z.string().regex(/^[a-z0-9-]{1,40}$/);
const label = z.object({
  key,
  name: z
    .string()
    .trim()
    .min(1)
    .max(32)
    .regex(/^[^/\p{Cc}]+$/u),
  on: z.boolean(),
  action: z.enum(['label', 'skipInbox']),
  when: z
    .array(
      z.object({
        field: z.enum(['from', 'to', 'subject']),
        contains: z.string().trim().min(1).max(255),
      }),
    )
    .max(50)
    .optional(),
  ask: z.string().trim().max(1000).optional(),
});

export const configSchema = z.object({
  model: z.enum(['clef', 'clef-flash']).optional(),
  labels: z
    .array(label)
    .min(1)
    .max(100)
    .refine(
      (items) =>
        new Set(items.map((item) => item.key)).size === items.length &&
        new Set(items.map((item) => item.name.normalize().toLowerCase()))
          .size === items.length,
    ),
});
export type Config = z.infer<typeof configSchema>;

export const who = z.enum([
  'customer',
  'candidate',
  'broker',
  'vendor',
  'colleague',
  'service',
  'private',
  'stranger',
]);
export const what = z.enum([
  'invoice',
  'meeting',
  'inquiry',
  'assignment',
  'profile',
  'newsletter',
  'notification',
  'pitch',
  'conversation',
]);
export const senderFact = z.enum([
  'customer',
  'prospect',
  'candidate',
  'partner',
  'colleague',
  'contact',
  'correspondent',
  'unknown',
]);
export const why = z.strictObject({
  who: who.nullable(),
  what: what.nullable(),
  by: z.record(key, z.enum(['kind', 'rule', 'ask'])),
});
export const held = z
  .enum([
    'outside',
    'starred',
    'now',
    'asked',
    'money',
    'known',
    'internal',
    'reply',
    'unproven',
  ])
  .nullable();

const facts = z.looseObject({ sender: senderFact.optional() });
const evidence = z.looseObject({ facts: facts.optional() });
const decision = z.object({
  id: z.string().min(1),
  labels: z.array(key),
  skipsInbox: z.boolean(),
  why: why.optional(),
  held: held.optional(),
});
export const selection = decision
  .extend({ facts: facts.optional(), evidence: evidence.optional() })
  .transform(({ facts, evidence, ...choice }) => {
    const sender = facts?.sender ?? evidence?.facts?.sender;
    return sender ? { ...choice, senderFact: sender } : choice;
  });
export const reviewSchema = z.object({
  unread: z.number().int().nonnegative().default(0),
  labels: z.array(
    z.looseObject({ key, name: z.string(), canSkipInbox: z.boolean() }),
  ),
  unasked: z.array(key),
  mails: z
    .array(decision.extend({ inInbox: z.boolean(), evidence }).loose())
    .max(200),
});
const previewLine = z.union([
  reviewSchema.pick({ labels: true }),
  z.object({ ids: z.array(decision.shape.id).max(200) }),
  z.object({ mail: reviewSchema.shape.mails.element }),
  z.object({
    unasked: reviewSchema.shape.unasked,
    unread: z.int().nonnegative(),
  }),
]);
export const updatesSchema = z.object({
  historyId: z.string().regex(/^\d+$/),
  mails: z.array(selection),
});

const logger = new Logger('MailSorting');
const invalidGrant = z.object({
  response: z.object({ data: z.object({ error: z.literal('invalid_grant') }) }),
});
export class SorteraError extends Error {}

export const needsPerson = (error: unknown) =>
  error instanceof ForbiddenException ||
  (error instanceof SorteraError &&
    /^(google-refused|sortera: gmail\.refused (401|403|404)\b)/.test(
      error.message,
    ));

const COMMANDS = new Set([
  'status',
  'history',
  'incoming',
  'resolve',
  'connect',
  'cancel',
  'start',
  'decide',
  'correct',
  'save',
  'confirm',
  'stop',
  'undo',
  'undoEntry',
  'checkNow',
  'disconnect',
  'reconnect',
]);

export const warnFailure = (
  stage: 'settings' | 'preview' | 'new mail',
  error: unknown,
  action?: unknown,
) => {
  const http = z
    .object({ response: z.object({ status: z.int().min(100).max(599) }) })
    .safeParse(error);
  const kind = error instanceof Error ? error.constructor.name : '';
  let reason = /^[A-Za-z]{1,40}$/.test(kind) ? 'store ' + kind : 'store';
  if (error instanceof CacheLockException) reason = 'busy';
  else if (error instanceof SorteraError) reason = error.message;
  else if (error instanceof z.ZodError) {
    const field =
      /^(mails|labels|historyId|unasked|unread|key|name|canSkipInbox|id|skipsInbox|inInbox|evidence|facts|sender|why|who|what|by|held)$/;
    const safe = (part: PropertyKey) =>
      typeof part === 'number' || field.test(String(part));
    const paths = error.issues.map(({ path }) => path.filter(safe).join('.'));
    reason = ['schema', paths.filter(Boolean).join(', ')].join(' ').trim();
  } else if (http.success) reason = 'gmail-write ' + http.data.response.status;
  else if (
    error instanceof Error &&
    error.message === 'Gmail did not complete the batch'
  )
    reason = 'gmail-write';
  const command =
    typeof action === 'string' && COMMANDS.has(action) ? ` (${action})` : '';
  logger.warn(`Mail sorting ${stage} failed: ${reason}${command}`);
};

const CODES = [
  'gmail.refused',
  'gmail.unreadable',
  'model.allowance_used_up',
  'model.rate_limited',
  'model.refused',
  'model.unreadable',
  'crm.unreadable',
  'read.slow',
];
const PLAIN = [
  'Invalid input',
  'Invalid history cursor',
  'Could not read input',
  'Could not write decisions',
];

const reasonFor = (line: string, level: string, message: string) => {
  try {
    const event = JSON.parse(line);
    if (event.level !== level || event.fields?.message !== message) return;
    const reason = String(event.fields.reason);
    if (PLAIN.includes(reason)) return reason;
    const [code, sentence = ''] = reason.split(': ');
    if (!CODES.includes(code)) return 'unreadable reason';
    const status = /\b[1-5]\d\d\b/.exec(sentence)?.[0];
    const op = / to (profile|list|get|sent|history|date)\.$/.exec(
      sentence,
    )?.[1];
    return [code, status, op].filter(Boolean).join(' ');
  } catch {
    return;
  }
};

export const sortera = async (
  request:
    | {
        client: Auth.OAuth2Client;
        account: string;
        config?: Config;
        since?: string;
        known?: object;
        facts?: object;
      }
    | {
        config: Config;
        mails: object[];
        facts?: object;
        ask?: boolean;
        client?: Auth.OAuth2Client;
        account?: string;
      },
  signal?: AbortSignal,
  receive?: (line: z.infer<typeof previewLine>) => Promise<void>,
): Promise<unknown> => {
  if (signal?.aborted) throw new SorteraError('aborted');
  const { SORTERA_ACCOUNT_ID, SORTERA_TOKEN_FILE } = process.env;
  if (!SORTERA_ACCOUNT_ID || !SORTERA_TOKEN_FILE)
    throw new SorteraError('sortera: unreadable reason');
  const review = !('mails' in request);
  let refused = false;
  const accessToken = request.client
    ? await request.client.getAccessToken().then(
        ({ token }) => token,
        (error) => {
          refused = invalidGrant.safeParse(error).success;
          return null;
        },
      )
    : undefined;
  const { account, config, facts } = request;
  const input =
    'mails' in request
      ? {
          config,
          mails: request.mails,
          ask: request.ask,
          account,
          accessToken,
          facts,
        }
      : {
          account,
          config,
          since: request.since,
          known: request.known,
          facts,
          stream: receive ? true : undefined,
          accessToken,
        };
  if (signal?.aborted) throw new SorteraError('aborted');
  if (request.client && !accessToken)
    throw new SorteraError(refused ? 'google-refused' : 'google-token');
  return new Promise((resolve, reject) => {
    let pending = Promise.resolve();
    const child = execFile(
      '/usr/local/bin/sortera',
      [review ? 'review' : 'decide'],
      {
        env: {
          CLOUDFLARE_ACCOUNT_ID: SORTERA_ACCOUNT_ID,
          CLOUDFLARE_API_TOKEN_FILE: SORTERA_TOKEN_FILE,
        },
        signal,
        timeout: 90000,
        maxBuffer: 8 * 1024 * 1024,
      },
      (error, stdout, stderr) => {
        const fail = (reason: string) =>
          void pending.then(() => reject(new SorteraError(reason)), reject);
        if (signal?.aborted) return fail('aborted');
        const lines = stderr.trimEnd().split('\n');
        if (error) {
          if (error.killed && error.signal === 'SIGTERM')
            return fail('timeout');
          const reason = reasonFor(lines[lines.length - 1], 'ERROR', 'stopped');
          const code = error.code;
          const exit =
            typeof code === 'number' ? `exit ${code}` : 'unreadable reason';
          return fail('sortera: ' + (reason ?? exit));
        }
        const reasons = lines.map((line) =>
          reasonFor(line, 'WARN', 'mail left out'),
        );
        for (const reason of new Set(reasons))
          if (reason)
            logger.warn('Mail sorting left out mail: sortera: ' + reason);
        try {
          resolve(receive ? pending : JSON.parse(stdout));
        } catch {
          fail('output');
        }
      },
    );
    if (receive && child.stdout) {
      createInterface({ input: child.stdout }).on('line', (line) => {
        pending = pending.then(() => {
          if (signal?.aborted) throw new SorteraError('aborted');
          let data: unknown;
          try {
            data = JSON.parse(line);
          } catch {
            throw new SorteraError('output');
          }
          return receive(previewLine.parse(data));
        });
        void pending.catch((error) => {
          reject(error);
          child.kill();
        });
      });
    }
    child.stdin?.on('error', () => undefined);
    child.stdin?.end(JSON.stringify(input));
  });
};
