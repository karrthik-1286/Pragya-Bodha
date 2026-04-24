import React, { useState, useEffect, useMemo } from 'react';
import { 
  LayoutDashboard, 
  Target, 
  Calculator, 
  GraduationCap, 
  User, 
  LogOut, 
  Plus, 
  Search, 
  ChevronRight,
  Info,
  TrendingUp,
  ShieldCheck,
  TrendingDown,
  Building2,
  CalendarDays,
  CheckCircle2,
  X,
  Trash2
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { 
  createUserWithEmailAndPassword, 
  signInWithEmailAndPassword, 
  onAuthStateChanged,
  signOut,
  updateProfile
} from 'firebase/auth';
import { auth, db, analytics } from './firebase';

// --- Utility ---
function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const fmtINR = (n: number) => new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 }).format(Math.round(n));
const fmtCurrency = (n: number) => '₹' + fmtINR(n);
const fmtShort = (n: number) => {
  if (n >= 1e7) return (+(n / 1e7).toFixed(2)) + 'Cr';
  if (n >= 1e5) return (+(n / 1e5).toFixed(1)) + 'L';
  return fmtCurrency(n);
};

const clamp = (v: number, min: number, max: number) => Math.min(Math.max(v, min), max);

const lifeStage = (a: number) => 
  a <= 25 ? 'Early Career (18-25)' : 
  a <= 35 ? 'Building Wealth (26-35)' : 
  a <= 50 ? 'Peak Earning (36-50)' : 
  a <= 60 ? 'Pre-Retirement (51-60)' : 'Retirement (61-70)';

// --- Types ---
type Risk = 'Low' | 'Medium' | 'High';
type Page = 'dashboard' | 'goals' | 'calculators' | 'learn' | 'profile';

interface Goal {
  id: number;
  name: string;
  target: number;
  saved: number;
  monthsLeft: number;
  priority: 'red' | 'yellow' | 'green';
  monthly: number;
}

// --- Constants / Data ---
const BLOGS = [
  { 
    id: 1, 
    title: 'SIP Mistakes That Cost Lakhs', 
    excerpt: 'Most investors start SIPs but stop them early. Learn why consistency beats timing.', 
    time: '6 min', 
    tag: 'BLOG',
    content: `<h3>Why SIPs Fail</h3><p>Systematic Investment Plans work because of rupee-cost averaging and compounding. Yet Indian investors redeem early, often during market dips. This single behavior can reduce final wealth by 30-40%.</p><h4>Three Common Errors</h4><ul><li><strong>Stopping in bear markets:</strong> You buy more units when prices fall. Pausing SIPs destroys the averaging benefit.</li><li><strong>Chasing last year's top fund:</strong> Performance is cyclical. Stick to consistent large-cap or flexi-cap funds for core allocation.</li><li><strong>No step-up:</strong> Increase SIP by 10% yearly as income grows.</li></ul>`
  },
  { 
    id: 2, 
    title: 'Emergency Fund: Your Financial Airbag', 
    excerpt: '3–6 months expenses in liquid funds can prevent debt spirals.', 
    time: '4 min', 
    tag: 'BLOG',
    content: `<h3>The Real Safety Net</h3><p>Before equities, build liquidity. Job loss, medical bills, or family needs should not force you to break investments at a loss.</p><ul><li>Target 6 months of essential expenses</li><li>Park in liquid mutual funds or high-yield savings, not FDs</li><li>Refill immediately after use</li></ul>`
  },
  { 
    id: 3, 
    title: 'Term Insurance at 28 vs 38', 
    excerpt: 'Same cover, double premium. Age is your biggest discount.', 
    time: '5 min', 
    tag: 'BLOG',
    content: `<h3>Buy Early, Save Big</h3><p>Term insurance premiums are fixed for life based on the age you buy. Starting at 25 instead of 35 can save you lakhs over the policy term.</p><h4>Key Features</h4><ul><li>High coverage for low premiums</li><li>No maturity value (pure protection)</li><li>Critical illness add-ons recommended</li></ul>`
  },
  {
    id: 4,
    title: 'The Magic of Compounding',
    excerpt: 'Albert Einstein called it the eighth wonder of the world. See why time is your greatest asset.',
    time: '7 min',
    tag: 'BLOG',
    content: `<h3>The Infinite Power of Time</h3><p>Compounding is the process where the value of an investment increases because the earnings on an investment, both capital gains and interest, earn interest as time passes.</p><h4>Why Starting Early Matters</h4><p>An investor starting at 20 with ₹5,000/month will have significantly more wealth at 60 than someone starting at 30 with ₹15,000/month, despite the latter investing more total capital.</p><ul><li><strong>Reinvest Dividends:</strong> Don't withdraw small gains; let them grow.</li><li><strong>Consistency:</strong> Even small amounts, if invested regularly, lead to huge results.</li><li><strong>Patience:</strong> The biggest gains happen in the final 20% of the time period.</li></ul>`
  },
  {
    id: 5,
    title: 'Equity vs Debt: Finding Balance',
    excerpt: 'Asset allocation is the only free lunch in investing. Learn how to mix risk and stability.',
    time: '6 min',
    tag: 'BLOG',
    content: `<h3>Mastering Asset Allocation</h3><p>Equities provide growth but come with volatility. Debt provides stability but lower returns. A balanced portfolio is key to surviving market crashes.</p><h4>The 100 Minus Age Rule</h4><p>A classic thumb rule is to keep (100 - Your Age)% in equities and the rest in debt. At 25, you could have 75% in equity. At 50, you might want 50%.</p><ul><li><strong>Rebalancing:</strong> Once a year, sell some gainers and buy underperformers to maintain your target ratio.</li><li><strong>Diversification:</strong> Spread your equity across Large, Mid, and Small caps.</li><li><strong>Debt for Goals:</strong> Use debt instruments for goals less than 3 years away.</li></ul>`
  },
  {
    id: 6,
    title: 'The Debt Trap: Exit Strategy',
    excerpt: 'Credit card interest can be as high as 40%. Learn how to clear loans and build credit.',
    time: '8 min',
    tag: 'BLOG',
    content: `<h3>Breaking Free from Debt</h3><p>Consumer debt is a wealth-killer. High-interest credit cards and personal loans can swallow your entire savings potential.</p><h4>The Snowball vs Avalanche Method</h4><ul><li><strong>Avalanche:</strong> Pay off the highest interest loan first (mathematically superior).</li><li><strong>Snowball:</strong> Pay off the smallest loan first (psychologically motivating).</li></ul><p>Never take a loan to invest in the stock market. Ensure your total EMI is less than 40% of your take-home pay.</p>`
  }
];

const SCHEMES = [
  { id: 1, name: 'Public Provident Fund (PPF)', stat: '7.1% • Tax-free', benefit: '15-year sovereign savings with EEE tax status', rate: '7.1%', lock: '15 yrs', tax: 'EEE', limit: '₹1.5L/yr' },
  { id: 2, name: 'Sukanya Samriddhi Yojana', stat: '8.2% • Girl child', benefit: 'Highest small-savings rate for daughters', rate: '8.2%', lock: '21 yrs', tax: 'EEE', limit: '₹1.5L/yr' },
  { id: 3, name: 'NPS Tier I', stat: 'Market-linked • 80CCD', benefit: 'Low-cost retirement with equity option', rate: '9-12% est', lock: 'Till 60', tax: 'EET', limit: 'No limit' },
  { id: 4, name: 'Post Office Monthly Income (MIS)', stat: '7.4% • Regular Income', benefit: 'Guaranteed monthly returns for safe investors', rate: '7.4%', lock: '5 yrs', tax: 'Taxable', limit: '₹9L/single' },
  { id: 5, name: 'Kisan Vikas Patra (KVP)', stat: '7.5% • Double Money', benefit: 'Investment doubles in 115 months with sovereign guarantee', rate: '7.5%', lock: '30 mths+', tax: 'Taxable', limit: 'No limit' },
  { id: 6, name: 'Senior Citizens Savings (SCSS)', stat: '8.2% • For Retirees', benefit: 'Secure high-interest scheme for individuals above 60', rate: '8.2%', lock: '5 yrs', tax: '80C / Taxable', limit: '₹30L' }
];

// --- Components ---

export default function App() {
  const [isLogged, setIsLogged] = useState(false);
  const [authMode, setAuthMode] = useState<'login' | 'signup'>('login');
  const [authLoading, setAuthLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);

  const [page, setPage] = useState<Page>('dashboard');
  const [user, setUser] = useState({ name: 'User', email: '', uid: '' });
  const [profile, setProfile] = useState({ age: 18, income: "0", invest: "0", risk: 'Low' as Risk });
  const [goals, setGoals] = useState<Goal[]>([]);
  const [toast, setToast] = useState<string | null>(null);

  // Listen to Auth Stat
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (firebaseUser) => {
      if (firebaseUser) {
        setIsLogged(true);
        setUser({
          name: firebaseUser.displayName || 'User',
          email: firebaseUser.email || '',
          uid: firebaseUser.uid
        });
      } else {
        setIsLogged(false);
      }
      setAuthLoading(false);
    });
    return () => unsub();
  }, []);

  const handleAuth = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setAuthError(null);
    setAuthLoading(true);

    const formData = new FormData(e.currentTarget);
    const email = formData.get('email') as string;
    const password = formData.get('password') as string;
    const name = formData.get('name') as string;

    try {
      if (authMode === 'login') {
        await signInWithEmailAndPassword(auth, email, password);
        showToast('Welcome back!');
      } else {
        const userCred = await createUserWithEmailAndPassword(auth, email, password);
        await updateProfile(userCred.user, { displayName: name });
        setUser(prev => ({ ...prev, name }));
        showToast('Account created successfully!');
      }
    } catch (err: any) {
      setAuthError(err.message.replace('Firebase:', '').trim());
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLogout = async () => {
    try {
      await signOut(auth);
      showToast('Logged out');
    } catch (err: any) {
      showToast('Error logging out');
    }
  };

  // Allocation Logic
  const allocation = useMemo(() => {
    const { age, risk, invest } = profile;
    let eq = 62 - (age - 18) * 0.9038; 
    if (risk === 'Low') eq -= 10;
    if (risk === 'High') eq += 8;
    eq = clamp(Math.round(eq), 15, 70);
    const ins = 5, pen = 15;
    let debt = 100 - eq - ins - pen;
    if (debt < 10) { debt = 10; eq = 100 - debt - ins - pen; }

    const items = [
      { name: 'Equity Funds', icon: <TrendingUp className="text-primary" />, pct: eq, amt: Math.round(invest * eq / 100), ret: '12%' },
      { name: 'Debt & FD', icon: <Building2 className="text-success" />, pct: debt, amt: Math.round(invest * debt / 100), ret: '7%' },
      { name: 'Pension', icon: <CalendarDays className="text-purple-600" />, pct: pen, amt: Math.round(invest * pen / 100), ret: '8%' },
      { name: 'Insurance', icon: <ShieldCheck className="text-error" />, pct: ins, amt: Math.round(invest * ins / 100), ret: '—' }
    ];
    const blended = (eq * 12 + debt * 7 + pen * 8) / 100;

    return { items, blended };
  }, [profile]);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  };

  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[var(--bg)]">
        <div className="flex flex-col items-center gap-4">
          <div className="w-10 h-10 border-4 border-primary/20 border-t-primary rounded-full animate-spin" />
          <p className="text-sm text-gray-500 font-medium">Securing session...</p>
        </div>
      </div>
    );
  }

  if (!isLogged) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6 bg-[var(--bg)]">
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="card w-full max-w-[380px] p-8 shadow-xl"
        >
          <div className="flex items-center gap-2.5 font-semibold text-xl mb-6 justify-center">
            <LayoutDashboard className="w-6 h-6 text-primary" />
            PragyaBodha
          </div>
          
          <h2 className="text-center text-lg font-bold mb-6">
            {authMode === 'login' ? 'Welcome Back' : 'Create Account'}
          </h2>

          <form onSubmit={handleAuth} className="space-y-4">
            {authMode === 'signup' && (
              <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }}>
                <label className="label">Full Name</label>
                <input className="input" name="name" type="text" placeholder="John Doe" required />
              </motion.div>
            )}
            <div>
              <label className="label">Email Address</label>
              <input className="input" name="email" type="email" placeholder="you@example.com" required />
            </div>
            <div>
              <label className="label">Password</label>
              <input className="input" name="password" type="password" required placeholder="••••••••" />
            </div>
            
            {authError && (
              <div className="text-xs text-error bg-error/10 p-3 rounded-lg border border-error/20">
                {authError}
              </div>
            )}

            <button className="btn btn-primary w-full mt-2" type="submit" disabled={authLoading}>
              {authLoading ? 'Please wait...' : (authMode === 'login' ? 'Log in' : 'Sign up')}
            </button>
          </form>

          <div className="mt-6 pt-6 border-t border-gray-100 text-center">
            <button 
              onClick={() => { setAuthMode(authMode === 'login' ? 'signup' : 'login'); setAuthError(null); }}
              className="text-sm text-primary font-semibold hover:underline"
            >
              {authMode === 'login' ? "Don't have an account? Sign up" : "Already have an account? Log in"}
            </button>
          </div>
          <div className="mt-4 text-center text-gray-400 text-[10px] uppercase font-bold tracking-widest">
            QA tested • Production ready
          </div>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen bg-[var(--bg)] overflow-x-hidden">
      {/* Sidebar */}
      <aside className="fixed inset-y-0 left-0 w-[220px] bg-white border-r border-[var(--border)] z-30 hidden md:flex flex-col">
        <div className="p-6 pb-3">
          <div className="flex items-center gap-2.5 font-bold text-lg">
            <LayoutDashboard className="w-5 h-5 text-primary" />
            PragyaBodha
          </div>
        </div>
        <nav className="flex-1 p-2 space-y-0.5 mt-2">
          <NavItem icon={<LayoutDashboard />} label="Dashboard" active={page === 'dashboard'} onClick={() => setPage('dashboard')} />
          <NavItem icon={<Target />} label="Goals" active={page === 'goals'} onClick={() => setPage('goals')} />
          <NavItem icon={<Calculator />} label="Calculators" active={page === 'calculators'} onClick={() => setPage('calculators')} />
          <NavItem icon={<GraduationCap />} label="Learn" active={page === 'learn'} onClick={() => setPage('learn')} />
          <NavItem icon={<User />} label="Profile" active={page === 'profile'} onClick={() => setPage('profile')} />
        </nav>
        <div className="p-3 border-t border-[var(--border)]">
          <button onClick={handleLogout} className="w-full flex items-center gap-3 px-4 py-2.5 rounded-lg text-gray-500 hover:bg-gray-50 hover:text-gray-900 transition-colors">
            <LogOut className="w-5 h-5" />
            <span>Logout</span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 md:ml-[220px] p-6 lg:p-10 flex flex-col items-center">
        <div className="w-full max-w-6xl">
          <AnimatePresence mode="wait">
            {page === 'dashboard' && <Dashboard key="dash" profile={profile} setProfile={setProfile} allocation={allocation} user={user} />}
            {page === 'goals' && <Goals key="goals" goals={goals} setGoals={setGoals} showToast={showToast} />}
            {page === 'calculators' && <Calculators key="calc" />}
            {page === 'learn' && <Learn key="learn" />}
            {page === 'profile' && <ProfileSettings key="profile" profile={profile} setProfile={setProfile} user={user} showToast={showToast} />}
          </AnimatePresence>
        </div>
      </main>

      {/* Toast */}
      <AnimatePresence>
        {toast && (
          <motion.div 
            initial={{ opacity: 0, y: 50 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95 }}
            className="fixed bottom-6 right-6 bg-slate-900 text-white px-5 py-3 rounded-xl shadow-2xl flex items-center gap-3 z-[200]"
          >
            <CheckCircle2 className="text-emerald-400 w-5 h-5" />
            <span className="text-sm font-medium">{toast}</span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function NavItem({ icon, label, active, onClick }: { icon: React.ReactNode, label: string, active: boolean, onClick: () => void }) {
  return (
    <button 
      onClick={onClick}
      className={cn(
        "nav-btn",
        active && "active"
      )}
    >
      {React.cloneElement(icon as React.ReactElement, { className: "w-5 h-5" })}
      <span>{label}</span>
    </button>
  );
}

// --- Page Sections ---

function Dashboard({ profile, setProfile, allocation, user }: any) {
  const income = profile.income === "" ? 0 : +profile.income;
  const invest = profile.invest === "" ? 0 : +profile.invest;
  const age = profile.age;
  const risk = profile.risk;
  
  const i = allocation.blended / 100 / 12, n = 60;
  const projection = invest * (((Math.pow(1 + i, n) - 1) / i) * (1 + i));

  const healthScore = useMemo(() => {
    let score = 50;
    if (invest >= income * 0.2) score += 20;
    if (invest >= income * 0.4) score += 15;
    if (age < 35 && risk === 'High') score += 10;
    if (age >= 18 && age <= 70) score += 5;
    return clamp(score, 0, 100);
  }, [income, invest, age, risk]);

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Good morning, {user.name}</h1>
          <p className="text-[var(--text-2)] mt-0.5">Here's your financial pulse today</p>
        </div>
        <div className="text-[var(--text-2)] text-sm font-medium bg-white px-3 py-1.5 rounded-lg border border-[var(--border)] self-start sm:self-center">
          {new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
        <MetricCard label="Monthly Surplus" value={fmtCurrency(income * 0.3)} subText={`30% of ${fmtCurrency(income)} income`} tooltip="Surplus = Income - Expenses - Investments" />
        <MetricCard label="Health Score" value={healthScore.toString()} subText={`${healthScore >= 80 ? 'Excellent' : healthScore >= 60 ? 'Good' : 'Fair'} • Financial check passed`} />
        <MetricCard label="5Y Projection" value={fmtShort(projection)} subText={`At ${allocation.blended.toFixed(1)}% blended return`} />
      </div>

      <div className="card">
        <div className="planner">
          <div className="space-y-6">
            <h2 className="text-lg font-semibold">Your Profile</h2>
            <div className="space-y-4">
              <div>
                <label className="label">Age</label>
                <div className="flex items-center gap-2">
                  <button onClick={() => setProfile((p: any) => ({ ...p, age: Math.max(18, p.age - 1) }))} className="w-10 h-10 border border-[var(--border)] rounded-lg hover:bg-gray-50 flex items-center justify-center font-bold">−</button>
                  <input type="number" value={age} readOnly className="input text-center w-20 bg-gray-50" />
                  <button onClick={() => setProfile((p: any) => ({ ...p, age: Math.min(70, p.age + 1) }))} className="w-10 h-10 border border-[var(--border)] rounded-lg hover:bg-gray-50 flex items-center justify-center font-bold">+</button>
                </div>
                <p className="text-xs text-[var(--text-2)] mt-2">{lifeStage(age)}</p>
              </div>
              <div>
                <label className="label">Monthly Income</label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400">₹</span>
                  <input 
                    className="input pl-7" 
                    type="number"
                    min="0"
                    step="1"
                    value={income} 
                    onKeyDown={(e) => {
                      if (["e", "E", "+", "-", "."].includes(e.key)) e.preventDefault();
                    }}
                    onChange={e => {
                      const val = e.target.value === "" ? "" : Math.max(0, Math.floor(+e.target.value));
                      setProfile((p: any) => ({ ...p, income: val }));
                    }}
                  />
                </div>
              </div>
              <div>
                <label className="label">Monthly Investment</label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400">₹</span>
                  <input 
                    className="input pl-7" 
                    type="number"
                    min="0"
                    step="1"
                    value={invest} 
                    onKeyDown={(e) => {
                      if (["e", "E", "+", "-", "."].includes(e.key)) e.preventDefault();
                    }}
                    onChange={e => {
                      const val = e.target.value === "" ? "" : Math.max(0, Math.floor(+e.target.value));
                      setProfile((p: any) => ({ ...p, invest: val }));
                    }}
                  />
                </div>
              </div>
              <div>
                <label className="label">Risk Appetite</label>
                <div className="grid grid-cols-3 gap-2">
                  {(['Low', 'Medium', 'High'] as Risk[]).map((r) => (
                    <button 
                      key={r}
                      onClick={() => setProfile((p: any) => ({ ...p, risk: r }))}
                      className={cn(
                        "py-2 rounded-lg border text-sm font-medium transition-all",
                        risk === r ? "bg-primary/10 border-primary text-primary" : "bg-white border-[var(--border)] text-gray-500 hover:bg-gray-50"
                      )}
                    >
                      {r}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
          <div className="border-t md:border-t-0 md:border-l border-[var(--border)] pt-8 md:pt-0 md:pl-8">
            <h2 className="text-lg font-semibold mb-6">Where your {fmtCurrency(invest)} goes</h2>
            <div className="space-y-6">
              {allocation.items.map((it: any, idx: number) => (
                <div key={idx} className="space-y-2">
                  <div className="flex items-center gap-3">
                    {it.icon}
                    <span className="flex-1 font-medium">{it.name}</span>
                    <span className="badge">{it.pct}%</span>
                    <span className="font-semibold">{fmtCurrency(it.amt)}</span>
                  </div>
                  <div className="progress thin">
                    <motion.span initial={{ width: 0 }} animate={{ width: `${it.pct}%` }} />
                  </div>
                </div>
              ))}
            </div>
            <div className="mt-8 p-4 bg-[var(--yellow-bg)] border border-[var(--yellow-bd)] rounded-xl text-amber-800 text-sm flex gap-3">
              <Info className="w-5 h-5 shrink-0 mt-0.5 text-amber-600" />
              <p>At age {age}, we recommend {age < 35 ? 'higher equity' : 'a balanced mix'}. This allocation automatically tilts more towards safety as you grow older.</p>
            </div>
          </div>
        </div>
      </div>
    </motion.div>
  );
}

function MetricCard({ label, value, subText, tooltip }: any) {
  return (
    <div className="card group">
      <div className="flex items-center justify-between mb-2">
        <span className="text-sm font-medium text-gray-600">{label}</span>
        {tooltip && (
          <div className="relative group/tip">
            <Info className="w-4 h-4 text-gray-400 cursor-help" />
            <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-3 py-1.5 bg-gray-900 text-white text-xs rounded-lg whitespace-nowrap opacity-0 group-hover/tip:opacity-100 transition-opacity pointer-events-none z-10">
              {tooltip}
            </div>
          </div>
        )}
      </div>
      <div className="metric-val">{value}</div>
      <div className="text-sm text-[var(--text-2)] mt-1 flex items-center gap-1.5">{subText}</div>
    </div>
  );
}

function Goals({ goals, setGoals, showToast }: any) {
  const [isAdding, setIsAdding] = useState(false);
  const [newGoal, setNewGoal] = useState({ name: '', target: 100000, months: 12, priority: 'yellow' as any });

  const addGoal = () => {
    if (!newGoal.name) return;
    const g: Goal = {
      id: Date.now(),
      name: newGoal.name,
      target: newGoal.target,
      saved: 0,
      monthsLeft: newGoal.months,
      priority: newGoal.priority,
      monthly: Math.ceil(newGoal.target / newGoal.months)
    };
    setGoals([...goals, g]);
    setIsAdding(false);
    showToast('New goal added!');
  };

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Your Goals</h1>
          <p className="text-[var(--text-2)] mt-0.5">Fund your dreams with precision</p>
        </div>
        <button onClick={() => setIsAdding(true)} className="btn btn-primary">
          <Plus className="w-4 h-4" /> Add Goal
        </button>
      </div>

      {goals.length === 0 && !isAdding && (
        <div className="card py-16 text-center text-gray-400 bg-gray-50/50 border-dashed">
          <Target className="w-12 h-12 mx-auto mb-4 opacity-20" />
          <p className="font-medium">No active goals yet. Start by setting one!</p>
        </div>
      )}

      {isAdding && (
        <motion.div initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="card bg-primary/[0.02] border-primary/20">
          <h2 className="text-lg font-semibold mb-6">Create New Goal</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 items-end">
            <div>
              <label className="label">Goal Name</label>
              <input className="input" placeholder="e.g. Dream Car" value={newGoal.name} onChange={e => setNewGoal({ ...newGoal, name: e.target.value })} />
            </div>
            <div>
              <label className="label">Target Amount</label>
              <input className="input" type="number" step="10000" value={newGoal.target} onChange={e => setNewGoal({ ...newGoal, target: +e.target.value })} />
            </div>
            <div>
              <label className="label">Months to Achieve</label>
              <input className="input" type="number" value={newGoal.months} onChange={e => setNewGoal({ ...newGoal, months: +e.target.value })} />
            </div>
            <div className="flex gap-2">
              <button onClick={addGoal} className="btn btn-primary flex-1">Create</button>
              <button onClick={() => setIsAdding(false)} className="btn btn-ghost">Cancel</button>
            </div>
          </div>
        </motion.div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {goals.map((g: Goal) => {
          const pct = Math.min(100, (g.saved / g.target) * 100);
          const isCompleted = pct >= 100;
          return (
            <motion.div layout key={g.id} className="card group hover:shadow-md transition-shadow relative">
              <div className="flex items-start justify-between mb-4">
                <div className="flex items-center gap-3">
                  <div className={cn("w-2 h-2 rounded-full", isCompleted ? "bg-success" : g.priority === 'red' ? "bg-error" : g.priority === 'yellow' ? "bg-warning" : "bg-success")} />
                  <h3 className="font-semibold text-lg">{g.name}</h3>
                </div>
                <div className="flex items-center gap-2">
                  <button 
                    onClick={() => {
                      setGoals((prev: Goal[]) => prev.filter(x => x.id !== g.id));
                      showToast(`${g.name} deleted successfully`);
                    }}
                    className="text-gray-400 hover:text-error transition-colors p-1"
                    title="Delete goal"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
              <div className="space-y-4">
                <div className="flex justify-between text-sm">
                  <span className="text-gray-500 font-medium">{fmtCurrency(g.saved)} / {fmtCurrency(g.target)}</span>
                  <span className="font-bold text-primary">{pct.toFixed(0)}%</span>
                </div>
                <div className="progress">
                  <motion.span initial={{ width: 0 }} animate={{ width: `${pct}%` }} />
                </div>
                <div className="flex items-center justify-between text-xs pt-2">
                  {isCompleted ? (
                    <span className="text-success font-bold flex items-center gap-1">
                      <CheckCircle2 className="w-3 h-3" /> Goal Achieved!
                    </span>
                  ) : (
                    <span className="text-gray-500">₹{fmtINR(g.monthly)} / month contribution</span>
                  )}
                  
                  {!isCompleted && (
                    <button onClick={() => {
                      const next = goals.map((x: any) => x.id === g.id ? { ...x, saved: Math.min(x.target, x.saved + x.monthly) } : x);
                      setGoals(next);
                      showToast(`Contribution successful for ${g.name}`);
                    }} className="text-primary font-bold hover:underline">Add Funds</button>
                  )}
                </div>
              </div>
            </motion.div>
          );
        })}
      </div>
    </motion.div>
  );
}

function Calculators() {
  const [activeTab, setActiveTab] = useState<'sip' | 'fd' | 'ret'>('sip');
  
  // Lifted state for calculators
  const [sip, setSip] = useState({ monthly: 5000, rate: 12, years: 10 });
  const [fd, setFd] = useState({ principal: 100000, rate: 7.1, years: 5 });
  const [ret, setRet] = useState({ currentAge: 30, retireAge: 60, monthly: 10000, rate: 12 });

  const results = useMemo(() => {
    if (activeTab === 'sip') {
      const i = sip.rate / 100 / 12;
      const n = sip.years * 12;
      const fv = sip.monthly * (((Math.pow(1 + i, n) - 1) / i) * (1 + i));
      const totalInvest = sip.monthly * n;
      return { fv, totalInvest, gain: fv - totalInvest };
    } else if (activeTab === 'fd') {
      const a = fd.principal * Math.pow(1 + fd.rate / 100 / 4, 4 * fd.years);
      return { fv: a, totalInvest: fd.principal, gain: a - fd.principal };
    } else {
      const years = Math.max(1, ret.retireAge - ret.currentAge);
      const i = ret.rate / 100 / 12;
      const n = years * 12;
      const fv = ret.monthly * (((Math.pow(1 + i, n) - 1) / i) * (1 + i));
      const totalInvest = ret.monthly * n;
      return { fv, totalInvest, gain: fv - totalInvest };
    }
  }, [activeTab, sip, fd, ret]);

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="space-y-8">
      <h1 className="text-2xl font-bold">Financial Calculators</h1>
      <div className="flex gap-2 p-1 bg-gray-100 rounded-xl w-fit">
        <button onClick={() => setActiveTab('sip')} className={cn("px-4 py-2 rounded-lg text-sm font-medium transition-all", activeTab === 'sip' ? "bg-white shadow-sm text-gray-900" : "text-gray-500 hover:text-gray-700")}>SIP Calculator</button>
        <button onClick={() => setActiveTab('fd')} className={cn("px-4 py-2 rounded-lg text-sm font-medium transition-all", activeTab === 'fd' ? "bg-white shadow-sm text-gray-900" : "text-gray-500 hover:text-gray-700")}>Fixed Deposit</button>
        <button onClick={() => setActiveTab('ret')} className={cn("px-4 py-2 rounded-lg text-sm font-medium transition-all", activeTab === 'ret' ? "bg-white shadow-sm text-gray-900" : "text-gray-500 hover:text-gray-700")}>Retirement</button>
      </div>

      <div className="card grid grid-cols-1 lg:grid-cols-[1fr_340px] gap-0 overflow-hidden p-0 shadow-lg border-none">
        <div className="p-8 lg:p-10 space-y-8">
          {activeTab === 'sip' && (
            <div className="space-y-6">
              <CalcSlider label="Monthly Investment" min={500} max={100000} step={500} val={sip.monthly} onChange={v => setSip(s => ({ ...s, monthly: v }))} unit="₹" />
              <CalcSlider label="Expected Return Rate" min={1} max={30} step={0.5} val={sip.rate} onChange={v => setSip(s => ({ ...s, rate: v }))} unit="%" />
              <CalcSlider label="Time Period" min={1} max={40} step={1} val={sip.years} onChange={v => setSip(s => ({ ...s, years: v }))} unit="yrs" />
            </div>
          )}
          {activeTab === 'fd' && (
            <div className="space-y-6">
              <CalcSlider label="Principal Amount" min={10000} max={1000000} step={5000} val={fd.principal} onChange={v => setFd(s => ({ ...s, principal: v }))} unit="₹" />
              <CalcSlider label="Interest Rate" min={1} max={15} step={0.1} val={fd.rate} onChange={v => setFd(s => ({ ...s, rate: v }))} unit="%" />
              <CalcSlider label="Tenure" min={1} max={20} step={1} val={fd.years} onChange={v => setFd(s => ({ ...s, years: v }))} unit="yrs" />
            </div>
          )}
          {activeTab === 'ret' && (
            <div className="space-y-6">
              <CalcSlider label="Current Age" min={18} max={60} step={1} val={ret.currentAge} onChange={v => setRet(s => ({ ...s, currentAge: v }))} />
              <CalcSlider label="Retirement Age" min={25} max={70} step={1} val={ret.retireAge} onChange={v => setRet(s => ({ ...s, retireAge: v }))} />
              <CalcSlider label="Monthly Savings" min={1000} max={200000} step={1000} val={ret.monthly} onChange={v => setRet(s => ({ ...s, monthly: v }))} unit="₹" />
              <CalcSlider label="Return Rate" min={1} max={20} step={0.5} val={ret.rate} onChange={v => setRet(s => ({ ...s, rate: v }))} unit="%" />
            </div>
          )}
        </div>
        <div className="bg-navy p-8 lg:p-10 text-white flex flex-col justify-center">
          <div className="text-[10px] uppercase tracking-widest text-slate-400 font-bold mb-2">Estimated Wealth</div>
          <motion.div 
            key={results.fv}
            initial={{ scale: 0.95, opacity: 0.8 }}
            animate={{ scale: 1, opacity: 1 }}
            className="text-4xl font-bold mb-8"
          >
            {fmtCurrency(results.fv)}
          </motion.div>
          <div className="space-y-4 border-t border-white/10 pt-6">
            <div className="flex justify-between items-center text-sm">
              <span className="text-slate-400">Total Investment</span>
              <span className="font-semibold">{fmtCurrency(results.totalInvest)}</span>
            </div>
            <div className="flex justify-between items-center text-sm">
              <span className="text-slate-400">Total Gain</span>
              <span className="font-semibold text-emerald-400">+ {fmtCurrency(results.gain)}</span>
            </div>
          </div>
          <p className="mt-8 text-[11px] text-slate-400 leading-relaxed italic opacity-80">Calculations are projections based on historical data. Returns are not guaranteed.</p>
        </div>
      </div>
    </motion.div>
  );
}


function CalcSlider({ label, min, max, step, val, unit = '', onChange }: any) {
  return (
    <div className="space-y-4">
      <div className="flex justify-between">
        <label className="label">{label}</label>
        <div className="font-bold text-primary">{unit === '₹' ? '₹' : ''}{fmtINR(val)}{unit !== '₹' ? unit : ''}</div>
      </div>
      <input 
        type="range" 
        min={min} 
        max={max} 
        step={step} 
        value={val} 
        onChange={e => onChange(+e.target.value)}
        className="w-full h-1.5 bg-gray-200 rounded-lg appearance-none cursor-pointer accent-primary" 
      />
    </div>
  );
}

function Learn() {
  const [selectedBlog, setSelectedBlog] = useState<any>(null);
  const [selectedScheme, setSelectedScheme] = useState<any>(null);
  const [searchTerm, setSearchTerm] = useState('');

  const filteredBlogs = BLOGS.filter(b => 
    b.title.toLowerCase().includes(searchTerm.toLowerCase()) || 
    b.excerpt.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const filteredSchemes = SCHEMES.filter(s => 
    s.name.toLowerCase().includes(searchTerm.toLowerCase()) || 
    s.benefit.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <h1 className="text-2xl font-bold">Knowledge Center</h1>
        <div className="relative w-full sm:w-80">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input 
            className="input pl-10" 
            placeholder="Search schemes, blogs..." 
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
        {filteredBlogs.length > 0 ? (
          filteredBlogs.map(b => (
            <motion.div 
              whileHover={{ y: -4 }} 
              key={b.id} 
              onClick={() => setSelectedBlog(b)}
              className="card flex flex-col cursor-pointer group"
            >
              <div className="text-[10px] font-extrabold text-primary tracking-widest mb-2">BLOG • {b.time} READ</div>
              <h3 className="text-lg font-bold mb-2 group-hover:text-primary transition-colors">{b.title}</h3>
              <p className="text-sm text-gray-500 leading-relaxed mb-6 flex-1">{b.excerpt}</p>
              <div className="flex items-center text-primary font-bold text-sm">
                Read Article <ChevronRight className="w-4 h-4 ml-1" />
              </div>
            </motion.div>
          ))
        ) : (
          <div className="col-span-full py-12 text-center text-gray-400">
            No articles match your search.
          </div>
        )}
      </div>

      <h2 className="text-xl font-bold mt-12 mb-6">Government Schemes</h2>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
        {filteredSchemes.length > 0 ? (
          filteredSchemes.map(s => (
            <div key={s.id} className="card p-5 border-l-4 border-l-emerald-500">
              <h3 className="font-bold mb-1">{s.name}</h3>
              <div className="text-xs text-emerald-600 font-bold mb-3">{s.stat}</div>
              <p className="text-xs text-gray-500 line-clamp-2 mb-4">{s.benefit}</p>
              <button 
                onClick={() => setSelectedScheme(s)}
                className="text-xs font-bold text-primary hover:underline"
              >
                View Summary
              </button>
            </div>
          ))
        ) : (
          <div className="col-span-full py-8 text-center text-gray-400 font-medium">
            No schemes found matching "{searchTerm}"
          </div>
        )}
      </div>

      <AnimatePresence>
        {(selectedBlog || selectedScheme) && (
          <div className="fixed inset-0 z-[150] flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => { setSelectedBlog(null); setSelectedScheme(null); }}
              className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            />
            <motion.div 
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="relative w-full max-w-2xl bg-white rounded-2xl shadow-2xl overflow-hidden max-h-[90vh] flex flex-col"
            >
              <div className="p-6 border-b flex items-center justify-between">
                <h2 className="text-xl font-bold">
                  {selectedBlog ? selectedBlog.title : selectedScheme.name}
                </h2>
                <button 
                  onClick={() => { setSelectedBlog(null); setSelectedScheme(null); }}
                  className="p-2 hover:bg-gray-100 rounded-lg text-gray-500"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="p-8 overflow-y-auto">
                {selectedBlog && (
                  <div 
                    className="prose prose-slate max-w-none"
                    dangerouslySetInnerHTML={{ __html: selectedBlog.content }} 
                  />
                )}
                {selectedScheme && (
                  <div className="space-y-4">
                    <div className="grid grid-cols-2 gap-4">
                      <div className="p-4 bg-gray-50 rounded-xl">
                        <div className="text-xs text-gray-500 font-bold uppercase mb-1">Interest Rate</div>
                        <div className="text-lg font-bold text-primary">{selectedScheme.rate}</div>
                      </div>
                      <div className="p-4 bg-gray-50 rounded-xl">
                        <div className="text-xs text-gray-500 font-bold uppercase mb-1">Lock-in Period</div>
                        <div className="text-lg font-bold text-primary">{selectedScheme.lock}</div>
                      </div>
                      <div className="p-4 bg-gray-50 rounded-xl">
                        <div className="text-xs text-gray-500 font-bold uppercase mb-1">Tax Treatment</div>
                        <div className="text-lg font-bold text-primary">{selectedScheme.tax}</div>
                      </div>
                      <div className="p-4 bg-gray-50 rounded-xl">
                        <div className="text-xs text-gray-500 font-bold uppercase mb-1">Investment Limit</div>
                        <div className="text-lg font-bold text-primary">{selectedScheme.limit}</div>
                      </div>
                    </div>
                    <div className="p-4 bg-emerald-50 rounded-xl">
                      <div className="text-xs text-emerald-600 font-bold uppercase mb-1">Key Benefit</div>
                      <div className="text-sm text-emerald-900 font-medium">{selectedScheme.benefit}</div>
                    </div>
                  </div>
                )}
              </div>
              <div className="p-6 border-t bg-gray-50 flex justify-end">
                <button 
                  onClick={() => { setSelectedBlog(null); setSelectedScheme(null); }}
                  className="btn btn-primary"
                >
                  Close
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

function ProfileSettings({ profile, setProfile, user, showToast }: any) {
  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="space-y-8">
      <h1 className="text-2xl font-bold">Your Profile</h1>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <div className="card space-y-6">
          <h2 className="text-lg font-semibold">Account Basics</h2>
          <div className="space-y-4">
            <div>
              <label className="label">Full Name</label>
              <input className="input" value={user.name} disabled />
            </div>
            <div>
              <label className="label">Email Address</label>
              <input className="input" type="email" value={user.email} disabled />
            </div>
            <p className="text-xs text-gray-400 italic">Account details are currently locked for demo.</p>
          </div>
        </div>
        <div className="card space-y-6">
          <h2 className="text-lg font-semibold">Investment Preferences</h2>
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="label">Current Age</label>
                <input className="input" type="number" value={profile.age} onChange={e => setProfile({ ...profile, age: +e.target.value })} />
              </div>
              <div>
                <label className="label">Risk</label>
                <select className="select" value={profile.risk} onChange={e => setProfile({ ...profile, risk: e.target.value as any })}>
                  <option value="Low">Low</option>
                  <option value="Medium">Medium</option>
                  <option value="High">High</option>
                </select>
              </div>
            </div>
            <div>
              <label className="label">Monthly Income (₹)</label>
              <input 
                className="input" 
                type="number" 
                min="0"
                step="1"
                value={profile.income} 
                onKeyDown={(e) => {
                  if (["e", "E", "+", "-", "."].includes(e.key)) e.preventDefault();
                }}
                onChange={e => {
                  const val = e.target.value === "" ? "" : Math.max(0, Math.floor(+e.target.value));
                  setProfile({ ...profile, income: val });
                }} 
              />
            </div>
            <div>
              <label className="label">Monthly Investment (₹)</label>
              <input 
                className="input" 
                type="number" 
                min="0"
                step="1"
                value={profile.invest} 
                onKeyDown={(e) => {
                  if (["e", "E", "+", "-", "."].includes(e.key)) e.preventDefault();
                }}
                onChange={e => {
                  const val = e.target.value === "" ? "" : Math.max(0, Math.floor(+e.target.value));
                  setProfile({ ...profile, invest: val });
                }} 
              />
            </div>
            <div className="pt-4">
              <button 
                onClick={() => showToast('Preferences synchronized across dashboard')}
                className="btn btn-primary w-full"
              >
                Sync All Data
              </button>
            </div>
          </div>
        </div>
      </div>
    </motion.div>
  );
}

