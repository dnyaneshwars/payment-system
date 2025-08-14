import express from 'express';
import { z } from 'zod';
import { addTransaction, getTransactions } from './store/transactionStore';
import { evaluateFraud } from './services/fraudScorer';
import { processPayment } from './services/paymentRouter';
import { generateRiskSummary } from './services/llm';
import { ChargeRequest, TransactionLogItem } from './types';

const app = express();
app.use(express.json());

const paymentMethodSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('card'),
    cardNumber: z.string().min(12),
    expMonth: z.number().int().min(1).max(12),
    expYear: z.number().int().min(new Date().getFullYear()),
    cvc: z.string().min(3).max(4),
  }),
  z.object({ type: z.literal('paypal'), paypalId: z.string().min(3) }),
]);

const chargeSchema = z.object({
  amount: z.number().positive(),
  currency: z.string().min(3).max(10),
  description: z.string().optional(),
  email: z.string().email(),
  domain: z.string().optional(),
  paymentMethod: paymentMethodSchema,
});

app.post('/charge', async (req, res) => {
  const parse = chargeSchema.safeParse(req.body);
  if (!parse.success) {
    return res.status(400).json({ error: 'Invalid request payload', details: parse.error.flatten() });
  }
  const body = parse.data as ChargeRequest;

  const evaluation = evaluateFraud(body);
  const riskSummary = await generateRiskSummary(body, evaluation);

  let logItem: TransactionLogItem;
  if (evaluation.score >= 0.5) {
    logItem = {
      id: 'blocked_' + Date.now().toString(36),
      timestamp: new Date().toISOString(),
      request: body,
      evaluation,
      riskSummary,
      result: { routed: false, blocked: true },
    };
    addTransaction(logItem);
    return res.status(403).json({
      status: 'blocked',
      riskScore: evaluation.score,
      reasons: evaluation.reasons,
      summary: riskSummary,
    });
  }

  try {
    const payment = await processPayment(body);
    logItem = {
      id: payment.transactionId,
      timestamp: new Date().toISOString(),
      request: body,
      evaluation,
      riskSummary,
      result: {
        routed: true,
        blocked: false,
        processor: payment.processor,
        status: payment.status,
        transactionId: payment.transactionId,
      },
    };
    addTransaction(logItem);
    return res.json({
      status: 'ok',
      processor: payment.processor,
      transactionId: payment.transactionId,
      riskScore: evaluation.score,
      reasons: evaluation.reasons,
      summary: riskSummary,
    });
  } catch (err) {
    return res.status(502).json({ error: 'Processor error' });
  }
});

app.get('/transactions', (req, res) => {
  return res.json({ items: getTransactions() });
});

export default app;




