import React, { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  LayoutDashboard, 
  ReceiptIndianRupee, 
  PiggyBank, 
  TrendingUp, 
  BarChart3, 
  MessageSquare, 
  Mic, 
  Bell, 
  Plus, 
  Search, 
  ChevronRight,
  Wallet,
  ArrowUpRight,
  ArrowDownRight,
  Sparkles,
  User,
  LogOut,
  Settings as SettingsIcon,
  Menu,
  X,
  Zap
} from 'lucide-react';
import { INITIAL_TRANSACTIONS, INITIAL_HOLDINGS, INITIAL_ACCOUNTS } from './constants';
import { Transaction, Holding, Account, Wallet as WalletType } from './types';
import { formatCurrency, formatCompactNumber, cn } from './lib/utils';
import { getFinancialInsights, chatWithInvxtra } from './services/geminiService';
import { useFirebase } from './lib/FirebaseProvider';
import { processRecurringTransactions } from './lib/recurrence';
import MoneyFlowAnalysis from './components/MoneyFlowAnalysis';
import { checkAndSweepWallet, setMonthlyWalletBudget } from './lib/walletService';
import { signInWithGoogle, logout } from './lib/firebase';

// Components
import Dashboard from './components/Dashboard';
import Transactions from './components/Transactions';
import Vault from './components/Vault';
import Savings from './components/Savings';
import Portfolio from './components/Portfolio';
import Analytics from './components/Analytics';
import Planner from './components/Planner';

import AIChat from './components/AIChat';
import TaxPlanner from './components/TaxPlanner';
import ScenarioSimulator from './components/ScenarioSimulator';
import Profile from './components/Profile';
import Sidebar from './components/Sidebar';
import BottomNav from './components/BottomNav';
import Topbar from './components/Topbar';
import Household from './components/Household';
import LandingPage from './components/LandingPage';
import Modal from './components/Modal';
import Settings from './components/Settings';
import Onboarding from './components/Onboarding';
import Space from './components/Space';
import CashFlow from './components/CashFlow';
import Reports from './components/Reports';
import Insights from './components/Insights';
import Autopilot from './components/Autopilot';
import WalletModal from './components/WalletModal';
import Logo from './components/Logo';
import CommandPalette from './components/CommandPalette';

import FeatureGuide from './components/FeatureGuide';
import SmartSplit from './components/SmartSplit';

export default function App() {
  const { 
    user, 
    loading, 
    transactions, 
    holdings, 
    accounts, 
    wallet,
    familyGoals,
    splits,
    familyMembers
  } = useFirebase();
  const [activeTab, setActiveTab] = useState('home');
  const [moneyFlowRange, setMoneyFlowRange] = useState<any>('This Month');
  const [insights, setInsights] = useState<string[]>([]);
  const [varianceInsights, setVarianceInsights] = useState<any[]>([]);
  const [showVariancePopup, setShowVariancePopup] = useState(false);
  const [hasShownVarianceThisSession, setHasShownVarianceThisSession] = useState(false);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [hasCheckedRecurring, setHasCheckedRecurring] = useState(false);
  const [modalType, setModalType] = useState<string | null>(null);
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [isWalletModalOpen, setIsWalletModalOpen] = useState(false);
  const [isFeatureGuideOpen, setIsFeatureGuideOpen] = useState(false);
  const [chatPos, setChatPos] = useState({ x: 0, y: 0 });
  const [showBudgetPrompt, setShowBudgetPrompt] = useState(false);
  const [budgetInput, setBudgetInput] = useState('');
  const [isSavingBudget, setIsSavingBudget] = useState(false);

  useEffect(() => {
    const handleTabChange = (e: any) => {
      setActiveTab(e.detail.tab || e.detail);
      if (e.detail.payload?.range) {
        setMoneyFlowRange(e.detail.payload.range);
      }
    };
    const handleOpenWallet = () => setIsWalletModalOpen(true);
    const handleOpenFeatureGuide = () => setIsFeatureGuideOpen(true);
    
    window.addEventListener('setActiveTab', handleTabChange);
    window.addEventListener('openWalletModal', handleOpenWallet);
    window.addEventListener('openFeatureGuide', handleOpenFeatureGuide);
    
    return () => {
      window.removeEventListener('setActiveTab', handleTabChange);
      window.removeEventListener('openWalletModal', handleOpenWallet);
      window.removeEventListener('openFeatureGuide', handleOpenFeatureGuide);
    };
  }, []);

  useEffect(() => {
    if (!loading && user && transactions.length === 0 && accounts.length === 0 && !showOnboarding) {
      const hasSeenOnboarding = localStorage.getItem(`wealthos_onboarding_${user.uid}`);
      if (!hasSeenOnboarding) {
        setShowOnboarding(true);
      }
    }
  }, [loading, user, transactions.length, accounts.length]);

  const handleOnboardingComplete = () => {
    if (user) {
      localStorage.setItem(`wealthos_onboarding_${user.uid}`, 'true');
    }
    setShowOnboarding(false);
  };

  useEffect(() => {
    if (!user) return;
    const loadInsights = async () => {
      const now = new Date();
      const currentMonth = now.toISOString().slice(0, 7);
      const lastMonthDate = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      const lastMonth = lastMonthDate.toISOString().slice(0, 7);
      
      const currentMonthTransactions = transactions.filter(t => !t.isRecurring && t.date.startsWith(currentMonth));
      const lastMonthTransactions = transactions.filter(t => !t.isRecurring && t.date.startsWith(lastMonth));
      
      const getCategoryBreakdown = (txs: Transaction[]) => {
        return txs.reduce((acc: any, t) => {
          if (t.type === 'expense') {
            acc[t.category] = (acc[t.category] || 0) + Math.abs(t.amount);
          }
          return acc;
        }, {});
      };

      const data = {
        age: user?.metadata?.creationTime ? Math.floor((Date.now() - new Date(user.metadata.creationTime).getTime()) / (1000 * 60 * 60 * 24 * 365)) + 25 : 30, // Mock age if not available
        netWorth: holdings.reduce((acc, h) => acc + h.current, 0) + accounts.reduce((acc, a) => acc + a.amt, 0),
        currentMonth: {
          income: currentMonthTransactions.filter(t => t.type === 'income').reduce((acc, t) => acc + t.amount, 0),
          expenses: Math.abs(currentMonthTransactions.filter(t => t.type === 'expense').reduce((acc, t) => acc + t.amount, 0)),
          breakdown: getCategoryBreakdown(currentMonthTransactions)
        },
        lastMonth: {
          income: lastMonthTransactions.filter(t => t.type === 'income').reduce((acc, t) => acc + t.amount, 0),
          expenses: Math.abs(lastMonthTransactions.filter(t => t.type === 'expense').reduce((acc, t) => acc + t.amount, 0)),
          breakdown: getCategoryBreakdown(lastMonthTransactions)
        },
        taxSavings80C: 0, // Will be calculated in Dashboard but good to have here too
        goals: familyGoals.map(g => ({ name: g.name, target: g.target, saved: g.saved }))
      };
      
      const res = await getFinancialInsights(data);
      if (Array.isArray(res)) setInsights(res);
    };
    loadInsights();
  }, [user, holdings, transactions]);

  // Smart variance popup — purely client-side, triggers only when meaningful
  useEffect(() => {
    if (!wallet?.envelopes || !user || hasShownVarianceThisSession) return;
    const today = new Date();
    const todayStr = today.toISOString().split('T')[0];
    const dayOfMonth = today.getDate();
    const currentMonth = todayStr.slice(0, 7);

    const insights: any[] = [];

    Object.entries(wallet.envelopes).forEach(([key, env]: [string, any]) => {
      if (!env.budget || env.budget <= 0) return;
      const surplus = env.budget - (env.spent || 0);
      if (surplus <= 500) return; // ignore tiny surpluses

      const surplusPct = (surplus / env.budget) * 100;

      // --- Trigger 1: Month ending (after 25th) with significant surplus ---
      if (dayOfMonth >= 25 && surplusPct >= 40) {
        insights.push({
          id: `month_end_${key}`,
          type: 'month_end',
          envelope: env.name,
          icon: env.icon || '💰',
          surplus,
          surplusPct: Math.round(surplusPct),
          title: `${env.icon || '💰'} ${env.name} — Month-End Surplus`,
          description: `You still have ₹${surplus.toLocaleString('en-IN')} left in your ${env.name} envelope. The month is ending — consider moving this to savings or investments.`,
          cta: 'Move to Savings',
          ctaTab: 'vault',
        });
        return;
      }

      // --- Trigger 2: Idle envelope — no spending in 10+ days and budget > 0 ---
      const envelopeCategoryMap: Record<string, string[]> = {
        food: ['Food Delivery', 'Dining Out', 'Food'],
        groceries: ['Groceries'],
        transport: ['Auto / Cab', 'Fuel', 'Public Transport', 'Transport'],
        electricity: ['Electricity Bill', 'Electricity'],
        mobile: ['Mobile Recharge'],
        entertainment: ['Entertainment', 'OTT Subscriptions'],
        ott: ['OTT Subscriptions', 'OTT & Streaming'],
        fuel: ['Fuel'],
        gym: ['Gym & Fitness'],
        healthcare: ['Healthcare', 'Medicines'],
        medicine: ['Medicines'],
        insurance: ['Insurance Premium', 'Insurance'],
        shopping: ['Shopping'],
        education: ['Education'],
        household: ['Household Supplies', 'Household'],
        kids: ['Kids Expenses'],
        rent: ['Rent Out', 'Rent'],
        internet: ['Internet & WiFi'],
        personalcare: ['Personal Care'],
        delivery: ['Food Delivery'],
        water: ['Water Bill'],
        gas: ['Gas Bill'],
        savings_env: ['Savings'],
        others: ['Other'],
      };

      const matchedCategories = envelopeCategoryMap[key] || [env.name];
      const currentMonthTxs = transactions.filter(t =>
        t.date.startsWith(currentMonth) &&
        !t.isRecurring &&
        matchedCategories.some(cat => t.subCategory?.includes(cat) || t.name?.toLowerCase().includes(key.toLowerCase()))
      );

      if (currentMonthTxs.length === 0 && env.spent === 0) {
        // No spending at all this month — check if it's been 10+ days since month start
        if (dayOfMonth >= 10 && surplusPct >= 70) {
          insights.push({
            id: `idle_${key}`,
            type: 'idle',
            envelope: env.name,
            icon: env.icon || '💰',
            surplus,
            surplusPct: Math.round(surplusPct),
            title: `${env.icon || '💰'} ${env.name} — Sitting Idle`,
            description: `Your ${env.name} envelope has ₹${surplus.toLocaleString('en-IN')} budgeted but nothing spent in ${dayOfMonth} days this month. If you don't need it, sweep it to savings!`,
            cta: 'Sweep to Savings',
            ctaTab: 'vault',
          });
        }
        return;
      }

      // Check last transaction date in this envelope
      if (currentMonthTxs.length > 0) {
        const lastTxDate = currentMonthTxs.map(t => t.date).sort().reverse()[0];
        const daysSinceLast = Math.floor((today.getTime() - new Date(lastTxDate).getTime()) / (1000 * 60 * 60 * 24));
        if (daysSinceLast >= 10 && surplusPct >= 50) {
          insights.push({
            id: `stale_${key}`,
            type: 'idle',
            envelope: env.name,
            icon: env.icon || '💰',
            surplus,
            surplusPct: Math.round(surplusPct),
            title: `${env.icon || '💰'} ${env.name} — No Activity for ${daysSinceLast} Days`,
            description: `You haven't spent on ${env.name} in ${daysSinceLast} days. You have ₹${surplus.toLocaleString('en-IN')} remaining — consider investing the excess.`,
            cta: 'View Investments',
            ctaTab: 'portfolio',
          });
        }
      }
    });

    if (insights.length > 0) {
      setVarianceInsights(insights);
      setShowVariancePopup(true);
      setHasShownVarianceThisSession(true);
    }
  }, [user, wallet, transactions, hasShownVarianceThisSession]);

  useEffect(() => {
    if (!user || transactions.length === 0 || hasCheckedRecurring) return;

    const checkRecurring = async () => {
      setHasCheckedRecurring(true);
      await processRecurringTransactions(user.uid, transactions, accounts, wallet, holdings);
      if (wallet) {
        await checkAndSweepWallet(user.uid, wallet, accounts, transactions);
      }
    };

    checkRecurring();
  }, [user, transactions, hasCheckedRecurring, accounts, wallet]);

  // Detect when wallet needs a new monthly budget (after month rollover)
  useEffect(() => {
    if (wallet?.needsBudgetInput && user && !showBudgetPrompt) {
      setShowBudgetPrompt(true);
      setBudgetInput('');
    }
  }, [wallet?.needsBudgetInput, user]);

  const handleSaveMonthlyBudget = async () => {
    const amount = parseFloat(budgetInput.replace(/,/g, ''));
    if (!amount || amount <= 0 || !user || !wallet) return;
    setIsSavingBudget(true);
    try {
      await setMonthlyWalletBudget(user.uid, wallet, amount, transactions);
      setShowBudgetPrompt(false);
      setBudgetInput('');
    } finally {
      setIsSavingBudget(false);
    }
  };

  // Full net worth = holdings + non-loan accounts + wallet (recalculates on any Firestore update)
  const netWorth = useMemo(() => {
    const holdingVal = holdings.reduce((acc, h) => acc + h.current, 0);
    const accountVal = accounts.filter(a => a.type !== 'loan').reduce((acc, a) => acc + a.amt, 0);
    const loanVal = accounts.filter(a => a.type === 'loan').reduce((acc, a) => acc + a.amt, 0);
    const walletVal = wallet?.balance || 0;
    return holdingVal + accountVal + walletVal - loanVal;
  }, [holdings, accounts, wallet]);
  const monthlyIncome = useMemo(() => 
    transactions.filter(t => !t.isRecurring && t.type === 'income' && t.date.startsWith(new Date().toISOString().slice(0, 7))).reduce((acc, t) => acc + t.amount, 0), 
  [transactions]);
  const monthlyExpenses = useMemo(() => 
    Math.abs(transactions.filter(t => !t.isRecurring && t.type === 'expense' && t.date.startsWith(new Date().toISOString().slice(0, 7))).reduce((acc, t) => acc + t.amount, 0)), 
  [transactions]);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#060d1a] flex items-center justify-center">
        <div className="flex flex-col items-center gap-6">
          <Logo variant="appicon" size={100} className="animate-pulse" />
          <p className="font-display font-bold text-white/60 tracking-widest uppercase text-[10px]">invxtra is loading...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return <LandingPage onLogin={() => {}} />;
  }

  const refreshInsights = async () => {
    const data = {
      netWorth: holdings.reduce((acc, h) => acc + h.current, 0),
      monthlyIncome: transactions
        .filter(t => !t.isRecurring && t.type === 'income')
        .reduce((acc, t) => acc + t.amount, 0),
      monthlyExpenses: Math.abs(
        transactions
          .filter(t => !t.isRecurring && t.type === 'expense')
          .reduce((acc, t) => acc + t.amount, 0)
      ),
    };
    const res = await getFinancialInsights(data, true);
    if (Array.isArray(res)) setInsights(res);
  };

  const renderContent = () => {
    switch (activeTab) {
      case 'home': return <Dashboard transactions={transactions} holdings={holdings} accounts={accounts} insights={insights} wallet={wallet} onRefreshInsights={refreshInsights} onTabChange={setActiveTab} />;
      case 'transactions': return <Transactions transactions={transactions} wallet={wallet} onBack={() => setActiveTab('cashflow')} />;
      case 'vault': return <Vault accounts={accounts} holdings={holdings} wallet={wallet} setActiveTab={setActiveTab} />;
      case 'savings_view': return <Savings accounts={accounts} transactions={transactions} viewGroup="savings" onBack={() => setActiveTab('vault')} />;
      case 'deposits_view': return <Savings accounts={accounts} transactions={transactions} viewGroup="deposits" onBack={() => setActiveTab('vault')} />;
      case 'loans_view': return <Savings accounts={accounts} transactions={transactions} viewGroup="loans" onBack={() => setActiveTab('vault')} />;
      case 'investments_view': return <Savings accounts={accounts} transactions={transactions} viewGroup="investments" onBack={() => setActiveTab('vault')} />;
      case 'savings': return <Savings accounts={accounts} transactions={transactions} />;
      case 'portfolio': return <Portfolio holdings={holdings} allTransactions={transactions} setActiveTab={setActiveTab} onBack={() => setActiveTab('vault')} />;
      case 'analytics': return <Analytics transactions={transactions} holdings={holdings} onBack={() => setActiveTab('insights')} />;
      case 'planner': return <Planner wallet={wallet} familyGoals={familyGoals} transactions={transactions} />;
      case 'taxplanner': return <TaxPlanner holdings={holdings} onBack={() => setActiveTab('insights')} />;
      case 'simulator': return <ScenarioSimulator onBack={() => setActiveTab('insights')} />;
      case 'insights': return <Insights setActiveTab={setActiveTab} />;
      case 'cashflow': return <CashFlow transactions={transactions} setActiveTab={setActiveTab} />;
      case 'autopilot': return <Autopilot transactions={transactions} accounts={accounts} holdings={holdings} onBack={() => setActiveTab('cashflow')} />;
      case 'reports': return <Reports transactions={transactions} onBack={() => setActiveTab('cashflow')} />;
      case 'moneyflow': return <MoneyFlowAnalysis transactions={transactions} initialTimeRange={moneyFlowRange} onBack={() => setActiveTab(moneyFlowRange === 'Yesterday' ? 'home' : 'analytics')} />;
      case 'split': return <SmartSplit onBack={() => setActiveTab('space')} />;
      case 'household': return <Household onBack={() => setActiveTab('space')} />;
      case 'space': return <Space setActiveTab={setActiveTab} />;
      case 'settings': return <Settings />;
      case 'profile': return <Profile />;
      case 'aichat': return <AIChat userData={{ netWorth, monthlyIncome, monthlyExpenses }} />;
      default: return <Dashboard transactions={transactions} holdings={holdings} accounts={accounts} insights={insights} wallet={wallet} onRefreshInsights={refreshInsights} />;
    }
  };

  return (
    <div className="flex min-h-screen bg-bg-main text-slate-900 font-sans">
      {/* Desktop Sidebar */}
      <Sidebar activeTab={activeTab} setActiveTab={setActiveTab} />

      <main className="flex-1 flex flex-col max-w-5xl mx-auto w-full relative">
        <Topbar activeTab={activeTab} setActiveTab={setActiveTab} />
        
        <div className="flex-1 overflow-y-auto no-scrollbar pb-24 md:pb-8 px-4 md:px-6">
          <AnimatePresence mode="wait">
            <motion.div
              key={activeTab}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.2 }}
            >
              {renderContent()}
            </motion.div>
          </AnimatePresence>
        </div>

        {/* Mobile Bottom Nav */}
        <BottomNav activeTab={activeTab} setActiveTab={setActiveTab} />

        {/* Floating Add Transaction Button */}
        <AnimatePresence>
          {activeTab !== 'profile' && (
            <div className="fixed bottom-24 right-6 md:bottom-10 md:right-10 z-50">
              <motion.div
                initial={{ scale: 0, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0, opacity: 0 }}
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
              >
                <button
                  onClick={() => {
                    setActiveTab('transactions');
                    setTimeout(() => {
                      window.dispatchEvent(new CustomEvent('openAddTransactionModal'));
                    }, 50);
                  }}
                  className="w-14 h-14 bg-indigo-600 text-white rounded-full shadow-lg shadow-indigo-200 flex items-center justify-center group"
                >
                  <Plus size={28} className="group-hover:rotate-90 transition-transform duration-300" />
                </button>
              </motion.div>
            </div>
          )}
        </AnimatePresence>
      </main>

      {showOnboarding && <Onboarding onComplete={handleOnboardingComplete} />}

      <Modal 
        isOpen={isWalletModalOpen} 
        onClose={() => setIsWalletModalOpen(false)} 
        title={wallet && wallet.active ? "Manage Wallet" : "Setup Your Wallet"}
      >
        <WalletModal 
          isOpen={isWalletModalOpen} 
          onClose={() => setIsWalletModalOpen(false)} 
          wallet={wallet} 
        />
      </Modal>

      {/* Monthly Budget Prompt — shown when wallet is reset at month start */}
      <AnimatePresence>
        {showBudgetPrompt && (
          <div className="fixed inset-0 z-[110] flex items-end sm:items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-slate-900/70 backdrop-blur-md"
            />
            <motion.div
              initial={{ y: 40, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 40, opacity: 0 }}
              className="relative bg-white w-full max-w-sm rounded-[28px] overflow-hidden shadow-2xl"
            >
              {/* Header */}
              <div className="bg-gradient-to-br from-indigo-600 to-purple-600 p-6 text-white text-center">
                <div className="text-4xl mb-3">💼</div>
                <h2 className="font-display font-black text-xl">New Month, Fresh Budget!</h2>
                <p className="text-indigo-100 text-xs mt-1">
                  {new Date().toLocaleString('default', { month: 'long', year: 'numeric' })}
                </p>
              </div>

              <div className="p-6 space-y-5">
                {/* Committed preview */}
                {wallet && wallet.committed > 0 && (
                  <div className="bg-amber-50 border border-amber-100 rounded-2xl p-3 text-center">
                    <p className="text-[10px] font-black uppercase tracking-widest text-amber-600 mb-1">Known Recurring Commitments</p>
                    <p className="font-display font-black text-2xl text-amber-700">
                      ₹{wallet.committed.toLocaleString('en-IN')}
                    </p>
                    <p className="text-[10px] text-amber-500 mt-0.5">Will be auto-reserved from your budget</p>
                  </div>
                )}

                <div>
                  <label className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-2 block">
                    How much is your budget for this month?
                  </label>
                  <div className="relative">
                    <span className="absolute left-4 top-1/2 -translate-y-1/2 font-black text-slate-400 text-lg">₹</span>
                    <input
                      type="number"
                      value={budgetInput}
                      onChange={e => setBudgetInput(e.target.value)}
                      onKeyDown={e => e.key === 'Enter' && handleSaveMonthlyBudget()}
                      placeholder="50000"
                      className="w-full pl-9 pr-4 py-4 rounded-2xl bg-slate-50 border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 font-display font-black text-xl text-slate-900"
                      autoFocus
                    />
                  </div>
                  {budgetInput && wallet?.committed > 0 && parseFloat(budgetInput) > 0 && (
                    <p className="text-xs text-indigo-600 font-bold mt-2 text-center">
                      Free to spend: ₹{Math.max(0, parseFloat(budgetInput) - wallet.committed).toLocaleString('en-IN')}
                    </p>
                  )}
                </div>

                <button
                  onClick={handleSaveMonthlyBudget}
                  disabled={!budgetInput || parseFloat(budgetInput) <= 0 || isSavingBudget}
                  className="w-full py-4 bg-indigo-600 text-white font-display font-black rounded-2xl disabled:opacity-50 shadow-lg shadow-indigo-100 flex items-center justify-center gap-2"
                >
                  {isSavingBudget ? (
                    <><div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> Setting budget...</>
                  ) : (
                    <>✅ Set Budget &amp; Start Month</>
                  )}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <Modal
        isOpen={isFeatureGuideOpen}
        onClose={() => setIsFeatureGuideOpen(false)}
        title="App Features & Capabilities"
      >
        <FeatureGuide />
      </Modal>

      {/* Desktop Right Panel (Optional/Conditional) */}
      <aside className="hidden xl:flex w-80 flex-col p-6 gap-6 sticky top-0 h-screen overflow-y-auto border-l border-indigo-100 bg-white/50 backdrop-blur-sm">
        <div className="glass-card p-5 rounded-xl">
          <h3 className="font-display font-bold text-sm mb-4">🎯 Goals Progress</h3>
          {familyGoals.length > 0 ? familyGoals.slice(0, 3).map(goal => (
            <GoalItem 
              key={goal.id}
              label={goal.name} 
              progress={goal.target > 0 ? Math.round((goal.saved / goal.target) * 100) : 0} 
              color="bg-indigo-500" 
            />
          )) : (
            <p className="text-[10px] text-slate-400 font-medium text-center py-4">No goals set up</p>
          )}
        </div>

        <div className="glass-card p-5 rounded-xl">
          <h3 className="font-display font-bold text-sm mb-4 text-purple-600 flex items-center gap-2">
            <Sparkles size={16} /> AI Tip of the Day
          </h3>
          <p className="text-xs leading-relaxed text-slate-600 bg-purple-50 p-3 rounded-lg border border-purple-100">
            Investing ₹5,000/month in a Nifty 50 index fund for 20 years at 12% CAGR grows to <strong>₹49.9 Lakhs</strong>! 🚀
          </p>
        </div>
      </aside>

      <CommandPalette />
      
      {/* Smart Envelope Variance Popup */}
      <AnimatePresence>
        {showVariancePopup && varianceInsights.length > 0 && (
          <div className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowVariancePopup(false)}
              className="absolute inset-0 bg-slate-900/60 backdrop-blur-md" 
            />
            <motion.div 
              initial={{ scale: 0.95, opacity: 0, y: 30 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.95, opacity: 0, y: 30 }}
              className="relative bg-white w-full max-w-md rounded-[32px] overflow-hidden shadow-2xl border border-indigo-100"
            >
              {/* Header */}
              <div className={`p-6 text-white relative ${varianceInsights[0]?.type === 'month_end' ? 'bg-amber-500' : 'bg-indigo-600'}`}>
                <button 
                  onClick={() => setShowVariancePopup(false)}
                  className="absolute top-5 right-5 text-white/70 hover:text-white"
                >
                  <X size={20} />
                </button>
                <div className="w-12 h-12 rounded-2xl bg-white/20 flex items-center justify-center text-2xl mb-4">
                  {varianceInsights[0]?.type === 'month_end' ? '📅' : '💤'}
                </div>
                <h2 className="text-xl font-display font-black leading-tight">
                  {varianceInsights[0]?.type === 'month_end' ? 'Month-End Budget Alert' : 'Idle Envelope Detected'}
                </h2>
                <p className="text-white/70 text-xs mt-1">
                  {varianceInsights.length} envelope{varianceInsights.length > 1 ? 's' : ''} need{varianceInsights.length === 1 ? 's' : ''} your attention
                </p>
              </div>
              
              <div className="p-5 space-y-3 max-h-[55vh] overflow-y-auto no-scrollbar">
                {varianceInsights.map((insight) => (
                  <div key={insight.id} className="bg-slate-50 border border-slate-100 p-4 rounded-2xl">
                    <div className="flex justify-between items-start mb-2">
                      <h3 className="font-display font-black text-sm text-slate-900 flex-1 pr-2">{insight.title}</h3>
                      <span className={`text-[10px] font-black px-2 py-0.5 rounded-lg whitespace-nowrap ${
                        insight.type === 'month_end' ? 'bg-amber-50 text-amber-700' : 'bg-indigo-50 text-indigo-700'
                      }`}>
                        ₹{insight.surplus.toLocaleString('en-IN')} left
                      </span>
                    </div>
                    <p className="text-slate-500 text-xs leading-relaxed mb-3">{insight.description}</p>
                    <button 
                      onClick={() => {
                        setShowVariancePopup(false);
                        setActiveTab(insight.ctaTab || 'vault');
                      }}
                      className={`w-full py-2.5 rounded-xl text-white text-xs font-bold flex items-center justify-center gap-1.5 ${
                        insight.type === 'month_end' ? 'bg-amber-500 hover:bg-amber-600' : 'bg-indigo-600 hover:bg-indigo-700'
                      }`}
                    >
                      <Zap size={13} className="text-white/80" /> {insight.cta}
                    </button>
                  </div>
                ))}
              </div>
              
              <div className="p-4 bg-slate-50/50 border-t border-slate-100 flex justify-center">
                <button 
                  onClick={() => setShowVariancePopup(false)}
                  className="text-xs font-black text-slate-400 uppercase tracking-[0.2em] hover:text-slate-600"
                >
                  Remind me later
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>


      {/* Modals would be handled here */}
    </div>
  );
}

function GoalItem({ label, progress, color }: { label: string, progress: number, color: string }) {
  return (
    <div className="mb-4 last:mb-0">
      <div className="flex justify-between text-xs font-bold mb-1.5">
        <span>{label}</span>
        <span className={cn("text-emerald-600")}>{progress}%</span>
      </div>
      <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
        <motion.div 
          initial={{ width: 0 }}
          animate={{ width: `${progress}%` }}
          className={cn("h-full rounded-full", color)}
        />
      </div>
    </div>
  );
}
