export type EmailDraftPrefill = {
  to: string;
  cc?: string;
  bcc?: string;
  messageId: string;
  subject: string;
  body: string;
};
