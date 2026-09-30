import type { PaymentMethod, PaymentProvider as ProviderName } from '@prisma/client';
import { generateToken } from '../../lib/crypto.js';

export interface ChargeRequest {
  paymentId: string;
  amount: number;
  currency: string;
  method: PaymentMethod;
  /** Demo-only flag used to exercise the decline path. */
  simulateFailure?: boolean;
}

export interface ChargeResult {
  status: 'SUCCEEDED' | 'FAILED' | 'PENDING';
  providerRef: string | null;
  failureReason?: string;
}

/**
 * Payment boundary. Checkout never talks to a processor directly — it goes
 * through this interface, so Stripe / PayMongo / Xendit can be added by
 * implementing `charge` (and a webhook route that updates Payment.status).
 */
export interface PaymentGateway {
  readonly provider: ProviderName;
  charge(req: ChargeRequest): Promise<ChargeResult>;
}

/**
 * SIMULATED card payments for the portfolio build. No money moves and no
 * external processor is contacted. Refs are prefixed `mock_` to make that obvious.
 */
class MockCardGateway implements PaymentGateway {
  readonly provider = 'MOCK' as const;
  async charge(req: ChargeRequest): Promise<ChargeResult> {
    await new Promise((r) => setTimeout(r, 150)); // emulate network latency
    if (req.simulateFailure) {
      return { status: 'FAILED', providerRef: null, failureReason: 'Card declined (simulated).' };
    }
    return { status: 'SUCCEEDED', providerRef: `mock_pay_${generateToken(9)}` };
  }
}

/** Cash on delivery: nothing to charge now; the seller collects on delivery. */
class CashOnDeliveryGateway implements PaymentGateway {
  readonly provider = 'MANUAL' as const;
  async charge(): Promise<ChargeResult> {
    return { status: 'PENDING', providerRef: null };
  }
}

const gateways: Record<PaymentMethod, PaymentGateway> = {
  MOCK_CARD: new MockCardGateway(),
  CASH_ON_DELIVERY: new CashOnDeliveryGateway(),
};

export const gatewayFor = (method: PaymentMethod) => gateways[method];
