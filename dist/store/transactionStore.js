"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.addTransaction = addTransaction;
exports.getTransactions = getTransactions;
const transactions = [];
function addTransaction(item) {
    transactions.push(item);
}
function getTransactions() {
    return [...transactions].sort((a, b) => a.timestamp.localeCompare(b.timestamp));
}
