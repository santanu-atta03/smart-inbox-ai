import {
  LayoutDashboard,
  Inbox,
  Star,
  Briefcase,
  User,
  Tag,
  Users,
  Landmark,
  GraduationCap,
  Bell,
  ShieldAlert,
  BarChart3,
  Settings,
  Hash,
  X,
} from 'lucide-react';

const CATEGORY_NAV = [
  { name: 'Work', icon: Briefcase },
  { name: 'Personal', icon: User },
  { name: 'Promotions', icon: Tag },
  { name: 'Social', icon: Users },
  { name: 'Finance', icon: Landmark },
  { name: 'Education', icon: GraduationCap },
  { name: 'Updates', icon: Bell },
];

export const Sidebar = ({
  mobileOpen = false,
  onCloseMobile,
  activeView = 'dashboard',
  activeFilter = { type: 'all', value: '' },
  onSelectNav,
  customCategories = [],
  labels = [],
}) => {
  const navBtnClass = (isActive) =>
    `w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
      isActive
        ? 'bg-slate-900 text-white'
        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
    }`;

  const content = (
    <aside className="w-64 shrink-0 bg-white border-r border-slate-200 flex flex-col h-full select-none">
      <div className="h-16 px-4 border-b border-slate-200 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="h-8 w-8 rounded-lg bg-slate-900 text-white flex items-center justify-center font-bold text-xs tracking-wider">
            SI
          </div>
          <div>
            <span className="text-sm font-semibold tracking-tight text-slate-900 block leading-none">
              Smart Inbox AI
            </span>
            <span className="text-[11px] text-slate-500 mt-1 block">TF.js + Gmail</span>
          </div>
        </div>
        {onCloseMobile && (
          <button
            type="button"
            onClick={onCloseMobile}
            className="lg:hidden p-1.5 rounded-md text-slate-500 hover:bg-slate-100"
            aria-label="Close sidebar"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      <div className="flex-1 overflow-y-auto px-3 py-4 space-y-6">
        <div className="space-y-1">
          <button
            type="button"
            onClick={() => onSelectNav('dashboard', { type: 'all', value: '' })}
            className={navBtnClass(activeView === 'dashboard')}
          >
            <LayoutDashboard className="h-4 w-4" />
            <span>Dashboard</span>
          </button>

          <button
            type="button"
            onClick={() => onSelectNav('inbox', { type: 'folder', value: 'inbox' })}
            className={navBtnClass(
              activeView === 'inbox' && activeFilter.type === 'folder' && activeFilter.value === 'inbox'
            )}
          >
            <Inbox className="h-4 w-4" />
            <span>Inbox</span>
          </button>

          <button
            type="button"
            onClick={() => onSelectNav('inbox', { type: 'folder', value: 'important' })}
            className={navBtnClass(
              activeView === 'inbox' &&
                activeFilter.type === 'folder' &&
                activeFilter.value === 'important'
            )}
          >
            <Star className="h-4 w-4" />
            <span>Important</span>
          </button>
        </div>

        <div>
          <p className="px-3 mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Categories
          </p>
          <div className="space-y-0.5">
            {CATEGORY_NAV.map(({ name, icon: Icon }) => {
              const isSelected =
                activeView === 'inbox' &&
                activeFilter.type === 'category' &&
                activeFilter.value === name;
              return (
                <button
                  key={name}
                  type="button"
                  onClick={() => onSelectNav('inbox', { type: 'category', value: name })}
                  className={navBtnClass(isSelected)}
                >
                  <Icon className="h-4 w-4" />
                  <span>{name}</span>
                </button>
              );
            })}

            {customCategories.map((cat) => {
              const isSelected =
                activeView === 'inbox' &&
                activeFilter.type === 'category' &&
                activeFilter.value === cat.name;
              return (
                <button
                  key={cat._id}
                  type="button"
                  onClick={() => onSelectNav('inbox', { type: 'category', value: cat.name })}
                  className={navBtnClass(isSelected)}
                >
                  <span
                    className="h-2.5 w-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: cat.color || '#2563EB' }}
                  />
                  <span className="truncate">{cat.name}</span>
                </button>
              );
            })}

            <button
              type="button"
              onClick={() => onSelectNav('inbox', { type: 'folder', value: 'spam' })}
              className={navBtnClass(
                activeView === 'inbox' &&
                  activeFilter.type === 'folder' &&
                  activeFilter.value === 'spam'
              )}
            >
              <ShieldAlert className="h-4 w-4" />
              <span>Spam</span>
            </button>
          </div>
        </div>

        {labels.length > 0 && (
          <div>
            <p className="px-3 mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Custom Labels
            </p>
            <div className="space-y-0.5">
              {labels.map((lbl) => {
                const isSelected =
                  activeView === 'inbox' &&
                  activeFilter.type === 'label' &&
                  activeFilter.value === lbl._id;
                return (
                  <button
                    key={lbl._id}
                    type="button"
                    onClick={() => onSelectNav('inbox', { type: 'label', value: lbl._id })}
                    className={navBtnClass(isSelected)}
                  >
                    <Hash className="h-3.5 w-3.5" style={{ color: lbl.color || '#0F172A' }} />
                    <span className="truncate">{lbl.name}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <div className="pt-2 border-t border-slate-200 space-y-1">
          <button
            type="button"
            onClick={() => onSelectNav('analytics', { type: 'all', value: '' })}
            className={navBtnClass(activeView === 'analytics')}
          >
            <BarChart3 className="h-4 w-4" />
            <span>Analytics</span>
          </button>

          <button
            type="button"
            onClick={() => onSelectNav('settings', { type: 'all', value: '' })}
            className={navBtnClass(activeView === 'settings')}
          >
            <Settings className="h-4 w-4" />
            <span>Settings</span>
          </button>
        </div>
      </div>
    </aside>
  );

  return (
    <>
      <div className="hidden lg:block h-screen sticky top-0">{content}</div>
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-slate-900/40" onClick={onCloseMobile} />
          <div className="relative z-10 h-full">{content}</div>
        </div>
      )}
    </>
  );
};