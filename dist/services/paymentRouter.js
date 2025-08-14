"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.processPayment = processPayment;
function delay(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
}
function chooseProcessor(email) {
    // Deterministic alternating choice based on email hash
    let hash = 0;
    for (let i = 0; i < email.length; i++)
        hash = (hash * 31 + email.charCodeAt(i)) | 0;
    return Math.abs(hash) % 2 === 0 ? 'stripe' : 'paypal';
}
async function processPayment(request) {
    const processor = chooseProcessor(request.email);
    await delay(50);
    return {
        processor,
        status: 'succeeded',
        transactionId: `${processor}_${Date.now().toString(36)}`,
    };
}
