import { createHmac, timingSafeEqual } from 'node:crypto';
import {
  BadGatewayException,
  BadRequestException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { z } from 'zod';
import type {
  CheckoutRequest,
  PaymentGateway,
  VerifiedPayment,
} from './integrations.module';

const paystackApi = 'https://api.paystack.co';

const initializeResponse = z.object({
  status: z.literal(true),
  data: z.object({ authorization_url: z.url(), reference: z.string() }),
});

const verifyResponse = z.object({
  status: z.literal(true),
  data: z.object({
    status: z.string(),
    reference: z.string(),
    amount: z.number().int(),
    currency: z.string(),
    paid_at: z.string().nullable().optional(),
  }),
});

const refundResponse = z.object({
  status: z.literal(true),
  data: z.object({ status: z.string() }).loose(),
});

const paystackFailure = z.object({
  message: z.string(),
  type: z.string().optional(),
});

/** Paystack's transaction statuses, reduced to what the API acts on. */
function settledStatus(status: string): VerifiedPayment['status'] {
  if (status === 'success') return 'success';
  if (status === 'failed' || status === 'reversed') return 'failed';
  if (status === 'abandoned') return 'abandoned';
  return 'pending';
}

/**
 * Checks that a webhook really came from Paystack: it signs the raw request
 * body with the secret key using HMAC SHA-512.
 */
export function isPaystackSignature(
  secretKey: string,
  rawBody: Buffer,
  signature: string | undefined,
) {
  if (!signature || !/^[a-f0-9]{128}$/i.test(signature)) return false;
  const expected = createHmac('sha512', secretKey).update(rawBody).digest();
  return timingSafeEqual(expected, Buffer.from(signature, 'hex'));
}

export class PaystackGateway implements PaymentGateway {
  constructor(private readonly secretKey: string) {}

  async createCheckout(input: CheckoutRequest) {
    const body = await this.call(
      '/transaction/initialize',
      {
        method: 'POST',
        body: JSON.stringify({
          email: input.email,
          amount: input.amountMinor,
          currency: input.currency,
          reference: input.reference,
          callback_url: input.callbackUrl,
          metadata: input.metadata,
        }),
      },
      initializeResponse,
    );
    return { url: body.data.authorization_url };
  }

  async verify(reference: string): Promise<VerifiedPayment> {
    const body = await this.call(
      `/transaction/verify/${encodeURIComponent(reference)}`,
      { method: 'GET' },
      verifyResponse,
    );
    return {
      status: settledStatus(body.data.status),
      reference: body.data.reference,
      amountMinor: body.data.amount,
      currency: body.data.currency,
      paidAt: body.data.paid_at ? new Date(body.data.paid_at) : null,
    };
  }

  async refund(reference: string, note: string) {
    const body = await this.call(
      '/refund',
      {
        method: 'POST',
        body: JSON.stringify({
          transaction: reference,
          merchant_note: note.slice(0, 200),
        }),
      },
      refundResponse,
      true,
    );
    return { status: body.data.status };
  }

  isWebhookSignature(rawBody: Buffer, signature: string | undefined) {
    return isPaystackSignature(this.secretKey, rawBody, signature);
  }

  private async call<T>(
    path: string,
    init: RequestInit,
    schema: z.ZodType<T>,
    explainRefusal = false,
  ) {
    let response: Response;
    try {
      response = await fetch(`${paystackApi}${path}`, {
        ...init,
        headers: {
          Authorization: `Bearer ${this.secretKey}`,
          'Content-Type': 'application/json',
        },
        signal: AbortSignal.timeout(10_000),
      });
    } catch {
      throw new ServiceUnavailableException('Paystack could not be reached');
    }
    const payload: unknown = await response.json().catch(() => null);
    const parsed = schema.safeParse(payload);
    if (response.ok && parsed.success) return parsed.data;
    // Paystack explains what the payer got wrong (for example an invalid
    // email); pass that on so they can fix it.
    const failure = paystackFailure.safeParse(payload);
    if (
      response.status === 400 &&
      failure.success &&
      failure.data.type === 'validation_error'
    )
      throw new BadRequestException(
        failure.data.message.replace(/"/g, '').replace(/^email/, 'Email'),
      );
    // For refunds Paystack's reason ("Transaction has been fully
    // reversed", a low balance) is what the admin needs to see.
    if (explainRefusal && response.status < 500 && failure.success)
      throw new BadRequestException(`Paystack: ${failure.data.message}`);
    throw new BadGatewayException('Paystack rejected the request');
  }
}
