"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const zod_1 = require("zod");
const transactionStore_1 = require("./store/transactionStore");
const fraudScorer_1 = require("./services/fraudScorer");
const paymentRouter_1 = require("./services/paymentRouter");
const llm_1 = require("./services/llm");
const app = (0, express_1.default)();
app.use(express_1.default.json());
const paymentMethodSchema = zod_1.z.discriminatedUnion('type', [
    zod_1.z.object({
        type: zod_1.z.literal('card'),
        cardNumber: zod_1.z.string().min(12),
        expMonth: zod_1.z.number().int().min(1).max(12),
        expYear: zod_1.z.number().int().min(new Date().getFullYear()),
        cvc: zod_1.z.string().min(3).max(4),
    }),
    zod_1.z.object({ type: zod_1.z.literal('paypal'), paypalId: zod_1.z.string().min(3) }),
]);
const chargeSchema = zod_1.z.object({
    amount: zod_1.z.number().positive(),
    currency: zod_1.z.string().min(3).max(10),
    description: zod_1.z.string().optional(),
    email: zod_1.z.string().email(),
    domain: zod_1.z.string().optional(),
    paymentMethod: paymentMethodSchema,
});
app.post('/charge', async (req, res) => {
    const parse = chargeSchema.safeParse(req.body);
    if (!parse.success) {
        return res.status(400).json({ error: 'Invalid request payload', details: parse.error.flatten() });
    }
    const body = parse.data;
    const evaluation = (0, fraudScorer_1.evaluateFraud)(body);
    const riskSummary = await (0, llm_1.generateRiskSummary)(body, evaluation);
    let logItem;
    if (evaluation.score >= 0.5) {
        logItem = {
            id: 'blocked_' + Date.now().toString(36),
            timestamp: new Date().toISOString(),
            request: body,
            evaluation,
            riskSummary,
            result: { routed: false, blocked: true },
        };
        (0, transactionStore_1.addTransaction)(logItem);
        return res.status(403).json({
            status: 'blocked',
            riskScore: evaluation.score,
            reasons: evaluation.reasons,
            summary: riskSummary,
        });
    }
    try {
        const payment = await (0, paymentRouter_1.processPayment)(body);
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
        (0, transactionStore_1.addTransaction)(logItem);
        return res.json({
            status: 'ok',
            processor: payment.processor,
            transactionId: payment.transactionId,
            riskScore: evaluation.score,
            reasons: evaluation.reasons,
            summary: riskSummary,
        });
    }
    catch (err) {
        return res.status(502).json({ error: 'Processor error' });
    }
});
app.get('/transactions', (req, res) => {
    return res.json({ items: (0, transactionStore_1.getTransactions)() });
});
exports.default = app;
