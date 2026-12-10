import { Logger } from '@nestjs/common';
import { z } from 'zod';

const sendUrl = 'https://exp.host/--/api/v2/push/send';
/** Expo accepts at most 100 messages per request. */
const batchSize = 100;

export interface PushMessage {
  to: string;
  title: string;
  body: string;
  data?: Record<string, string>;
}

export interface PushOutcome {
  sent: number;
  /** Tokens Expo says no longer reach a phone; delete them. */
  gone: string[];
}

const ticketsSchema = z.object({
  data: z.array(
    z.object({
      status: z.enum(['ok', 'error']),
      details: z.object({ error: z.string().optional() }).loose().optional(),
    }),
  ),
});

/**
 * Sends notifications through Expo's push service, which passes them to
 * Apple and Google. Failures are logged, never thrown: a message is already
 * in each student's inbox, and push only tells them it's there.
 */
export async function sendExpoPush(
  messages: PushMessage[],
  accessToken?: string,
  logger = new Logger('Push'),
): Promise<PushOutcome> {
  const outcome: PushOutcome = { sent: 0, gone: [] };
  for (let start = 0; start < messages.length; start += batchSize) {
    const batch = messages.slice(start, start + batchSize);
    try {
      const response = await fetch(sendUrl, {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json',
          ...(accessToken && { Authorization: `Bearer ${accessToken}` }),
        },
        body: JSON.stringify(
          batch.map((message) => ({ ...message, sound: 'default' })),
        ),
        signal: AbortSignal.timeout(10_000),
      });
      const parsed = ticketsSchema.safeParse(
        await response.json().catch(() => null),
      );
      if (!response.ok || !parsed.success) {
        logger.warn(`Expo push refused a batch (HTTP ${response.status})`);
        continue;
      }
      parsed.data.data.forEach((ticket, index) => {
        if (ticket.status === 'ok') outcome.sent += 1;
        else if (ticket.details?.error === 'DeviceNotRegistered')
          outcome.gone.push(batch[index]!.to);
      });
    } catch {
      logger.warn('Expo push could not be reached');
    }
  }
  return outcome;
}
