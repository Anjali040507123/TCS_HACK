import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Shield, Sparkles, AlertCircle, ArrowRight } from 'lucide-react';

export const Login: React.FC = () => {
  const { login, demoLogin, register } = useAuth();
  const [isRegister, setIsRegister] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password) {
      setError('Please fill in all fields');
      return;
    }
    setError(null);
    setLoading(true);
    try {
      await login(email, password);
      const userStr = localStorage.getItem('user');
      if (userStr) {
        const u = JSON.parse(userStr);
        redirectByRole(u.role);
      }
    } catch (err: any) {
      setError(err.message || 'Login failed. Please check your credentials.');
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name || !email || !phone || !password || !confirmPassword) {
      setError('Please fill in all fields');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match');
      return;
    }
    setError(null);
    setLoading(true);
    try {
      await register(name, email, phone, password);
      const userStr = localStorage.getItem('user');
      if (userStr) {
        const u = JSON.parse(userStr);
        redirectByRole(u.role);
      }
    } catch (err: any) {
      setError(err.message || 'Registration failed. Please check your details.');
    } finally {
      setLoading(false);
    }
  };

  const handleDemoLogin = async (role: string) => {
    setError(null);
    setLoading(true);
    try {
      await demoLogin(role);
      const userStr = localStorage.getItem('user');
      if (userStr) {
        const u = JSON.parse(userStr);
        redirectByRole(u.role);
      }
    } catch (err: any) {
      setError(err.message || 'Demo login failed.');
    } finally {
      setLoading(false);
    }
  };

  const redirectByRole = (role: string) => {
    if (role === 'customer') navigate('/customer');
    else if (role === 'employee') navigate('/employee');
    else if (role === 'branch_manager') navigate('/manager');
    else if (role === 'admin') navigate('/admin');
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-center items-center p-4 selection:bg-blue-500/20 selection:text-blue-600">
      <div className="w-full max-w-md bg-white border border-slate-200 rounded-xl shadow-md p-8 relative z-10">
        
        {/* LOGO */}
        <div className="flex flex-col items-center mb-6">
          <div className="w-12 h-12 rounded-lg bg-blue-600 flex items-center justify-center font-bold text-white text-xl mb-3 shadow-sm">
            E
          </div>
          <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight flex items-center uppercase">
            EASE
          </h1>
          <p className="text-[11px] font-semibold text-slate-700 mt-1 text-center max-w-xs">
            Efficient Allocation & Service Experience
          </p>
          <p className="text-[10px] text-slate-500 mt-0.5 text-center max-w-xs italic">
            Connecting People to Seamless Banking
          </p>
        </div>

        {/* Tab Toggle */}
        <div className="flex border-b border-slate-100 mb-6">
          <button
            onClick={() => {
              setIsRegister(false);
              setError(null);
            }}
            className={`flex-1 pb-3 text-xs font-bold tracking-wider uppercase transition-colors text-center ${
              !isRegister
                ? 'border-b-2 border-blue-600 text-blue-600'
                : 'text-slate-400 hover:text-slate-600'
            }`}
          >
            Sign In
          </button>
          <button
            onClick={() => {
              setIsRegister(true);
              setError(null);
            }}
            className={`flex-1 pb-3 text-xs font-bold tracking-wider uppercase transition-colors text-center ${
              isRegister
                ? 'border-b-2 border-blue-600 text-blue-600'
                : 'text-slate-400 hover:text-slate-600'
            }`}
          >
            Sign Up
          </button>
        </div>

        {error && (
          <div className="mb-6 bg-red-50 border border-red-200 rounded-lg p-3 flex items-start space-x-3 text-red-700">
            <AlertCircle className="h-5 w-5 shrink-0 mt-0.5" />
            <span className="text-xs font-medium leading-relaxed">{error}</span>
          </div>
        )}

        {/* FORMS */}
        {!isRegister ? (
          /* LOGIN FORM */
          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-2">
                Corporate Email Address
              </label>
              <input 
                type="email" 
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="e.g. manager1@ease.com" 
                className="w-full bg-slate-50 border border-slate-200 rounded-lg px-4 py-2.5 text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:border-blue-600 focus:ring-1 focus:ring-blue-600/30 transition-all"
              />
            </div>

            <div>
              <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-2">
                Secure Password
              </label>
              <input 
                type="password" 
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••" 
                className="w-full bg-slate-50 border border-slate-200 rounded-lg px-4 py-2.5 text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:border-blue-600 focus:ring-1 focus:ring-blue-600/30 transition-all"
              />
            </div>

            <button 
              type="submit" 
              disabled={loading}
              className="w-full bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-lg py-2.5 text-xs transition-all shadow-sm flex items-center justify-center space-x-2 disabled:opacity-50"
            >
              {loading ? 'Processing Secure Handshake...' : 'Authenticate'}
              {!loading && <ArrowRight className="h-4 w-4" />}
            </button>
          </form>
        ) : (
          /* REGISTRATION FORM */
          <form onSubmit={handleRegister} className="space-y-4">
            <div>
              <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-2">
                Full Name
              </label>
              <input 
                type="text" 
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Anjali Sharma" 
                className="w-full bg-slate-50 border border-slate-200 rounded-lg px-4 py-2.5 text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:border-blue-600 focus:ring-1 focus:ring-blue-600/30 transition-all"
              />
            </div>

            <div>
              <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-2">
                Email Address
              </label>
              <input 
                type="email" 
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="e.g. anjali@gmail.com" 
                className="w-full bg-slate-50 border border-slate-200 rounded-lg px-4 py-2.5 text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:border-blue-600 focus:ring-1 focus:ring-blue-600/30 transition-all"
              />
            </div>

            <div>
              <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-2">
                Phone Number
              </label>
              <input 
                type="tel" 
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="e.g. +91 9876543210" 
                className="w-full bg-slate-50 border border-slate-200 rounded-lg px-4 py-2.5 text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:border-blue-600 focus:ring-1 focus:ring-blue-600/30 transition-all"
              />
            </div>

            <div>
              <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-2">
                Password
              </label>
              <input 
                type="password" 
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••" 
                className="w-full bg-slate-50 border border-slate-200 rounded-lg px-4 py-2.5 text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:border-blue-600 focus:ring-1 focus:ring-blue-600/30 transition-all"
              />
            </div>

            <div>
              <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-2">
                Confirm Password
              </label>
              <input 
                type="password" 
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="••••••••" 
                className="w-full bg-slate-50 border border-slate-200 rounded-lg px-4 py-2.5 text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:border-blue-600 focus:ring-1 focus:ring-blue-600/30 transition-all"
              />
            </div>

            <button 
              type="submit" 
              disabled={loading}
              className="w-full bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-lg py-2.5 text-xs transition-all shadow-sm flex items-center justify-center space-x-2 disabled:opacity-50"
            >
              {loading ? 'Creating Secure Account...' : 'Register'}
              {!loading && <ArrowRight className="h-4 w-4" />}
            </button>
          </form>
        )}

        {/* DEMO SHORTCUTS */}
        <div className="mt-8 pt-6 border-t border-slate-100">
          <div className="flex items-center space-x-2 mb-4 text-slate-500">
            <Shield className="h-4 w-4 text-blue-600" />
            <span className="text-[10px] font-bold uppercase tracking-wider">Demo Quick Access Roles</span>
            <Sparkles className="h-3.5 w-3.5 text-amber-500 ml-auto" />
          </div>
          
          <div className="grid grid-cols-2 gap-2">
            <button 
              onClick={() => handleDemoLogin('customer')}
              className="bg-slate-50 hover:bg-slate-100 border border-slate-200/60 rounded-lg p-2.5 text-left transition-all duration-150 flex flex-col justify-between"
            >
              <span className="text-[11px] font-bold text-slate-700">Customer View</span>
              <span className="text-[9px] text-slate-500 mt-1 truncate">Rohan (Home Loans)</span>
            </button>

            <button 
              onClick={() => handleDemoLogin('employee')}
              className="bg-slate-50 hover:bg-slate-100 border border-slate-200/60 rounded-lg p-2.5 text-left transition-all duration-150 flex flex-col justify-between"
            >
              <span className="text-[11px] font-bold text-slate-700">Employee Workspace</span>
              <span className="text-[9px] text-slate-500 mt-1 truncate">E04 Support Desk</span>
            </button>

            <button 
              onClick={() => handleDemoLogin('branch_manager')}
              className="bg-slate-50 hover:bg-slate-100 border border-slate-200/60 rounded-lg p-2.5 text-left transition-all duration-150 flex flex-col justify-between"
            >
              <span className="text-[11px] font-bold text-slate-700">Branch Manager</span>
              <span className="text-[9px] text-slate-500 mt-1 truncate">VNR Main Control</span>
            </button>

            <button 
              onClick={() => handleDemoLogin('admin')}
              className="bg-slate-50 hover:bg-slate-100 border border-slate-200/60 rounded-lg p-2.5 text-left transition-all duration-150 flex flex-col justify-between"
            >
              <span className="text-[11px] font-bold text-slate-700">Network Admin</span>
              <span className="text-[9px] text-slate-500 mt-1 truncate">System-wide Settings</span>
            </button>
          </div>
        </div>

      </div>
    </div>
  );
};


