import { Wallet, Account, Transaction } from '../types';
import { db, handleFirestoreError, OperationType } from './firebase';
import { doc, updateDoc, addDoc, collection, increment } from 'firebase/firestore';
import { getMonthlyCommitment } from './utils';

/**
 * Zero-Based Monthly Wallet:
 * - On month rollover: sweep full remaining balance → savings, set wallet balance = 0
 * - User sets a fresh budget at the start of each new month
 * - committed = sum of known recurring expenses for that month
 * - free = user budget - committed
 */
export async function checkAndSweepWallet(
  uid: string,
  wallet: Wallet,
  accounts: Account[],
  transactions: Transaction[]
) {
  if (!wallet.active) return;

  const now = new Date();
  const currentMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;

  // First run — initialize lastSweepMonth without sweeping
  if (!wallet.lastSweepMonth) {
    await updateDoc(doc(db, 'wallets', uid), {
      lastSweepMonth: currentMonth
    });
    return;
  }

  // Month has rolled over → perform sweep
  if (wallet.lastSweepMonth !== currentMonth) {
    const remainingBalance = wallet.balance; // full remaining balance

    try {
      if (remainingBalance > 0) {
        // Find best savings account to sweep into
        const savingsAcc =
          accounts.find(a => a.type === 'savings') ||
          accounts[0];

        if (savingsAcc) {
          // 1. Record sweep as a savings transaction
          await addDoc(collection(db, 'transactions'), {
            uid,
            name: `Monthly Wallet Surplus — ${wallet.lastSweepMonth}`,
            amount: remainingBalance,
            type: 'savings',
            category: 'Savings',
            subCategory: 'Savings Accounts',
            date: now.toISOString().split('T')[0],
            emoji: '🧹',
            isRecurring: false,
            recurrence: 'none',
            linkedAcc: 'wallet',
            targetId: savingsAcc.id,
            createdAt: new Date().toISOString()
          });

          // 2. Credit savings account
          await updateDoc(doc(db, 'accounts', savingsAcc.id), {
            amt: increment(remainingBalance)
          });
        }
      }

      // At the start of a new month, all recurring transactions are considered "unprocessed" 
      // for that month, so we include all of them EXCEPT those that might have literally just processed 
      // right now (if somehow executed before sweep). But sweep happens on rollover, so none should be processed.
      // Still, it is safer to filter them.
      const recurringExpenses = transactions.filter(
        t => t.isRecurring && (t.type === 'expense' || t.type === 'debt') &&
             (!t.lastProcessed || !t.lastProcessed.startsWith(currentMonth))
      );
      
      const newCommitted = Math.round(
        recurringExpenses.reduce(
          (acc, t) => acc + getMonthlyCommitment(Math.abs(t.amount), t.recurrence),
          0
        )
      );

      // 4. Reset wallet to ZERO — user must set new budget for this month
      await updateDoc(doc(db, 'wallets', uid), {
        balance: 0,
        free: 0,
        committed: newCommitted, // pre-fill known upcoming commitments
        topup: 0,
        lastSweepMonth: currentMonth,
        needsBudgetInput: true, // flag to trigger prompt
        // Reset envelope spending counters (keep budgets)
        envelopes: Object.fromEntries(
          Object.entries(wallet.envelopes).map(([key, env]) => [
            key,
            { ...env, spent: 0 }
          ])
        )
      });

      console.log(`✅ Month sweep complete. Swept ₹${remainingBalance} → savings. Wallet reset to ₹0 for ${currentMonth}.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, 'wallets');
    }
  }
}

/**
 * Called when user sets their new monthly budget.
 * Sets wallet balance, calculates free = balance - committed.
 */
export async function setMonthlyWalletBudget(
  uid: string,
  wallet: Wallet,
  newBudget: number,
  transactions: Transaction[]
) {
  const now = new Date();
  const currentMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;

  // Re-compute committed from recurring templates (exclude ones already paid this month)
  const recurringExpenses = transactions.filter(
    t => t.isRecurring && (t.type === 'expense' || t.type === 'debt') &&
         (!t.lastProcessed || !t.lastProcessed.startsWith(currentMonth))
  );
  const committed = Math.round(
    recurringExpenses.reduce(
      (acc, t) => acc + getMonthlyCommitment(Math.abs(t.amount), t.recurrence),
      0
    )
  );

  const free = Math.max(0, newBudget - committed);

  await updateDoc(doc(db, 'wallets', uid), {
    balance: newBudget,
    free,
    committed,
    topup: 0,
    lastSweepMonth: currentMonth,
    needsBudgetInput: false,
  });
}
