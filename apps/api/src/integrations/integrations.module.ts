import {
  Injectable,
  Module,
  ServiceUnavailableException,
} from '@nestjs/common';

export abstract class GoogleIdentity {
  abstract verifyGoogleToken(
    token: string,
  ): Promise<{ subject: string; email?: string }>;
}

export abstract class SmsOtp {
  abstract requestOtp(phone: string): Promise<void>;
  abstract verifyOtp(phone: string, code: string): Promise<boolean>;
}

export abstract class PaymentGateway {
  abstract createCheckout(input: {
    reference: string;
    amountMinor: number;
    currency: string;
  }): Promise<{ url: string }>;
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
  abstract sendPush(deviceToken: string, message: string): Promise<void>;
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
    PushDelivery,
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

  async explain(): Promise<never> {
    throw new ServiceUnavailableException('The AI tutor is unavailable');
  }

  async sendPush(): Promise<never> {
    throw new ServiceUnavailableException('Push delivery is unavailable');
  }

  async sendEmail(): Promise<never> {
    throw new ServiceUnavailableException('Email delivery is unavailable');
  }
}

const ports = [
  GoogleIdentity,
  SmsOtp,
  PaymentGateway,
  AiTutorProvider,
  PushDelivery,
  EmailDelivery,
];

@Module({
  providers: [
    DisabledIntegrations,
    ...ports.map((port) => ({
      provide: port,
      useExisting: DisabledIntegrations,
    })),
  ],
  exports: ports,
})
export class IntegrationsModule {}
