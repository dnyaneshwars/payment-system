"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.generateRiskSummary = generateRiskSummary;
const axios_1 = __importDefault(require("axios"));
const node_cache_1 = __importDefault(require("node-cache"));
const cache = new node_cache_1.default({ stdTTL: 60 * 60 }); // 1 hour
function buildPrompt(request, evaluation) {
    return [
        'You are a risk analyst for a payments gateway.',
        'Summarize why the transaction should be routed or blocked based on risk score and reasons.',
        `Risk score: ${evaluation.score.toFixed(2)}`,
        `Reasons: ${evaluation.reasons.join('; ') || 'none'}`,
        'Customer email: ' + request.email,
        'Domain: ' + (request.domain || 'n/a'),
        `Amount: ${request.amount} ${request.currency}`,
        'Respond with 1-3 concise sentences for a support agent.',
    ].join('\n');
}
function fallbackSummary(request, evaluation) {
    const disposition = evaluation.score < 0.5 ? 'routed to a processor' : 'blocked for potential fraud';
    const reasons = evaluation.reasons.length ? evaluation.reasons.join('; ') : 'no specific red flags';
    return `Risk score ${evaluation.score.toFixed(2)} — ${disposition}. Key signals: ${reasons}. Customer ${request.email} for ${request.amount} ${request.currency}.`;
}
async function generateRiskSummary(request, evaluation) {
    const prompt = buildPrompt(request, evaluation);
    const key = 'risk:' + Buffer.from(prompt).toString('base64');
    const cached = cache.get(key);
    if (cached)
        return cached;
    const apiKey = process.env.OPENAI_API_KEY;
    if (!apiKey) {
        const text = fallbackSummary(request, evaluation);
        cache.set(key, text);
        return text;
    }
    try {
        const resp = await axios_1.default.post('https://api.openai.com/v1/chat/completions', {
            model: 'gpt-4o-mini',
            messages: [
                { role: 'system', content: 'You are a concise, neutral risk analyst.' },
                { role: 'user', content: prompt },
            ],
            temperature: 0.3,
            max_tokens: 120,
        }, {
            headers: {
                Authorization: `Bearer ${apiKey}`,
                'Content-Type': 'application/json',
            },
            timeout: 8000,
        });
        const text = resp.data?.choices?.[0]?.message?.content?.trim();
        const summary = text || fallbackSummary(request, evaluation);
        cache.set(key, summary);
        return summary;
    }
    catch {
        const text = fallbackSummary(request, evaluation);
        cache.set(key, text);
        return text;
    }
}
