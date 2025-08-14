"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.evaluateFraud = evaluateFraud;
const fs_1 = __importDefault(require("fs"));
const path_1 = __importDefault(require("path"));
function loadRules() {
    const defaultConfig = {
        largeAmountThreshold: 500,
        weights: {
            largeAmount: 0.35,
            suspiciousDomain: 0.4,
        },
        suspiciousDomains: ['.ru', 'test.com', '.xyz'],
    };
    try {
        const file = path_1.default.join(process.cwd(), 'config', 'fraud-rules.json');
        if (fs_1.default.existsSync(file)) {
            const data = JSON.parse(fs_1.default.readFileSync(file, 'utf8'));
            return { ...defaultConfig, ...data, weights: { ...defaultConfig.weights, ...(data.weights || {}) } };
        }
    }
    catch { }
    return defaultConfig;
}
const rules = loadRules();
function evaluateFraud(request) {
    const reasons = [];
    const baseFromEnv = process.env.FRAUD_BASE_SCORE ? Number(process.env.FRAUD_BASE_SCORE) : undefined;
    const randomBase = Number.isFinite(baseFromEnv)
        ? baseFromEnv
        : Math.random() * 0.3; // 0..0.3
    let score = randomBase;
    if (request.amount >= rules.largeAmountThreshold) {
        score += rules.weights.largeAmount;
        reasons.push(`Amount ${request.amount} >= threshold ${rules.largeAmountThreshold}`);
    }
    const domain = request.domain || (request.email.split('@')[1] || '').toLowerCase();
    if (domain) {
        const isSuspicious = rules.suspiciousDomains.some((suffix) => domain.endsWith(suffix));
        if (isSuspicious) {
            score += rules.weights.suspiciousDomain;
            reasons.push(`Suspicious domain ${domain}`);
        }
    }
    score = Math.max(0, Math.min(1, score));
    return { score, reasons };
}
