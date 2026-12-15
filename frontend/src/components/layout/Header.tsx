import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Search, Calendar, Bell, ShieldCheck, User } from 'lucide-react';

interface HeaderProps {
  onSearchChange?: (term: string) => void;
}

export const Header: React.FC<HeaderProps> = ({ onSearchChange }) => {
  const [searchTerm, setSearchTerm] = useState('');
  const navigate = useNavigate();

  const handleSearch = (e: React.ChangeEvent<HTMLInputElement>) => {
    setSearchTerm(e.target.value);
    onSearchChange?.(e.target.value);
  };

  const handleSearchSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    const term = searchTerm.trim();
    if (term) navigate(`/detections?search=${encodeURIComponent(term)}`);
  };

  return (
    <header className="fixed top-0 left-64 right-0 h-16 bg-white border-b border-stone-200/80 px-6 flex items-center justify-between z-40 shadow-xs">
      {/* Global Search Bar */}
      <form onSubmit={handleSearchSubmit} className="flex-1 max-w-md">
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
      </form>

      {/* Workspace date and alerts */}
      <div className="flex items-center space-x-3.5 ml-4">
        <div className="hidden md:flex items-center space-x-2 bg-stone-50 px-3 py-1.5 rounded-lg border border-stone-200 text-stone-600 text-xs font-medium">
          <Calendar className="w-3.5 h-3.5 text-stone-500" />
          <span>{new Date().toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })}</span>
        </div>

        <Link
          to="/alerts"
          className="relative p-2 text-stone-500 hover:text-stone-800 hover:bg-stone-100 rounded-lg transition"
          title="Open alerts"
          aria-label="Open alerts"
        >
          <Bell className="w-4 h-4" />
        </Link>

        <div className="h-6 w-px bg-stone-200"></div>

        {/* User / Conservation Authority Profile */}
        <div className="flex items-center space-x-2.5 pl-1 cursor-pointer hover:opacity-90 transition">
          <div className="w-8 h-8 rounded-full bg-emerald-800 text-white flex items-center justify-center font-semibold text-xs shadow-xs border border-emerald-700">
            <User className="w-4 h-4" />
          </div>
          <div className="text-left hidden sm:block">
            <div className="text-xs font-semibold text-stone-800 leading-tight">Forest Team</div>
            <div className="text-[10px] text-stone-500 font-medium flex items-center gap-1">
              <ShieldCheck className="w-3 h-3 text-emerald-600 inline" />
              Authority Admin
            </div>
          </div>
        </div>
      </div>
    </header>
  );
};
