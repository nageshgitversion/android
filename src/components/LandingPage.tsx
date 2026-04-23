import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { ShieldCheck, Sparkles, Users, Coffee, ArrowRight, Zap, PieChart, BarChart3, Eye, EyeOff, Mail, Lock, User, AlertCircle, CheckCircle2, X } from 'lucide-react';
import Logo from './Logo';
import { signInWithGoogle, signInWithEmail, signUpWithEmail, resetPassword } from '../lib/firebase';
import { cn } from '../lib/utils';

interface LandingPageProps {
  onLogin: () => void;
}

type AuthMode = 'landing' | 'signin' | 'signup' | 'forgot';

export default function LandingPage({ onLogin }: LandingPageProps) {
  const [authMode, setAuthMode] = useState<AuthMode>('landing');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const resetForm = () => {
    setEmail(''); setPassword(''); setConfirmPassword(''); setDisplayName('');
    setError(''); setSuccess(''); setShowPassword(false);
  };

  const switchMode = (mode: AuthMode) => {
    resetForm();
    setAuthMode(mode);
  };

  const handleGoogleSignIn = async () => {
    setIsLoading(true);
    setError('');
    try {
      await signInWithGoogle();
      onLogin();
    } catch (err: any) {
      setError(err?.message || 'Google sign-in failed. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleEmailSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password) return;
    setIsLoading(true);
    setError('');
    try {
      await signInWithEmail(email, password);
      onLogin();
    } catch (err: any) {
      const msg = err?.code === 'auth/invalid-credential' ? 'Invalid email or password.' :
                  err?.code === 'auth/user-not-found' ? 'No account found with this email.' :
                  err?.code === 'auth/wrong-password' ? 'Incorrect password.' :
                  err?.message || 'Sign-in failed.';
      setError(msg);
    } finally {
      setIsLoading(false);
    }
  };

  const handleEmailSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password || !displayName) return;
    if (password !== confirmPassword) { setError("Passwords don't match."); return; }
    if (password.length < 6) { setError('Password must be at least 6 characters.'); return; }
    setIsLoading(true);
    setError('');
    try {
      await signUpWithEmail(email, password, displayName);
      onLogin();
    } catch (err: any) {
      const msg = err?.code === 'auth/email-already-in-use' ? 'An account with this email already exists.' :
                  err?.code === 'auth/invalid-email' ? 'Please enter a valid email address.' :
                  err?.code === 'auth/weak-password' ? 'Password is too weak. Use at least 6 characters.' :
                  err?.message || 'Sign-up failed.';
      setError(msg);
    } finally {
      setIsLoading(false);
    }
  };

  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email) return;
    setIsLoading(true);
    setError('');
    try {
      await resetPassword(email);
      setSuccess('Password reset link sent! Check your email.');
    } catch (err: any) {
      setError(err?.message || 'Failed to send reset email.');
    } finally {
      setIsLoading(false);
    }
  };

  if (authMode !== 'landing') {
    return (
      <div className="min-h-screen bg-[#060d1a] flex items-center justify-center p-4 relative overflow-hidden">
        {/* Background glow */}
        <div className="absolute top-1/3 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[500px] h-[500px] bg-indigo-600/15 rounded-full blur-[120px] pointer-events-none" />
        <div className="absolute top-1/2 left-1/4 w-[300px] h-[300px] bg-purple-600/10 rounded-full blur-[100px] pointer-events-none" />

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="w-full max-w-sm relative z-10"
        >
          {/* Logo */}
          <div className="text-center mb-8">
            <Logo variant="horizontal" className="h-8 text-white mx-auto mb-2" />
            <p className="text-slate-400 text-sm">
              {authMode === 'signin' ? 'Welcome back' : authMode === 'signup' ? 'Create your account' : 'Reset your password'}
            </p>
          </div>

          <div className="bg-white/5 backdrop-blur-xl border border-white/10 rounded-3xl p-6 shadow-2xl">
            {/* Error/Success */}
            <AnimatePresence>
              {error && (
                <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
                  className="bg-red-500/10 border border-red-500/20 rounded-xl p-3 mb-4 flex items-start gap-2">
                  <AlertCircle size={16} className="text-red-400 mt-0.5 flex-shrink-0" />
                  <p className="text-red-300 text-xs font-medium">{error}</p>
                </motion.div>
              )}
              {success && (
                <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
                  className="bg-emerald-500/10 border border-emerald-500/20 rounded-xl p-3 mb-4 flex items-start gap-2">
                  <CheckCircle2 size={16} className="text-emerald-400 mt-0.5 flex-shrink-0" />
                  <p className="text-emerald-300 text-xs font-medium">{success}</p>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Sign In Form */}
            {authMode === 'signin' && (
              <form onSubmit={handleEmailSignIn} className="space-y-3">
                <AuthInput icon={<Mail size={16} />} type="email" placeholder="Email address" value={email} onChange={setEmail} />
                <AuthInput icon={<Lock size={16} />} type={showPassword ? 'text' : 'password'} placeholder="Password" value={password} onChange={setPassword}
                  suffix={<button type="button" onClick={() => setShowPassword(!showPassword)} className="text-slate-400 hover:text-white">{showPassword ? <EyeOff size={16} /> : <Eye size={16} />}</button>}
                />
                <div className="text-right">
                  <button type="button" onClick={() => switchMode('forgot')} className="text-indigo-400 text-xs hover:text-indigo-300">Forgot password?</button>
                </div>
                <AuthButton isLoading={isLoading} label="Sign In" />
              </form>
            )}

            {/* Sign Up Form */}
            {authMode === 'signup' && (
              <form onSubmit={handleEmailSignUp} className="space-y-3">
                <AuthInput icon={<User size={16} />} type="text" placeholder="Full name" value={displayName} onChange={setDisplayName} />
                <AuthInput icon={<Mail size={16} />} type="email" placeholder="Email address" value={email} onChange={setEmail} />
                <AuthInput icon={<Lock size={16} />} type={showPassword ? 'text' : 'password'} placeholder="Password (min 6 chars)" value={password} onChange={setPassword}
                  suffix={<button type="button" onClick={() => setShowPassword(!showPassword)} className="text-slate-400 hover:text-white">{showPassword ? <EyeOff size={16} /> : <Eye size={16} />}</button>}
                />
                <AuthInput icon={<Lock size={16} />} type="password" placeholder="Confirm password" value={confirmPassword} onChange={setConfirmPassword} />
                <AuthButton isLoading={isLoading} label="Create Account" />
              </form>
            )}

            {/* Forgot Password Form */}
            {authMode === 'forgot' && (
              <form onSubmit={handleForgotPassword} className="space-y-3">
                <AuthInput icon={<Mail size={16} />} type="email" placeholder="Your email address" value={email} onChange={setEmail} />
                <AuthButton isLoading={isLoading} label="Send Reset Link" />
              </form>
            )}

            {authMode !== 'forgot' && (
              <>
                <div className="relative my-4">
                  <div className="absolute inset-0 flex items-center"><div className="w-full border-t border-white/10" /></div>
                  <div className="relative text-center"><span className="bg-transparent px-3 text-slate-500 text-xs">or continue with</span></div>
                </div>

                <button onClick={handleGoogleSignIn} disabled={isLoading}
                  className="w-full flex items-center justify-center gap-3 px-4 py-3 bg-white/10 hover:bg-white/15 border border-white/10 rounded-2xl text-white text-sm font-bold transition-all disabled:opacity-50">
                  <img src="https://www.gstatic.com/firebasejs/ui/2.0.0/images/auth/google.svg" alt="Google" className="w-5 h-5" />
                  Google
                </button>
              </>
            )}

            {/* Switch mode */}
            <div className="text-center mt-4 text-xs text-slate-500">
              {authMode === 'signin' && (
                <>Don't have an account? <button onClick={() => switchMode('signup')} className="text-indigo-400 font-bold hover:text-indigo-300">Sign Up</button></>
              )}
              {authMode === 'signup' && (
                <>Already have an account? <button onClick={() => switchMode('signin')} className="text-indigo-400 font-bold hover:text-indigo-300">Sign In</button></>
              )}
              {authMode === 'forgot' && (
                <button onClick={() => switchMode('signin')} className="text-indigo-400 font-bold hover:text-indigo-300">← Back to Sign In</button>
              )}
            </div>
          </div>

          <button onClick={() => switchMode('landing')} className="mt-4 mx-auto flex items-center gap-1 text-slate-500 text-xs hover:text-slate-300">
            <X size={12} /> Back to home
          </button>
        </motion.div>
      </div>
    );
  }

  // ===== LANDING PAGE =====
  return (
    <div className="min-h-screen bg-[#060d1a] text-slate-300 font-sans overflow-x-hidden selection:bg-indigo-500/30 selection:text-indigo-200">
      {/* Navbar */}
      <nav className="fixed top-0 left-0 right-0 z-50 bg-[#060d1a]/80 backdrop-blur-xl border-b border-white/5">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between">
          <Logo variant="horizontal" className="h-7 text-white" />
          <div className="flex items-center gap-3">
            <button onClick={() => switchMode('signin')} className="px-4 py-2 text-slate-300 text-sm font-bold hover:text-white transition-colors">
              Sign In
            </button>
            <button onClick={() => switchMode('signup')} className="px-5 py-2 bg-white text-[#060d1a] rounded-full font-display font-bold text-sm hover:scale-105 transition-transform">
              Get Started Free
            </button>
          </div>
        </div>
      </nav>

      {/* Hero */}
      <section className="relative pt-36 pb-20 lg:pt-48 lg:pb-28 px-6 overflow-hidden">
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[800px] bg-indigo-600/15 rounded-full blur-[120px] pointer-events-none" />
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[500px] h-[500px] bg-purple-600/15 rounded-full blur-[100px] pointer-events-none translate-x-1/4" />
        
        <div className="max-w-5xl mx-auto relative z-10 text-center">
          <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8 }}>
            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full border border-indigo-500/30 bg-indigo-500/10 text-indigo-300 text-xs font-bold uppercase tracking-widest mb-8">
              <Sparkles size={12} /> Your AI Financial Command Center
            </div>
            
            <h1 className="font-display font-extrabold text-5xl md:text-7xl lg:text-8xl tracking-tighter text-white leading-[1.05] mb-6">
              Take Control of<br />
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-indigo-400 via-purple-400 to-pink-400">
                Your Money.
              </span>
            </h1>
            
            <p className="max-w-2xl mx-auto text-lg md:text-xl text-slate-400 leading-relaxed mb-10">
              No bank logins required. 100% private. Supercharged by AI.
              Track net worth, analyze spending with AI, and grow wealth faster.
            </p>

            {/* CTA Row */}
            <div className="flex flex-col sm:flex-row items-center justify-center gap-4 mb-6">
              <button onClick={() => switchMode('signup')}
                className="w-full sm:w-auto px-8 py-4 bg-white text-[#060d1a] rounded-2xl font-display font-bold text-lg flex items-center justify-center gap-3 hover:scale-105 transition-transform shadow-[0_0_40px_-10px_rgba(255,255,255,0.4)]">
                <img src="https://www.gstatic.com/firebasejs/ui/2.0.0/images/auth/google.svg" alt="" className="w-5 h-5" />
                Start for Free
              </button>
              <button onClick={() => switchMode('signin')}
                className="w-full sm:w-auto px-8 py-4 border border-white/10 text-white rounded-2xl font-display font-bold text-lg hover:bg-white/5 transition-all flex items-center justify-center gap-2">
                Sign In <ArrowRight size={18} />
              </button>
            </div>
            <p className="text-slate-500 text-sm">Free forever · No credit card required</p>
          </motion.div>
        </div>
      </section>

      {/* Stats Row */}
      <section className="py-8 px-6 border-y border-white/5 bg-white/[0.02]">
        <div className="max-w-4xl mx-auto grid grid-cols-3 gap-6 text-center">
          {[
            { value: '₹0', label: 'Bank logins needed' },
            { value: 'AI', label: 'Powered analysis' },
            { value: '100%', label: 'Private & secure' },
          ].map((stat, i) => (
            <div key={i}>
              <p className="font-display font-black text-3xl text-white mb-1">{stat.value}</p>
              <p className="text-slate-500 text-sm">{stat.label}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Feature Grid */}
      <section className="py-24 px-6 relative z-10">
        <div className="max-w-7xl mx-auto">
          <div className="text-center mb-16">
            <p className="text-[10px] font-black uppercase tracking-widest text-indigo-400 mb-3">Everything you need</p>
            <h2 className="font-display font-extrabold text-4xl md:text-5xl text-white">A financial app built for Indians</h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {features.map((f, i) => (
              <motion.div key={i}
                initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }} transition={{ delay: i * 0.06 }}
                className="glass-card p-8 rounded-[32px] border border-white/10 bg-white/[0.04] backdrop-blur-xl relative overflow-hidden group hover:border-white/20 transition-all"
              >
                <div className={`absolute -right-10 -top-10 w-32 h-32 ${f.glow} rounded-full blur-[60px] group-hover:opacity-150 transition-opacity`} />
                <div className={`w-12 h-12 rounded-2xl ${f.bg} flex items-center justify-center mb-5`}>
                  <span className="text-2xl">{f.emoji}</span>
                </div>
                <h3 className="font-display font-bold text-xl text-white mb-3">{f.title}</h3>
                <p className="text-slate-400 leading-relaxed text-sm">{f.desc}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Auth CTA */}
      <section className="py-24 px-6 relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-t from-indigo-900/20 to-transparent" />
        <div className="max-w-2xl mx-auto text-center relative z-10">
          <h2 className="font-display font-extrabold text-4xl md:text-5xl text-white mb-6">Ready to start?</h2>
          <p className="text-slate-400 mb-10">Join thousands of Indians tracking their finances smarter.</p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <button onClick={() => switchMode('signup')}
              className="px-8 py-4 bg-indigo-600 text-white rounded-2xl font-display font-bold text-lg flex items-center justify-center gap-3 hover:bg-indigo-500 hover:scale-105 transition-all shadow-[0_0_40px_-10px_rgba(79,70,229,0.7)]">
              Create Free Account <ArrowRight size={20} />
            </button>
            <button onClick={() => switchMode('signin')}
              className="px-8 py-4 border border-white/10 text-white rounded-2xl font-display font-bold text-lg hover:bg-white/5 transition-all">
              I already have an account
            </button>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="py-8 px-6 border-t border-white/5 text-center text-slate-500 text-sm">
        <Logo variant="appicon" size={24} className="text-indigo-500 opacity-40 mx-auto mb-3" />
        <p>© {new Date().getFullYear()} invxtra. Built for privacy. Powered by AI.</p>
      </footer>
    </div>
  );
}

const features = [
  { emoji: '🤖', title: 'AI Financial Chat', desc: 'Ask invxtra AI anything. Get personalized advice, live stock prices, and interactive charts generated on the fly.', bg: 'bg-indigo-500/10', glow: 'bg-indigo-500/20' },
  { emoji: '📊', title: 'Net Worth Dashboard', desc: 'Track every rupee across wallets, savings, investments, and loans. See your true net worth updated live.', bg: 'bg-purple-500/10', glow: 'bg-purple-500/20' },
  { emoji: '📩', title: 'SMS Auto-Import', desc: 'Paste your bank SMS and AI automatically reads the merchant, amount, and category — record in one tap.', bg: 'bg-emerald-500/10', glow: 'bg-emerald-500/20' },
  { emoji: '🎯', title: 'Budget Envelopes', desc: 'Create digital cash envelopes for Rent, Groceries, Electricity, EMI and more. Never overspend again.', bg: 'bg-amber-500/10', glow: 'bg-amber-500/20' },
  { emoji: '📈', title: 'Investment Tracker', desc: 'Track Stocks, MF SIPs, FDs, RDs, Gold, and NPS. Calculate XIRR returns and live NAV updates.', bg: 'bg-blue-500/10', glow: 'bg-blue-500/20' },
  { emoji: '🧾', title: 'Tax Optimizer', desc: 'Built-in 80C and Section 24 trackers. Know exactly how much more to invest to reduce your tax bill.', bg: 'bg-pink-500/10', glow: 'bg-pink-500/20' },
  { emoji: '☕', title: 'Chai Meter', desc: 'Translate your spending into real Indian equivalents like cutting chais or vada pavs. Feel your money.', bg: 'bg-orange-500/10', glow: 'bg-orange-500/20' },
  { emoji: '🔮', title: 'Future Simulator', desc: 'Run what-if scenarios. See how increasing your SIP by ₹5,000 changes your retirement date.', bg: 'bg-violet-500/10', glow: 'bg-violet-500/20' },
  { emoji: '🛡️', title: 'Zero-Credential Privacy', desc: 'We never ask for your bank passwords. Enter data manually or via SMS — your data is yours alone.', bg: 'bg-teal-500/10', glow: 'bg-teal-500/20' },
];

function AuthInput({ icon, type, placeholder, value, onChange, suffix }: {
  icon: React.ReactNode; type: string; placeholder: string;
  value: string; onChange: (v: string) => void; suffix?: React.ReactNode;
}) {
  return (
    <div className="flex items-center gap-3 bg-white/5 border border-white/10 rounded-xl px-4 py-3 focus-within:border-indigo-500/50 transition-all">
      <span className="text-slate-500 flex-shrink-0">{icon}</span>
      <input
        type={type}
        placeholder={placeholder}
        value={value}
        onChange={e => onChange(e.target.value)}
        required
        className="flex-1 bg-transparent text-white text-sm placeholder:text-slate-600 focus:outline-none"
      />
      {suffix}
    </div>
  );
}

function AuthButton({ isLoading, label }: { isLoading: boolean; label: string }) {
  return (
    <button type="submit" disabled={isLoading}
      className="w-full py-3.5 bg-indigo-600 hover:bg-indigo-500 text-white font-display font-bold rounded-xl transition-all disabled:opacity-50 flex items-center justify-center gap-2">
      {isLoading ? <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : null}
      {label}
    </button>
  );
}
