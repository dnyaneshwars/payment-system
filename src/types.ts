export type PaymentMethod =
  | { type: 'card'; cardNumber: string; expMonth: number; expYear: number; cvc: string }
  | { type: 'paypal'; paypalId: string };

export interface ChargeRequest {
  amount: number;
  currency: string;
  description?: string;
  email: string;
  domain?: string;
  paymentMethod: PaymentMethod;
}

export interface FraudEvaluation {
  score: number; // 0 to 1
  reasons: string[];
}

export interface PaymentResult {
  processor: 'stripe' | 'paypal';
  status: 'succeeded' | 'failed';
  transactionId: string;
}

export interface TransactionLogItem {
  id: string;
  timestamp: string; // ISO
  request: ChargeRequest;
  evaluation: FraudEvaluation;
  result: {
    routed: boolean;
    blocked: boolean;
    processor?: PaymentResult['processor'];
    status?: PaymentResult['status'];
    transactionId?: string;
  };
  riskSummary: string;
}




