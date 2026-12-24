import { t } from '@lingui/core/macro';

const words = (state: string) =>
  ({
    needs_reply: t`Needs reply`,
    replied: t`Replied`,
    sending: t`Sending`,
    unsure: t`Check before replying`,
    done: t`Done`,
  })[state] ?? state;

/** How it stands with a conversation. */
export const State = ({ of }: { of: string | null }) =>
  of && <em data-state={of}>{words(of)}</em>;
