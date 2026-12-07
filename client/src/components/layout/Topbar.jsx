import { Menu, Search, RefreshCw, LogOut, MailCheck, Sparkles } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { InlineSpinner } from '../common/Loader';

export const Topbar = ({
  onOpenMobileMenu,
  searchQuery = '',
  onSearchChange,
  connectedAccounts = [],
  onSyncGmail,
  syncing = false,
  modelVersion = '',
}) => {
  const { user, logout } = useAuth();
  const activeAccount = connectedAccounts.find((a) => a.status === 'active') || connectedAccounts[0];

  return (
    <header className="h-16 bg-white border-b border-slate-200 px-4 lg:px-6 flex items-center justify-between gap-4 sticky top-0 z-30">
      <div className="flex items-center gap-3 flex-1 max-w-xl">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          className="lg:hidden p-2 rounded-lg text-slate-600 hover:bg-slate-100"
          aria-label="Open menu"
        >
          <Menu className="h-5 w-5" />
        </button>

        <div className="relative flex-1">
          <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange?.(e.target.value)}
            placeholder="Search emails by subject, sender, or keywords..."
            className="w-full pl-9 pr-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-slate-900 transition-colors"
          />
        </div>
      </div>

      <div className="flex items-center gap-2.5 sm:gap-3">
        {modelVersion && (
          <div className="hidden xl:flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 text-xs font-medium">
            <Sparkles className="h-3.5 w-3.5 text-slate-900" />
            <span>{modelVersion}</span>
          </div>
        )}

        {activeAccount ? (
          <button
            type="button"
            onClick={() => onSyncGmail?.(activeAccount._id)}
            disabled={syncing}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-slate-200 bg-white text-slate-800 hover:bg-slate-50 disabled:opacity-60 transition-colors"
            title={`Connected: ${activeAccount.providerEmail}`}
          >
            {syncing ? <InlineSpinner className="h-3.5 w-3.5" /> : <RefreshCw className="h-3.5 w-3.5" />}
            <span className="hidden sm:inline">{syncing ? 'Syncing...' : 'Sync Gmail'}</span>
          </button>
        ) : (
          <div className="hidden md:flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-500">
            <MailCheck className="h-3.5 w-3.5" />
            <span>No Gmail linked</span>
          </div>
        )}

        <div className="h-5 w-px bg-slate-200 hidden sm:block" />

        <div className="flex items-center gap-2.5">
          <div className="h-8 w-8 rounded-full bg-slate-900 text-white text-xs font-semibold flex items-center justify-center">
            {(user?.name || 'U').charAt(0).toUpperCase()}
          </div>
          <div className="hidden md:block leading-tight">
            <p className="text-xs font-semibold text-slate-900">{user?.name || 'User'}</p>
            <p className="text-[11px] text-slate-500 truncate max-w-[150px]">{user?.email || ''}</p>
          </div>
          <button
            type="button"
            onClick={logout}
            className="p-2 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors"
            title="Sign out"
            aria-label="Sign out"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </header>
  );
};