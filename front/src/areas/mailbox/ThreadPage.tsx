import { t } from '@lingui/core/macro';
import { useNavigate, useParams } from 'react-router-dom';
import { useFind } from 'scope';
import { IconMail } from 'twenty-ui/icon';

import { PageCardHeader } from '@/ui/layout/page/components/PageCardHeader';
import { PageCardLayout } from '@/ui/layout/page/components/PageCardLayout';
import { mailbox } from '~/areas/mailbox/mailboxStyles';
import { Reader } from '~/areas/mailbox/Reader';

/** A conversation where it is opened from somebody it is about, by itself or by one of its messages. */
const ThreadPage = () => {
  const { threadId, messageId, replyId } = useParams();
  const navigate = useNavigate();
  const message = useFind('message', {
    fields: ['thread'],
    where: { field: 'id', is: messageId ?? [] },
  })?.[0];
  const reply = useFind('reply', {
    fields: ['thread'],
    where: { field: 'id', is: replyId ?? [] },
  })?.[0];
  const id = threadId ?? message?.thread?.id ?? reply?.thread?.id;

  return (
    <PageCardLayout
      header={
        <PageCardHeader icon={<IconMail size={18} />} title={t`Conversation`} />
      }
    >
      <div className={mailbox} data-alone>
        {id && (
          <Reader key={id} id={id} onBack={() => navigate(`/mailbox/${id}`)} />
        )}
      </div>
    </PageCardLayout>
  );
};

export default ThreadPage;
