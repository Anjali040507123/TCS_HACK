import React, { useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import { 
  Menu, X, Bell, User, LogOut, Home, Calendar, Search, 
  HelpCircle, MessageSquare, ClipboardList, RefreshCw, BarChart2, 
  Users, Sliders, Settings, AlertTriangle, ShieldCheck
} from 'lucide-react';

interface AppShellProps {
  children: React.ReactNode;
  title: string;
  subtitle?: string;
}

export const AppShell: React.FC<AppShellProps> = ({ children, title, subtitle }) => {
  const { user, logout } = useAuth();
  const { notifications, unreadCount, markAsRead } = useSocket();
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [notifyOpen, setNotifyOpen] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  // Define navigation links based on user role
  const getNavLinks = () => {
    if (!user) return [];

    switch (user.role) {
      case 'customer':
        return [
          { name: 'Dashboard', path: '/customer', icon: Home },
          { name: 'Book Visit', path: '/customer/book-visit', icon: Calendar },
          { name: 'Find Branch', path: '/customer/find-branch', icon: Search },
          { name: 'My Tokens', path: '/customer/my-tokens', icon: ClipboardList },
          { name: 'Customer Feedback', path: '/customer/feedback', icon: MessageSquare },
        ];
      case 'employee':
        return [
          { name: 'Queue Dashboard', path: '/employee', icon: ClipboardList },
          { name: 'My Performance & Skills', path: '/employee/skills', icon: ShieldCheck },
        ];
      case 'branch_manager':
        return [
          { name: 'Overview', path: '/manager', icon: Home },
          { name: 'Load Forecast', path: '/manager/forecast', icon: BarChart2 },
          { name: 'AI Staff Relocation', path: '/manager/recommendations', icon: Users },
          { name: 'Operational Simulator', path: '/manager/simulator', icon: Sliders },
        ];
      case 'admin':
        return [
          { name: 'Network Overview', path: '/admin', icon: Home },
          { name: 'Branch Management', path: '/admin/branches', icon: Sliders },
          { name: 'Staff Management', path: '/admin/staff', icon: Users },
          { name: 'Service Configuration', path: '/admin/services', icon: Settings },
        ];
      default:
        return [];
    }
  };

  const navLinks = getNavLinks();

  return (
    <div className="flex h-screen bg-slate-50 overflow-hidden font-sans">
      {/* SIDEBAR FOR DESKTOP */}
      <div 
        className={`${
          sidebarOpen ? 'w-64' : 'w-20'
        } bg-slate-100 text-slate-700 flex flex-col justify-between transition-all duration-300 ease-in-out border-r border-slate-200 shrink-0 z-20 hidden md:flex`}
      >
        <div>
          {/* LOGO AREA */}
          <div className="h-16 flex items-center px-6 border-b border-slate-200 justify-between">
            <div className="flex items-center space-x-2">
              <div className="w-8 h-8 rounded bg-blue-600 flex items-center justify-center font-bold text-white text-sm shrink-0 shadow-sm">
                E
              </div>
              {sidebarOpen && (
                <span className="font-extrabold text-base tracking-wider text-slate-700 uppercase">
                  EASE
                </span>
              )}
            </div>
          </div>

          {/* NAV LINKS */}
          <nav className="mt-6 px-3 space-y-1">
            {navLinks.map((link) => {
              const Icon = link.icon;
              const isActive = location.pathname === link.path;
              return (
                <button
                  key={link.name}
                  onClick={() => navigate(link.path)}
                  className={`w-full flex items-center p-3 rounded-lg text-sm font-medium transition-all ${
                    isActive 
                      ? 'bg-blue-600 text-white shadow-sm' 
                      : 'text-slate-600 hover:bg-slate-200 hover:text-slate-700'
                  }`}
                >
                  <Icon className="h-5 w-5 shrink-0" />
                  {sidebarOpen && <span className="ml-3 truncate">{link.name}</span>}
                </button>
              );
            })}
          </nav>
        </div>

        {/* PROFILE/LOGOUT FOOTER */}
        <div className="p-4 border-t border-slate-200">
          {sidebarOpen && (
            <div className="mb-4 flex items-center space-x-3">
              <div className="w-10 h-10 rounded-full bg-slate-200 flex items-center justify-center font-bold text-slate-700 border border-slate-300/40">
                {user?.name.charAt(0)}
              </div>
              <div className="overflow-hidden">
                <p className="text-sm font-semibold truncate text-slate-700">{user?.name}</p>
                <p className="text-xs text-slate-500 uppercase font-semibold">{user?.role.replace('_', ' ')}</p>
              </div>
            </div>
          )}
          <button 
            onClick={handleLogout}
            className="w-full flex items-center p-3 text-slate-600 hover:bg-slate-200 hover:text-slate-700 rounded-lg text-sm"
          >
            <LogOut className="h-5 w-5 shrink-0" />
            {sidebarOpen && <span className="ml-3">Log Out</span>}
          </button>
        </div>
      </div>

      {/* MOBILE SIDEBAR PANEL */}
      {!sidebarOpen && (
        <div className="md:hidden fixed inset-0 z-30 bg-slate-900/60" onClick={() => setSidebarOpen(true)}></div>
      )}
      <div 
        className={`fixed inset-y-0 left-0 w-64 bg-slate-100 text-slate-700 flex flex-col justify-between transition-transform duration-300 ease-in-out border-r border-slate-200 z-40 md:hidden ${
          sidebarOpen ? '-translate-x-full' : 'translate-x-0'
        }`}
      >
        <div>
          <div className="h-16 flex items-center px-6 border-b border-slate-200 justify-between">
            <span className="font-extrabold text-base tracking-wider text-slate-700 uppercase">
              EASE
            </span>
            <button onClick={() => setSidebarOpen(true)}>
              <X className="h-6 w-6 text-slate-600" />
            </button>
          </div>
          <nav className="mt-6 px-3 space-y-1">
            {navLinks.map((link) => {
              const Icon = link.icon;
              const isActive = location.pathname === link.path;
              return (
                <button
                  key={link.name}
                  onClick={() => {
                    navigate(link.path);
                    setSidebarOpen(true);
                  }}
                  className={`w-full flex items-center p-3 rounded-lg text-sm font-medium transition-all ${
                    isActive 
                      ? 'bg-blue-600 text-white shadow-sm' 
                      : 'text-slate-600 hover:bg-slate-200 hover:text-slate-700'
                  }`}
                >
                  <Icon className="h-5 w-5 shrink-0" />
                  <span className="ml-3 truncate">{link.name}</span>
                </button>
              );
            })}
          </nav>
        </div>
        <div className="p-4 border-t border-slate-200">
          <div className="mb-4 flex items-center space-x-3">
            <div className="w-10 h-10 rounded-full bg-slate-200 flex items-center justify-center font-bold text-slate-700 border border-slate-300/40">
              {user?.name.charAt(0)}
            </div>
            <div>
              <p className="text-sm font-semibold text-slate-700">{user?.name}</p>
              <p className="text-xs text-slate-500 uppercase font-semibold">{user?.role.replace('_', ' ')}</p>
            </div>
          </div>
          <button 
            onClick={handleLogout}
            className="w-full flex items-center p-3 text-slate-600 hover:bg-slate-200 hover:text-slate-700 rounded-lg text-sm"
          >
            <LogOut className="h-5 w-5 shrink-0" />
            <span className="ml-3">Log Out</span>
          </button>
        </div>
      </div>

      {/* MAIN CONTAINER */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* TOPBAR */}
        <header className="h-16 bg-white border-b border-slate-200 flex items-center justify-between px-6 shrink-0 z-10">
          <div className="flex items-center space-x-4">
            <button 
              onClick={() => setSidebarOpen(!sidebarOpen)}
              className="text-slate-600 hover:text-slate-800"
            >
              <Menu className="h-6 w-6" />
            </button>
            <div className="hidden sm:block">
              <h2 className="text-xs uppercase font-semibold tracking-wider text-slate-400">
                Corporate Banking Desk
              </h2>
            </div>
          </div>

          <div className="flex items-center space-x-4">
            {/* NOTIFICATIONS CONTAINER */}
            <div className="relative">
              <button 
                onClick={() => setNotifyOpen(!notifyOpen)}
                className="p-2 text-slate-600 hover:text-slate-800 hover:bg-slate-100 rounded-full relative"
              >
                <Bell className="h-5 w-5" />
                {unreadCount > 0 && (
                  <span className="absolute top-1.5 right-1.5 w-4.5 h-4.5 bg-red-500 text-white rounded-full text-[10px] font-bold flex items-center justify-center">
                    {unreadCount}
                  </span>
                )}
              </button>

              {notifyOpen && (
                <>
                  <div className="fixed inset-0 z-30" onClick={() => setNotifyOpen(false)}></div>
                  <div className="absolute right-0 mt-2 w-80 bg-white rounded-lg shadow-xl border border-slate-200 py-2 z-40 max-h-96 overflow-y-auto custom-scrollbar">
                    <div className="px-4 py-2 border-b border-slate-100 flex justify-between items-center">
                      <span className="font-bold text-sm text-slate-800">Alert Center</span>
                      <span className="text-[10px] text-slate-400 uppercase font-semibold">{unreadCount} unread</span>
                    </div>
                    {notifications.length === 0 ? (
                      <div className="px-4 py-6 text-center text-xs text-slate-400">
                        No notifications.
                      </div>
                    ) : (
                      notifications.map((n) => (
                        <div 
                          key={n.id} 
                          onClick={() => {
                            if (!n.is_read) markAsRead(n.id);
                            setNotifyOpen(false);
                          }}
                          className={`px-4 py-3 hover:bg-slate-50 cursor-pointer border-b border-slate-100 text-left transition ${
                            !n.is_read ? 'bg-blue-50/50' : ''
                          }`}
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-semibold text-xs text-slate-800 truncate">{n.title}</span>
                            <span className="text-[9px] text-slate-400">
                              {new Date(n.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-600 mt-1 line-clamp-2">{n.message}</p>
                        </div>
                      ))
                    )}
                  </div>
                </>
              )}
            </div>

            {/* PROFILE MENU */}
            <div className="flex items-center space-x-2 pl-2 border-l border-slate-200">
              <div className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center font-bold text-slate-700 text-sm">
                {user?.name.charAt(0)}
              </div>
              <div className="hidden lg:block text-left">
                <p className="text-xs font-semibold text-slate-800 truncate max-w-[120px]">{user?.name}</p>
                <p className="text-[10px] text-slate-400 font-bold uppercase">{user?.role.replace('_', ' ')}</p>
              </div>
            </div>
          </div>
        </header>

        {/* WORKSPACE CONTENT AREA */}
        <main className="flex-1 overflow-y-auto custom-scrollbar p-6 bg-slate-50">
          <div className="max-w-7xl mx-auto">
            {/* PAGE HEADER */}
            <div className="mb-6 flex flex-col sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h1 className="text-2xl font-bold text-slate-900 tracking-tight">{title}</h1>
                {subtitle && <p className="text-sm text-slate-500 mt-1">{subtitle}</p>}
              </div>
            </div>

            {children}
          </div>
        </main>
      </div>
    </div>
  );
};
