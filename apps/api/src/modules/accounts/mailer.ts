import { Injectable, Logger } from '@nestjs/common';
import { readEnvironment } from '../../config/environment';

export interface Email {
  to: string;
  subject: string;
  text: string;
  html: string;
}

/**
 * Sends account emails. With RESEND_API_KEY set, mail goes through Resend;
 * without it (development and the hosted demo) the email is written to the
 * server log so the links can still be followed.
 */
@Injectable()
export class Mailer {
  private readonly logger = new Logger('Mailer');

  async send(email: Email) {
    const env = readEnvironment();
    if (!env.RESEND_API_KEY) {
      if (env.APP_ENV === 'production') {
        this.logger.error(
          `No email provider configured; "${email.subject}" was not sent`,
        );
        return false;
      }
      this.logger.log(`Email to ${email.to}: ${email.subject}\n${email.text}`);
      return true;
    }
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${env.RESEND_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: env.MAIL_FROM,
        to: [email.to],
        subject: email.subject,
        text: email.text,
        html: email.html,
      }),
      signal: AbortSignal.timeout(10_000),
    }).catch(() => null);
    if (!response?.ok) {
      this.logger.error(
        `Email "${email.subject}" failed with ${response?.status ?? 'no response'}`,
      );
      return false;
    }
    return true;
  }
}
