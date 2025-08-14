import { ChargeRequest, PaymentResult } from '../types';

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function chooseProcessor(email: string): PaymentResult['processor'] {
  // Deterministic alternating choice based on email hash
  let hash = 0;
  for (let i = 0; i < email.length; i++) hash = (hash * 31 + email.charCodeAt(i)) | 0;
  return Math.abs(hash) % 2 === 0 ? 'stripe' : 'paypal';
}

export async function processPayment(request: ChargeRequest): Promise<PaymentResult> {
  const processor = chooseProcessor(request.email);
  await delay(50);
  return {
    processor,
    status: 'succeeded',
    transactionId: `${processor}_${Date.now().toString(36)}`,
  };
}




