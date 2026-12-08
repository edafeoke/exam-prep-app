import type { Email } from './mailer';

const green = '#22794F';
const ink = '#183025';
const muted = '#4D6559';

const escape = (value: string) =>
  value.replace(
    /[&<>"']/g,
    (character) =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[
        character
      ]!,
  );

/** A plain, readable email: wordmark, a few lines, one button. */
function layout({
  heading,
  lines,
  action,
  link,
  footnote,
}: {
  heading: string;
  lines: string[];
  action: string;
  link: string;
  footnote: string;
}) {
  const html = `<!doctype html>
<html lang="en"><body style="margin:0;background:#F4F6EE;font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;color:${ink}">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:32px 16px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#FFFFFF;border-radius:16px;border:1px solid #E0E7DA">
<tr><td style="padding:28px 32px 0;font-family:Georgia,serif;font-size:20px;font-weight:700;color:${green}">Exam Noble</td></tr>
<tr><td style="padding:16px 32px 8px"><h1 style="margin:0;font-size:22px;line-height:1.3">${escape(heading)}</h1></td></tr>
${lines.map((line) => `<tr><td style="padding:8px 32px;font-size:15px;line-height:1.6;color:${muted}">${escape(line)}</td></tr>`).join('')}
<tr><td style="padding:20px 32px"><a href="${escape(link)}" style="display:inline-block;background:${green};color:#FFFFFF;text-decoration:none;font-weight:600;padding:12px 22px;border-radius:10px">${escape(action)}</a></td></tr>
<tr><td style="padding:0 32px 28px;font-size:13px;line-height:1.6;color:${muted}">${escape(footnote)}<br><br>If the button doesn't work, copy this link:<br><span style="word-break:break-all">${escape(link)}</span></td></tr>
</table></td></tr></table></body></html>`;
  const text = [heading, '', ...lines, '', `${action}: ${link}`, '', footnote]
    .join('\n')
    .trim();
  return { html, text };
}

export function verificationEmail(
  to: string,
  name: string,
  link: string,
): Email {
  return {
    to,
    subject: 'Confirm your Exam Noble email',
    ...layout({
      heading: `Welcome to Exam Noble, ${name}`,
      lines: [
        'Confirm this is your email address so you can recover your account if you forget your password.',
      ],
      action: 'Confirm email',
      link,
      footnote:
        'The link works for 48 hours. If you didn’t create an Exam Noble account, you can ignore this email.',
    }),
  };
}

export function passwordResetEmail(to: string, link: string): Email {
  return {
    to,
    subject: 'Reset your Exam Noble password',
    ...layout({
      heading: 'Reset your password',
      lines: [
        'Someone asked to reset the password for this Exam Noble account. Choose a new password with the button below.',
      ],
      action: 'Choose a new password',
      link,
      footnote:
        'The link works for one hour and only once. If you didn’t ask for this, ignore this email and your password stays the same.',
    }),
  };
}

export function adminInviteEmail(
  to: string,
  invitedBy: string,
  link: string,
): Email {
  return {
    to,
    subject: 'You’re invited to run Exam Noble',
    ...layout({
      heading: 'You’re invited to be an Exam Noble administrator',
      lines: [
        `${invitedBy} invited you to help run Exam Noble: students, plans and payments.`,
        'Accept to create your administrator account. You’ll set up two-factor authentication with an authenticator app straight after.',
      ],
      action: 'Accept invitation',
      link,
      footnote:
        'The invitation works for 7 days and only once. If you weren’t expecting it, ignore this email.',
    }),
  };
}
