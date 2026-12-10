import {
  Injectable,
  Module,
  ServiceUnavailableException,
} from '@nestjs/common';
import { readEnvironment } from '../config/environment';
import { PaystackGateway } from './paystack';
import {
  sendExpoPush,
  type PushMessage,
  type PushOutcome,
} from './expo-push';

export abstract class GoogleIdentity {
  abstract verifyGoogleToken(
    token: string,
  ): Promise<{ subject: string; email?: string }>;
}

export abstract class SmsOtp {
  abstract requestOtp(phone: string): Promise<void>;
  abstract verifyOtp(phone: string, code: string): Promise<boolean>;
}

export interface CheckoutRequest {
  reference: string;
  amountMinor: number;
  currency: string;
  /** Payer's email; Paystack sends the receipt here. */
  email: string;
  callbackUrl: string;
  metadata: Record<string, string>;
}

export interface VerifiedPayment {
  status: 'success' | 'failed' | 'abandoned' | 'pending';
  reference: string;
  amountMinor: number;
  currency: string;
  paidAt: Date | null;
}

export abstract class PaymentGateway {
  abstract createCheckout(input: CheckoutRequest): Promise<{ url: string }>;
  /** Asks the provider directly; never trust a webhook body on its own. */
  abstract verify(reference: string): Promise<VerifiedPayment>;
  abstract isWebhookSignature(
    rawBody: Buffer,
    signature: string | undefined,
  ): boolean;
  /** Sends the whole payment back to the payer. Resolves once queued. */
  abstract refund(reference: string, note: string): Promise<{ status: string }>;
}

export abstract class AiTutorProvider {
  abstract explain(input: {
    question: string;
    approvedExplanation: string;
    followUp: string;
    selectedAnswer?: string;
  }): Promise<string>;
}

export abstract class PushDelivery {
  abstract send(messages: PushMessage[]): Promise<PushOutcome>;
}

export abstract class EmailDelivery {
  abstract sendEmail(to: string, subject: string, body: string): Promise<void>;
}

@Injectable()
class DisabledIntegrations
  implements
    GoogleIdentity,
    SmsOtp,
    PaymentGateway,
    AiTutorProvider,
    EmailDelivery
{
  async verifyGoogleToken(): Promise<never> {
    throw new ServiceUnavailableException('Google sign-in is unavailable');
  }

  async requestOtp(): Promise<never> {
    throw new ServiceUnavailableException('SMS delivery is unavailable');
  }

  async verifyOtp(): Promise<never> {
    throw new ServiceUnavailableException('SMS verification is unavailable');
  }

  async createCheckout(): Promise<never> {
    throw new ServiceUnavailableException('Payments are unavailable');
  }

  async verify(): Promise<never> {
    throw new ServiceUnavailableException('Payments are unavailable');
  }

  isWebhookSignature() {
    return false;
  }

  async refund(): Promise<never> {
    throw new ServiceUnavailableException('Payments are unavailable');
  }

  async explain(): Promise<never> {
    throw new ServiceUnavailableException('The AI tutor is unavailable');
  }


  async sendEmail(): Promise<never> {
    throw new ServiceUnavailableException('Email delivery is unavailable');
  }
}

const ports = [GoogleIdentity, SmsOtp, AiTutorProvider, EmailDelivery];

@Injectable()
class ExpoPushDelivery implements PushDelivery {
  send(messages: PushMessage[]) {
    return sendExpoPush(messages, readEnvironment().EXPO_ACCESS_TOKEN);
  }
}

@Module({
  providers: [
    DisabledIntegrations,
    ...ports.map((port) => ({
      provide: port,
      useExisting: DisabledIntegrations,
    })),
    { provide: PushDelivery, useClass: ExpoPushDelivery },
    {
      provide: PaymentGateway,
      inject: [DisabledIntegrations],
      useFactory: (disabled: DisabledIntegrations) => {
        const key = readEnvironment().PAYSTACK_SECRET_KEY;
        return key ? new PaystackGateway(key) : disabled;
      },
    },
  ],
  exports: [...ports, PaymentGateway, PushDelivery],
})
export class IntegrationsModule {}
