import React, { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Search,
  Calendar,
  ChevronDown,
  Bell,
  ShieldCheck,
  User,
  AlertTriangle,
  ShieldAlert,
  CheckCircle2,
  ExternalLink,
  X,
  Radio,
  LogIn,
  LogOut,
  KeyRound,
} from 'lucide-react';
import { PRIORITY_ALERTS } from '../../data/mockData';
import {
  clearAuthSession,
  fetchAlerts,
  getStoredUser,
  loginRanger,
  type AuthUser,
} from '../../services/api';

interface HeaderProps {
  onSearchChange?: (term: string) => void;
}

export const Header: React.FC<HeaderProps> = ({ onSearchChange }) => {
  const navigate = useNavigate();
  const [searchTerm, setSearchTerm] = useState('');
  const [timeRange, setTimeRange] = useState('Last 7 days');
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(PRIORITY_ALERTS.length);
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(() => getStoredUser());
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [loginEmail, setLoginEmail] = useState('admin@wildwatch.org');
  const [loginPassword, setLoginPassword] = useState('ranger123');
  const [loginError, setLoginError] = useState('');
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fetchAlerts('pending')
      .then((rows) => {
        if (Array.isArray(rows) && rows.length > 0) setUnreadCount(rows.length);
      })
      .catch(() => {});

    const onAuthRequired = () => setIsAuthModalOpen(true);
    const onAuthChanged = (e: Event) => {
      const custom = e as CustomEvent<AuthUser | null>;
      setCurrentUser(custom.detail ?? getStoredUser());
    };
    window.addEventListener('wildwatch-auth-required', onAuthRequired);
    window.addEventListener('wildwatch-auth-changed', onAuthChanged);
    return () => {
      window.removeEventListener('wildwatch-auth-required', onAuthRequired);
      window.removeEventListener('wildwatch-auth-changed', onAuthChanged);
    };
  }, []);

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError('');
    setIsLoggingIn(true);
    try {
      const data = await loginRanger(loginEmail, loginPassword);
      setCurrentUser(data.user);
      setIsAuthModalOpen(false);
    } catch (err: any) {
      setLoginError(err?.message || 'Sign-in failed');
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleSearch = (e: React.ChangeEvent<HTMLInputElement>) => {
    setSearchTerm(e.target.value);
    onSearchChange?.(e.target.value);
  };

  // Close dropdown on click outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsNotificationsOpen(false);
      }
    };
    if (isNotificationsOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isNotificationsOpen]);

  const handleMarkAllRead = (e: React.MouseEvent) => {
    e.stopPropagation();
    setUnreadCount(0);
  };

  const handleAlertClick = () => {
    setIsNotificationsOpen(false);
    navigate('/alerts');
  };

  return (
    <header className="h-16 bg-white border-b border-stone-200/80 px-6 flex items-center justify-between sticky top-0 z-30 shadow-xs">
      {/* Global Search Bar */}
      <div className="flex-1 max-w-md">
        <div className="relative">
          <Search className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchTerm}
            onChange={handleSearch}
            placeholder="Search species, camera ID, zone, date..."
            className="w-full pl-10 pr-4 py-1.5 text-xs bg-stone-50 border border-stone-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-emerald-600 focus:bg-white text-stone-700 placeholder-stone-400 transition"
          />
        </div>
      </div>

      {/* Right Controls: Date Range, Notifications, Profile */}
      <div className="flex items-center space-x-3.5 ml-4">
        {/* Date Range Badge */}
        <div className="hidden md:flex items-center space-x-2 bg-stone-50 px-3 py-1.5 rounded-lg border border-stone-200 text-stone-600 text-xs font-medium">
          <Calendar className="w-3.5 h-3.5 text-stone-500" />
          <span>Oct 1, 2026 – Oct 9, 2026</span>
        </div>

        {/* Range Preset Selector */}
        <div className="relative">
          <select
            value={timeRange}
            onChange={(e) => setTimeRange(e.target.value)}
            className="appearance-none bg-stone-50 border border-stone-200 text-stone-700 text-xs font-medium py-1.5 pl-3 pr-7 rounded-lg cursor-pointer hover:bg-stone-100 transition focus:outline-none focus:ring-1 focus:ring-emerald-600"
          >
            <option>Today</option>
            <option>Last 24 hours</option>
            <option>Last 7 days</option>
            <option>Last 30 days</option>
            <option>Current Season</option>
          </select>
          <ChevronDown className="w-3.5 h-3.5 text-stone-400 absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
        </div>

        {/* Notifications Icon & Interactive Dropdown */}
        <div className="relative" ref={dropdownRef}>
          <button
            type="button"
            onClick={() => setIsNotificationsOpen((prev) => !prev)}
            className={`relative p-2 rounded-lg transition ${
              isNotificationsOpen
                ? 'bg-emerald-50 text-emerald-800'
                : 'text-stone-500 hover:text-stone-800 hover:bg-stone-100'
            }`}
            title={unreadCount > 0 ? `${unreadCount} Unread Alerts` : 'Notifications'}
            aria-label="View notifications"
          >
            <Bell className="w-4 h-4" />
            {unreadCount > 0 && (
              <span className="absolute top-1 right-1 min-w-[16px] h-4 px-1 bg-rose-500 text-white rounded-full ring-2 ring-white text-[9px] font-bold flex items-center justify-center">
                {unreadCount}
              </span>
            )}
          </button>

          {/* Floating Notification Popover */}
          {isNotificationsOpen && (
            <div className="absolute right-0 top-full mt-2 w-80 sm:w-96 bg-white rounded-xl shadow-xl border border-stone-200 z-50 overflow-hidden animate-in fade-in zoom-in-95 duration-150">
              {/* Header */}
              <div className="p-3.5 bg-stone-50 border-b border-stone-200 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="w-6 h-6 rounded-md bg-emerald-100 text-emerald-800 flex items-center justify-center">
                    <Bell className="w-3.5 h-3.5" />
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-stone-900 leading-tight">Priority Wildlife Alerts</h4>
                    <span className="text-[10px] text-stone-500">Live camera-trap & sensor triggers</span>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {unreadCount > 0 && (
                    <button
                      type="button"
                      onClick={handleMarkAllRead}
                      className="text-[11px] text-emerald-700 hover:text-emerald-800 font-semibold transition"
                    >
                      Mark all read
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setIsNotificationsOpen(false)}
                    className="p-1 text-stone-400 hover:text-stone-600 rounded transition"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Alert List */}
              <div className="max-h-80 overflow-y-auto divide-y divide-stone-100">
                {PRIORITY_ALERTS.map((alert) => (
                  <div
                    key={alert.id}
                    onClick={handleAlertClick}
                    className="p-3 hover:bg-stone-50/80 cursor-pointer transition text-left group"
                  >
                    <div className="flex items-start justify-between gap-2 mb-1">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        {alert.severity === 'high' ? (
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold bg-rose-100 text-rose-800 border border-rose-200">
                            <ShieldAlert className="w-2.5 h-2.5" />
                            HIGH
                          </span>
                        ) : alert.severity === 'medium' ? (
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-200">
                            <AlertTriangle className="w-2.5 h-2.5" />
                            MEDIUM
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">
                            <Radio className="w-2.5 h-2.5" />
                            INFO
                          </span>
                        )}
                        <span className="text-[10px] font-mono text-stone-500 bg-stone-100 px-1.5 py-0.5 rounded">
                          {alert.cameraId || alert.zone}
                        </span>
                      </div>
                      <span className="text-[10px] text-stone-400 shrink-0">{alert.timestamp}</span>
                    </div>

                    <h5 className="text-xs font-semibold text-stone-900 group-hover:text-emerald-700 transition line-clamp-1">
                      {alert.title}
                    </h5>
                    <p className="text-[11px] text-stone-500 line-clamp-2 mt-0.5 leading-relaxed">
                      {alert.description}
                    </p>
                  </div>
                ))}
              </div>

              {/* Footer CTA */}
              <button
                type="button"
                onClick={handleAlertClick}
                className="w-full py-2.5 px-4 bg-stone-50 hover:bg-stone-100 border-t border-stone-200 text-center text-xs font-semibold text-emerald-800 flex items-center justify-center gap-1.5 transition"
              >
                <span>Open Full Alerts & Incidents Log</span>
                <ExternalLink className="w-3 h-3" />
              </button>
            </div>
          )}
        </div>

        <div className="h-6 w-px bg-stone-200"></div>

        {/* User / Conservation Authority Profile */}
        {currentUser ? (
          <div className="flex items-center space-x-2.5 pl-1">
            <div className="w-8 h-8 rounded-full bg-emerald-800 text-white flex items-center justify-center font-semibold text-xs shadow-xs border border-emerald-700">
              <User className="w-4 h-4" />
            </div>
            <div className="text-left hidden sm:block">
              <div className="text-xs font-semibold text-stone-800 leading-tight">{currentUser.full_name}</div>
              <div className="text-[10px] text-stone-500 font-medium flex items-center gap-1">
                <ShieldCheck className="w-3 h-3 text-emerald-600 inline" />
                {currentUser.role.toUpperCase()}
              </div>
            </div>
            <button
              type="button"
              onClick={() => clearAuthSession()}
              title="Sign Out"
              className="p-1.5 text-stone-400 hover:text-rose-600 hover:bg-stone-100 rounded-lg transition"
            >
              <LogOut className="w-3.5 h-3.5" />
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setIsAuthModalOpen(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-800 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold shadow-xs transition"
          >
            <LogIn className="w-3.5 h-3.5" />
            <span>Ranger Sign-In</span>
          </button>
        )}
      </div>

      {isAuthModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-stone-200 shadow-2xl w-full max-w-sm overflow-hidden">
            <div className="p-4 bg-stone-50 border-b border-stone-200 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <KeyRound className="w-4 h-4 text-emerald-700" />
                <h3 className="text-sm font-bold text-stone-900">WildWatch Ranger Authentication</h3>
              </div>
              <button
                type="button"
                onClick={() => setIsAuthModalOpen(false)}
                className="p-1 text-stone-400 hover:text-stone-700 rounded"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleLoginSubmit} className="p-5 space-y-3.5">
              <p className="text-[11px] text-stone-500">
                Sign in with an authorized ranger account to verify observations, manage camera status, or update AI thresholds.
              </p>
              {loginError && (
                <div className="p-2.5 bg-rose-50 border border-rose-200 text-rose-700 rounded-lg text-xs">
                  {loginError}
                </div>
              )}
              <div>
                <label className="block text-[11px] font-semibold text-stone-600 mb-1">Email</label>
                <input
                  type="email"
                  value={loginEmail}
                  onChange={(e) => setLoginEmail(e.target.value)}
                  required
                  className="w-full px-3 py-2 text-xs border border-stone-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-emerald-600"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-stone-600 mb-1">Password</label>
                <input
                  type="password"
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  required
                  className="w-full px-3 py-2 text-xs border border-stone-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-emerald-600"
                />
              </div>
              <div className="flex items-center justify-between pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setLoginEmail('admin@wildwatch.org');
                    setLoginPassword('ranger123');
                  }}
                  className="text-[11px] font-semibold text-emerald-700 hover:underline"
                >
                  Fill Demo Admin
                </button>
                <button
                  type="submit"
                  disabled={isLoggingIn}
                  className="px-4 py-2 bg-emerald-800 hover:bg-emerald-700 disabled:opacity-50 text-white rounded-lg text-xs font-semibold transition"
                >
                  {isLoggingIn ? 'Signing in...' : 'Sign In'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </header>
  );
};
