import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { MessageSquare, X, Sparkles, Check, ChevronDown } from 'lucide-react';
import { chatWithInvxtra } from '../services/geminiService';
import { cn } from '../lib/utils';
import { FINANCIAL_CATEGORIES, CategoryName } from '../constants';

interface SMSExtractorProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: (data: { name: string; amount: string; category: CategoryName; subCategory: string; date: string; type: string }) => void;
}

interface ParsedTransaction {
  name: string;
  amount: string;
  category: string;
  subCategory: string;
  date: string;
  type: string;
  confidence: string;
}

export default function SMSExtractor({ isOpen, onClose, onConfirm }: SMSExtractorProps) {
  const [smsText, setSmsText] = useState('');
  const [isParsing, setIsParsing] = useState(false);
  const [parsed, setParsed] = useState<ParsedTransaction | null>(null);
  const [error, setError] = useState('');

  const parseSMS = async () => {
    if (!smsText.trim()) return;
    setIsParsing(true);
    setError('');
    setParsed(null);

    try {
      const systemPrompt = `You are a financial SMS parser for Indian bank transactions.
      Parse the given SMS and extract transaction details.
      
      Categories available:
      - Income: Salary, Freelance, Rent In, Dividends, Other
      - Expenses: Groceries, Dining Out, Fuel, Electricity Bill, Mobile Recharge, Shopping, Healthcare, Entertainment, OTT Subscriptions, Other
      - Investment: FD, RD, Stocks, MF, NPS, Gold, Other
      - Savings: Cash, Savings Accounts, Emergency Fund
      - Debt: House EMI, Car Loan, Personal Loan, Credit Card Debt, Other
      
      Return ONLY a valid JSON object with these fields:
      {
        "name": "merchant or description (short, max 30 chars)",
        "amount": "numeric value as string (positive number only)",
        "category": "Income | Expenses | Investment | Savings | Debt",
        "subCategory": "one of the sub-categories listed above",
        "date": "YYYY-MM-DD (use today if not found)",
        "type": "income | expense | investment | savings | debt",
        "confidence": "high | medium | low"
      }
      
      Today's date: ${new Date().toISOString().split('T')[0]}
      
      Examples of Indian bank SMS patterns:
      - "Rs. 1,500 debited from your SBI account" → expense
      - "INR 50,000 credited to your account" → income
      - "Your HDFC credit card has been used for Rs 2,399" → expense
      - "Payment of Rs 35,200 made towards EMI" → debt/House EMI`;

      const result = await chatWithInvxtra(smsText, [], {}, 'Financial Advisor', []);
      
      // Direct Groq call for JSON parsing
      const Groq = (await import('groq-sdk')).default;
      const groq = new Groq({ apiKey: (process.env as any).GROQ_API_KEY || '', dangerouslyAllowBrowser: true });
      
      const response = await groq.chat.completions.create({
        model: 'llama-3.3-70b-versatile',
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: `Parse this SMS: ${smsText}` }
        ],
        response_format: { type: 'json_object' },
        max_tokens: 300,
      });

      const data = JSON.parse(response.choices[0]?.message?.content || '{}');
      if (data.amount && data.name) {
        setParsed(data);
      } else {
        setError('Could not extract transaction details from this SMS. Please check the text and try again.');
      }
    } catch (err) {
      console.error('SMS parse error:', err);
      setError('Failed to parse SMS. Please ensure your Groq API key is configured.');
    } finally {
      setIsParsing(false);
    }
  };

  const handleConfirm = () => {
    if (!parsed) return;
    onConfirm({
      name: parsed.name,
      amount: parsed.amount,
      category: parsed.category as CategoryName,
      subCategory: parsed.subCategory,
      date: parsed.date || new Date().toISOString().split('T')[0],
      type: parsed.type,
    });
    setSmsText('');
    setParsed(null);
    onClose();
  };

  const sampleSMS = [
    "Rs.1,250.00 debited from A/c XXXXXX1234 on 23-04-26 to Zomato. Avl Bal: Rs.24,500.00",
    "INR 75,000.00 credited to your HDFC Bank A/c XX5678 on 23/04/2026. Ref: SALARY APR26",
    "Payment of Rs 35,200 made successfully towards HDFC Home Loan EMI. Next due: 17-May-26",
    "Your SBI Credit Card ending 4567 is used for Rs.2,399 at AMAZON on 23-04-2026.",
  ];

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/40 backdrop-blur-sm p-4"
          onClick={(e) => e.target === e.currentTarget && onClose()}
        >
          <motion.div
            initial={{ y: 60, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 60, opacity: 0 }}
            transition={{ type: 'spring', damping: 25 }}
            className="bg-white w-full max-w-lg rounded-[28px] shadow-2xl overflow-hidden"
          >
            {/* Header */}
            <div className="bg-gradient-to-r from-indigo-600 to-purple-600 p-6 text-white">
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-white/20 rounded-xl flex items-center justify-center">
                    <MessageSquare size={20} />
                  </div>
                  <div>
                    <h3 className="font-display font-black text-lg">SMS Auto-Import</h3>
                    <p className="text-white/70 text-xs">AI reads your bank SMS & records it</p>
                  </div>
                </div>
                <button onClick={onClose} className="w-8 h-8 bg-white/20 rounded-xl flex items-center justify-center hover:bg-white/30">
                  <X size={16} />
                </button>
              </div>
            </div>

            <div className="p-6 space-y-4 max-h-[70vh] overflow-y-auto">
              {!parsed ? (
                <>
                  <div>
                    <label className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-2 block">
                      Paste Bank SMS Text
                    </label>
                    <textarea
                      value={smsText}
                      onChange={(e) => setSmsText(e.target.value)}
                      placeholder="Paste your bank transaction SMS here..."
                      rows={4}
                      className="w-full px-4 py-3 rounded-xl bg-slate-50 border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 text-sm resize-none"
                    />
                  </div>

                  {/* Sample SMS chips */}
                  <div>
                    <p className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-2">Try a sample</p>
                    <div className="space-y-2">
                      {sampleSMS.map((sms, i) => (
                        <button
                          key={i}
                          onClick={() => setSmsText(sms)}
                          className="w-full text-left text-xs text-slate-600 bg-slate-50 border border-slate-100 rounded-xl px-3 py-2 hover:border-indigo-200 hover:bg-indigo-50 transition-all truncate"
                        >
                          {sms}
                        </button>
                      ))}
                    </div>
                  </div>

                  {error && (
                    <div className="bg-red-50 border border-red-200 rounded-xl p-3 text-xs text-red-700 font-medium">
                      {error}
                    </div>
                  )}

                  <button
                    onClick={parseSMS}
                    disabled={isParsing || !smsText.trim()}
                    className="w-full py-4 bg-indigo-600 text-white font-display font-bold rounded-2xl flex items-center justify-center gap-2 disabled:opacity-50 shadow-lg shadow-indigo-100"
                  >
                    {isParsing ? (
                      <>
                        <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                        AI is reading your SMS...
                      </>
                    ) : (
                      <>
                        <Sparkles size={18} />
                        Extract Transaction with AI
                      </>
                    )}
                  </button>
                </>
              ) : (
                <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-4">
                  {/* Confidence badge */}
                  <div className={cn(
                    "inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold",
                    parsed.confidence === 'high' ? "bg-emerald-50 text-emerald-700" :
                    parsed.confidence === 'medium' ? "bg-amber-50 text-amber-700" : "bg-red-50 text-red-700"
                  )}>
                    <Sparkles size={10} />
                    AI Confidence: {parsed.confidence}
                  </div>

                  <div className="bg-slate-50 rounded-2xl p-4 space-y-3">
                    <ParsedRow label="Description" value={parsed.name} />
                    <ParsedRow label="Amount" value={`₹${parseFloat(parsed.amount).toLocaleString('en-IN')}`} highlight />
                    <ParsedRow label="Type" value={parsed.type} />
                    <ParsedRow label="Category" value={`${parsed.category} / ${parsed.subCategory}`} />
                    <ParsedRow label="Date" value={parsed.date} />
                  </div>

                  <p className="text-xs text-slate-500 text-center">Review and confirm — you can edit after importing</p>

                  <div className="flex gap-3">
                    <button
                      onClick={() => setParsed(null)}
                      className="flex-1 py-3 border border-slate-200 text-slate-600 font-bold rounded-2xl text-sm"
                    >
                      Re-parse
                    </button>
                    <button
                      onClick={handleConfirm}
                      className="flex-1 py-3 bg-indigo-600 text-white font-bold rounded-2xl text-sm flex items-center justify-center gap-2 shadow-lg shadow-indigo-100"
                    >
                      <Check size={16} />
                      Confirm & Import
                    </button>
                  </div>
                </motion.div>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function ParsedRow({ label, value, highlight }: { label: string; value: string; highlight?: boolean }) {
  return (
    <div className="flex items-center justify-between">
      <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">{label}</span>
      <span className={cn("text-sm font-bold", highlight ? "text-indigo-600 text-lg" : "text-slate-900")}>{value}</span>
    </div>
  );
}
