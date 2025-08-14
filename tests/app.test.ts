import request from 'supertest';
import app from '../src/app';

describe('Mini Payment Gateway', () => {
  const goodPayload = {
    amount: 25,
    currency: 'USD',
    email: 'alice@example.com',
    domain: 'example.com',
    paymentMethod: { type: 'card', cardNumber: '4242424242424242', expMonth: 12, expYear: 2099, cvc: '123' },
  };

  beforeAll(() => {
    process.env.FRAUD_BASE_SCORE = '0.1';
  });

  it('validates payload', async () => {
    const res = await request(app).post('/charge').send({});
    expect(res.status).toBe(400);
    expect(res.body.error).toBeDefined();
  });

  it('routes low-risk payments to a processor', async () => {
    const res = await request(app).post('/charge').send(goodPayload);
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
    expect(['stripe', 'paypal']).toContain(res.body.processor);
    expect(res.body.transactionId).toBeDefined();
    expect(res.body.summary).toBeDefined();
  });

  it('blocks high-risk payments (suspicious domain)', async () => {
    const bad = { ...goodPayload, domain: 'fraud.ru' };
    const res = await request(app).post('/charge').send(bad);
    expect(res.status).toBe(403);
    expect(res.body.status).toBe('blocked');
    expect(res.body.summary).toBeDefined();
  });

  it('blocks high-risk payments (large amount)', async () => {
    const bad = { ...goodPayload, amount: 2000 };
    const res = await request(app).post('/charge').send(bad);
    expect(res.status).toBe(403);
  });

  it('lists transactions', async () => {
    const res = await request(app).get('/transactions');
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.items)).toBe(true);
    // should contain at least our earlier attempts
    expect(res.body.items.length).toBeGreaterThanOrEqual(3);
  });
});




