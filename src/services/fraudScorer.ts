import fs from 'fs';
import path from 'path';
import { ChargeRequest, FraudEvaluation } from '../types';

interface FraudRulesConfig {
  largeAmountThreshold: number;
  weights: {
    largeAmount: number;
    suspiciousDomain: number;
  };
  suspiciousDomains: string[]; // suffix matches
}

function loadRules(): FraudRulesConfig {
  const defaultConfig: FraudRulesConfig = {
    largeAmountThreshold: 500,
    weights: {
      largeAmount: 0.35,
      suspiciousDomain: 0.4,
    },
    suspiciousDomains: ['.ru', 'test.com', '.xyz'],
  };
  try {
    const file = path.join(process.cwd(), 'config', 'fraud-rules.json');
    if (fs.existsSync(file)) {
      const data = JSON.parse(fs.readFileSync(file, 'utf8')) as Partial<FraudRulesConfig>;
      return { ...defaultConfig, ...data, weights: { ...defaultConfig.weights, ...(data.weights || {}) } };
    }
  } catch {}
  return defaultConfig;
}

const rules = loadRules();

export function evaluateFraud(request: ChargeRequest): FraudEvaluation {
  const reasons: string[] = [];

  const baseFromEnv = process.env.FRAUD_BASE_SCORE ? Number(process.env.FRAUD_BASE_SCORE) : undefined;
  const randomBase = Number.isFinite(baseFromEnv as number)
    ? (baseFromEnv as number)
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




