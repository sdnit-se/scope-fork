import { styled } from '@linaria/react';
import { type ReactNode, useState } from 'react';
import { sentence } from 'scope';
import { useToast } from 'twenty-ui/components/feedback';
import { themeCssVariables } from 'twenty-ui/theme';

import { UndecoratedLink } from '@/ui/navigation/link/components/UndecoratedLink/UndecoratedLink';
import { word } from '~/areas/word';

/** Things under each other in a frame, a `Row` each. */
export const Rows = styled.ul`
  border: 1px solid ${themeCssVariables.border.color.medium};
  border-radius: ${themeCssVariables.border.radius.sm};
  color: ${themeCssVariables.font.color.primary};
  font-size: ${themeCssVariables.font.size.md};
  list-style: none;
  margin: 0;
  overflow: hidden;
  padding: 0;

  * + & {
    margin-top: ${themeCssVariables.spacing[2]};
  }
`;

const StyledRow = styled.li`
  align-items: center;
  display: flex;
  flex-wrap: wrap;
  gap: ${themeCssVariables.spacing[2]};
  min-height: 48px;
  padding: ${themeCssVariables.spacing[1]} ${themeCssVariables.spacing[3]};

  & + & {
    border-top: 1px solid ${themeCssVariables.border.color.light};
  }

  a {
    color: inherit;
    display: contents;
  }

  svg {
    color: ${themeCssVariables.font.color.tertiary};
    flex-shrink: 0;
  }
`;

const StyledWords = styled.span`
  display: flex;
  flex: 1 1 140px;
  flex-direction: column;
  min-width: 0;

  > * {
    overflow: hidden;
    text-overflow: ellipsis;
  }

  small {
    color: ${themeCssVariables.font.color.tertiary};
    font-size: ${themeCssVariables.font.size.sm};
  }
`;

type RowProps = {
  icon?: ReactNode;
  title: ReactNode;
  text?: ReactNode;
  /** Where the words lead. */
  to?: string;
  /** What can be done about it, at the end of the line. */
  children?: ReactNode;
};

export const Row = ({ icon, title, text, to, children }: RowProps) => {
  const words = (
    <>
      {icon}
      <StyledWords>
        <span>{title}</span>
        {text && <small>{text}</small>}
      </StyledWords>
    </>
  );

  return (
    <StyledRow>
      {to === undefined ? words : <UndecoratedLink to={to}>{words}</UndecoratedLink>}
      {children}
    </StyledRow>
  );
};

/** Fields beside each other with a button after them, under each other where it is narrow. */
export const Line = styled.form`
  align-items: flex-end;
  display: flex;
  flex-wrap: wrap;
  gap: ${themeCssVariables.spacing[2]};
  margin-top: ${themeCssVariables.spacing[2]};

  > * {
    flex: 1 1 160px;
  }

  > button {
    flex: 0 0 auto;
  }
`;

/** Has something done, and says why when it is refused. `busy` is true meanwhile. */
export const useDo = () => {
  const { enqueueToast } = useToast();
  const [busy, work] = useState(false);

  const does = async (what: () => Promise<unknown>, done?: string) => {
    work(true);
    const went = await what().then(
      () => true,
      (error) => {
        enqueueToast({ status: 'error', children: word(sentence(error)) });
        return false;
      },
    );
    if (went && done) enqueueToast({ status: 'success', children: done });
    work(false);
    return went;
  };

  return { busy, does };
};

/**
 * What is typed in a box that saves when one leaves it. Until somebody types it follows what a colleague writes. `was` is what they began
 * from, which goes along as `from`, and `done` is told whether it was saved.
 */
export const useTyped = (there: string) => {
  const [was, begin] = useState(there);
  const [typed, type] = useState(there);
  const follow = (text: string) => {
    begin(text);
    type(text);
  };
  if (there !== was && typed === was) follow(there);

  return {
    typed,
    type,
    was,
    done: (went: boolean) => follow(went ? typed : there),
  };
};
