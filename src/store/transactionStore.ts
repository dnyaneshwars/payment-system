import { TransactionLogItem } from '../types';

const transactions: TransactionLogItem[] = [];

export function addTransaction(item: TransactionLogItem): void {
  transactions.push(item);
}

export function getTransactions(): TransactionLogItem[] {
  return [...transactions].sort((a, b) => a.timestamp.localeCompare(b.timestamp));
}




