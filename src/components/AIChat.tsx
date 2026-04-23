import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Send, Sparkles, User, Bot, Mic, MicOff, LayoutDashboard, Settings2, ShieldCheck, Briefcase, Calculator, ChevronDown } from 'lucide-react';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip, Legend } from 'recharts';
import ReactMarkdown from 'react-markdown';
import { chatWithInvxtra } from '../services/geminiService';
import { cn } from '../lib/utils';
import { useVoiceRecognition } from '../hooks/useVoiceRecognition';
import { useFirebase } from '../lib/FirebaseProvider';

interface AIChatProps {
  userData: any;
}

interface Message {
  role: 'user' | 'ai';
  text: string;
}

export default function AIChat({ userData }: AIChatProps) {
  const { user } = useFirebase();
  const userName = user?.displayName?.split(' ')[0] || 'there';
  
  const formatNW = (amount: number) => {
    if (amount >= 100000) return `₹${(amount / 100000).toFixed(1)}L`;
    return `₹${amount.toLocaleString('en-IN')}`;
  };

  const getInitialGreeting = (data: any, name: string) => {
    const nw = data?.netWorth || 0;
    const income = data?.monthlyIncome || 0;
    const expenses = data?.monthlyExpenses || 0;
    
    if (nw === 0 && income === 0 && expenses === 0) {
      return `👋 Hi ${name}! Welcome to your financial journey. Try adding some transactions and I'll help you analyze them! 😄`;
    }
    
    const savingsRate = income > 0 ? ((income - expenses) / income) * 100 : 0;
    
    if (income > 0 && savingsRate < 20) {
      return `👋 Hi ${name}! Your net worth is ${formatNW(nw)}. Your savings rate is under 20% this month. Want me to suggest where to cut back? 💡`;
    }
    
    return `👋 Hi ${name}! Net worth: ${formatNW(nw)}. Income: ${formatNW(income)} | Spent: ${formatNW(expenses)}. What can I help you with today? 😄`;
  };
  
  const [messages, setMessages] = useState<Message[]>([
    { role: 'ai', text: getInitialGreeting(userData, userName) }
  ]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [persona, setPersona] = useState('Financial Advisor');
  const [priorities, setPriorities] = useState<string[]>(['Savings', 'Tax']);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  
  const { 
    isListening, 
    transcript, 
    startListening, 
    stopListening, 
    browserSupportsSpeechRecognition 
  } = useVoiceRecognition();

  useEffect(() => {
    if (transcript) setInput(transcript);
  }, [transcript]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  const handleSend = async () => {
    if (!input.trim() || isLoading) return;

    const userMsg = input.trim();
    setInput('');
    setMessages(prev => [...prev, { role: 'user', text: userMsg }]);
    setIsLoading(true);

    const history = messages.map(m => ({ role: m.role, text: m.text }));
    const aiRes = await chatWithInvxtra(userMsg, history, userData, persona, priorities);

    setMessages(prev => [...prev, { role: 'ai', text: aiRes || "I'm sorry, I couldn't process that." }]);
    setIsLoading(false);
  };

  const toggleListening = () => {
    if (isListening) stopListening();
    else startListening();
  };

  const chips = [
    { label: '📈 SIP Check', query: 'Check my SIP allocation' },
    { label: '🧾 Tax Tips', query: 'Tax saving tips for me' },
    { label: '💸 Expenses', query: 'Analyse my expenses' },
    { label: '💎 Invest', query: 'Best investments for 2026' },
    { label: '🎯 ₹1 Crore', query: 'How to reach ₹1 Crore faster?' },
    { label: '📊 Net Worth', query: 'How is my net worth growing?' },
  ];

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="bg-white border-b border-indigo-50 px-4 py-3 flex items-center justify-between flex-shrink-0">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-indigo-600 to-purple-600 flex items-center justify-center text-white shadow-lg shadow-indigo-100">
            <Bot size={18} />
          </div>
          <div>
            <h3 className="font-display font-bold text-sm leading-none">invxtra AI</h3>
            <p className="text-[10px] font-bold text-emerald-500 flex items-center gap-1 mt-0.5">
              <span className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-pulse" />
              {persona} · Online
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <motion.button 
            whileTap={{ scale: 0.95 }}
            onClick={() => setShowSettings(!showSettings)}
            className={cn(
              "w-9 h-9 rounded-xl flex items-center justify-center transition-all border",
              showSettings ? "bg-indigo-600 text-white border-indigo-600" : "bg-slate-50 text-slate-400 border-slate-100"
            )}
          >
            <Settings2 size={16} />
          </motion.button>
          <motion.button 
            whileTap={{ scale: 0.95 }}
            onClick={() => window.dispatchEvent(new CustomEvent('setActiveTab', { detail: 'home' }))}
            className="w-9 h-9 bg-slate-50 text-slate-400 rounded-xl flex items-center justify-center border border-slate-100"
          >
            <LayoutDashboard size={16} />
          </motion.button>
        </div>
      </div>

      {/* Settings Panel */}
      <AnimatePresence>
        {showSettings && (
          <motion.div 
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="bg-indigo-50/50 border-b border-indigo-100 overflow-hidden flex-shrink-0"
          >
            <div className="p-4 space-y-3">
              <div>
                <p className="text-[9px] font-black uppercase tracking-widest text-slate-400 mb-2">AI Persona</p>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { id: 'Financial Advisor', icon: <ShieldCheck size={12} />, label: 'Advisor' },
                    { id: 'Tax Expert', icon: <Calculator size={12} />, label: 'Tax Expert' },
                    { id: 'Investment Analyst', icon: <Briefcase size={12} />, label: 'Analyst' },
                  ].map(p => (
                    <button
                      key={p.id}
                      onClick={() => setPersona(p.id)}
                      className={cn(
                        "flex flex-col items-center gap-1 p-2 rounded-xl border transition-all text-[9px] font-black uppercase",
                        persona === p.id ? "bg-indigo-600 border-indigo-600 text-white" : "bg-white border-slate-100 text-slate-500"
                      )}
                    >
                      {p.icon}
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <p className="text-[9px] font-black uppercase tracking-widest text-slate-400 mb-2">Priorities</p>
                <div className="flex flex-wrap gap-1.5">
                  {['Savings', 'Tax', 'Investments', 'Expenses', 'Goals'].map(p => (
                    <button
                      key={p}
                      onClick={() => setPriorities(prev => prev.includes(p) ? prev.filter(i => i !== p) : [...prev, p])}
                      className={cn(
                        "px-2.5 py-1 rounded-lg text-[9px] font-bold transition-all border",
                        priorities.includes(p) ? "bg-indigo-600 text-white border-indigo-600" : "bg-white text-slate-500 border-slate-100"
                      )}
                    >
                      {p}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Messages — scrollable area */}
      <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4 min-h-0" ref={scrollRef}>
        {messages.map((msg, i) => (
          <div key={i} className={cn(
            "flex gap-2.5 max-w-[88%]",
            msg.role === 'user' ? "ml-auto flex-row-reverse" : ""
          )}>
            <div className={cn(
              "w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0 mt-1",
              msg.role === 'user' ? "bg-indigo-100 text-indigo-600" : "bg-purple-100 text-purple-600"
            )}>
              {msg.role === 'user' ? <User size={14} /> : <Sparkles size={14} />}
            </div>
            <div className={cn(
              "px-3 py-2.5 rounded-2xl text-sm leading-relaxed shadow-sm",
              msg.role === 'user' 
                ? "bg-indigo-600 text-white rounded-tr-none" 
                : "bg-white text-slate-800 border border-indigo-50 rounded-tl-none"
            )}>
              {msg.role === 'user' ? (
                <p className="text-sm">{msg.text}</p>
              ) : (
                <GenerativeMessage text={msg.text} />
              )}
            </div>
          </div>
        ))}
        {isLoading && (
          <div className="flex gap-2.5 max-w-[88%]">
            <div className="w-7 h-7 rounded-lg bg-purple-100 text-purple-600 flex items-center justify-center flex-shrink-0 mt-1">
              <Sparkles size={14} />
            </div>
            <div className="bg-white border border-indigo-50 px-4 py-3 rounded-2xl rounded-tl-none shadow-sm flex gap-1 items-center">
              <div className="w-1.5 h-1.5 bg-slate-300 rounded-full animate-bounce [animation-delay:-0.3s]" />
              <div className="w-1.5 h-1.5 bg-slate-300 rounded-full animate-bounce [animation-delay:-0.15s]" />
              <div className="w-1.5 h-1.5 bg-slate-300 rounded-full animate-bounce" />
            </div>
          </div>
        )}
      </div>

      {/* Bottom input — fixed to bottom, doesn't scroll */}
      <div className="flex-shrink-0 bg-white border-t border-indigo-50 px-3 py-3 pb-safe space-y-2">
        {/* Chips row */}
        <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-1">
          {chips.map((chip, i) => (
            <button
              key={i}
              onClick={() => setInput(chip.query)}
              className="px-3 py-1.5 rounded-full bg-indigo-50 text-indigo-600 text-[10px] font-display font-bold whitespace-nowrap border border-indigo-100 hover:bg-indigo-600 hover:text-white transition-all flex-shrink-0"
            >
              {chip.label}
            </button>
          ))}
        </div>
        
        {/* Input row */}
        <div className="flex gap-2 items-center bg-slate-50 rounded-2xl border border-indigo-100 px-3 py-2">
          <input 
            ref={inputRef}
            type="text" 
            placeholder={isListening ? "Listening..." : "Ask anything..."}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleSend()}
            className={cn(
              "flex-1 bg-transparent text-sm focus:outline-none placeholder:text-slate-400",
              isListening && "placeholder:text-red-400"
            )}
          />
          {browserSupportsSpeechRecognition && (
            <button 
              onClick={toggleListening}
              className={cn(
                "w-9 h-9 rounded-xl flex items-center justify-center transition-all flex-shrink-0",
                isListening ? "bg-red-500 text-white animate-pulse" : "bg-white text-slate-400 border border-slate-100"
              )}
            >
              {isListening ? <MicOff size={16} /> : <Mic size={16} />}
            </button>
          )}
          <button 
            onClick={handleSend}
            disabled={!input.trim() || isLoading}
            className="w-9 h-9 rounded-xl bg-indigo-600 text-white flex items-center justify-center shadow-md shadow-indigo-100 disabled:opacity-40 transition-all flex-shrink-0"
          >
            <Send size={16} />
          </button>
        </div>
      </div>
    </div>
  );
}

function PersonaButton({ active, onClick, icon, label }: { active: boolean, onClick: () => void, icon: React.ReactNode, label: string }) {
  return (
    <button
      onClick={onClick}
      className={cn(
        "flex flex-col items-center gap-1.5 p-3 rounded-xl border transition-all",
        active ? "bg-indigo-50 border-indigo-200 text-indigo-600" : "bg-slate-50 border-slate-100 text-slate-400"
      )}
    >
      {icon}
      <span className="text-[9px] font-black uppercase tracking-tighter">{label}</span>
    </button>
  );
}

function GenerativeMessage({ text }: { text: string }) {
  const chartMatch = text.match(/\[PIE_CHART:\s*(\{.*?\})\s*\]/s);
  let cleanText = text;
  let chartData = null;

  if (chartMatch && chartMatch[1]) {
    cleanText = text.replace(chartMatch[0], '');
    try {
      chartData = JSON.parse(chartMatch[1]).data;
    } catch (e) {}
  }

  const COLORS = ['#4F46E5', '#EF4444', '#F59E0B', '#10B981', '#0EA5E9', '#8B5CF6', '#EC4899'];

  return (
    <div className="space-y-3">
      <div className="prose prose-sm prose-slate max-w-none text-sm leading-relaxed">
        <ReactMarkdown>{cleanText}</ReactMarkdown>
      </div>
      {chartData && chartData.length > 0 && (
        <div className="w-full h-48 bg-slate-50 border border-slate-100 rounded-xl p-2">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie data={chartData} cx="50%" cy="50%" innerRadius={40} outerRadius={60} paddingAngle={4} dataKey="value">
                {chartData.map((_: any, index: number) => (
                  <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                ))}
              </Pie>
              <Tooltip contentStyle={{ borderRadius: '12px', border: 'none', fontSize: '11px' }} />
              <Legend verticalAlign="bottom" height={18} wrapperStyle={{ fontSize: '10px', fontWeight: 'bold' }} />
            </PieChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}
