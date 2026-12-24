import { useLingui } from '@lingui/react/macro';
import { type Operations } from 'scope';

export type Proposed = Operations['mail.review']['gives']['links'][number];

type SaveOnProps = {
  title: string;
  links: Proposed[];
  chosen: string[];
  choose: (chosen: string[]) => void;
  disabled: boolean;
};

/** The records that a mail can be kept on, with why each of them is here. */
export const SaveOn = ({
  title,
  links,
  chosen,
  choose,
  disabled,
}: SaveOnProps) => {
  const { t } = useLingui();
  const kinds: Record<string, string> = {
    person: t`Contact`,
    company: t`Company`,
    deal: t`Deal`,
  };
  const reasons: Record<string, string> = {
    open: t`The record you are on`,
    its_company: t`Its company`,
    its_contact: t`Its contact`,
    in_mail: t`In the mail`,
    company_of_somebody: t`Company of somebody in the mail`,
    same_thread: t`On earlier mail in the same conversation`,
  };
  // Whatever is written to a contact or a deal is put on their account too, but for recruitment.
  const follows =
    !links.some((one) => one.recruiting) &&
    links.some((one) => one.kind === 'company' && !chosen.includes(one.id)) &&
    links.some((one) => one.kind !== 'company' && chosen.includes(one.id));

  return (
    <fieldset disabled={disabled}>
      <legend>{title}</legend>
      <p className="muted">{t`Whoever may read the notes here sees the mail too.`}</p>
      {links.map(({ id, kind, name, why, recruiting }) => (
        <label key={id} className="check">
          <input
            type="checkbox"
            checked={chosen.includes(id)}
            onChange={({ target: { checked } }) =>
              choose(
                checked
                  ? [...chosen, id]
                  : chosen.filter((one) => one !== id),
              )
            }
          />
          <span>
            {name || t`No name`}
            <small>
              {kinds[kind]} · {reasons[why]}
              {recruiting && ` · ${t`recruitment, so not ticked`}`}
            </small>
          </span>
        </label>
      ))}
      {follows && (
        <p className="muted">{t`It will stand on their company too, since all that is written to a contact or a deal does.`}</p>
      )}
    </fieldset>
  );
};
