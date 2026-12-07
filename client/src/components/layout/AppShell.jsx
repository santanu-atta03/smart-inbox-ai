import { useState } from 'react';
import { Sidebar } from './Sidebar';
import { Topbar } from './Topbar';

export const AppShell = ({
  children,
  activeView = 'dashboard',
  activeFilter = { type: 'all', value: '' },
  onSelectNav,
  searchQuery = '',
  onSearchChange,
  customCategories = [],
  labels = [],
  connectedAccounts = [],
  onSyncGmail,
  syncing = false,
  modelVersion = '',
}) => {
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleSelectNav = (view, filter) => {
    setMobileOpen(false);
    onSelectNav?.(view, filter);
  };

  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-900">
      <Sidebar
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
        activeView={activeView}
        activeFilter={activeFilter}
        onSelectNav={handleSelectNav}
        customCategories={customCategories}
        labels={labels}
      />

      <div className="flex-1 flex flex-col min-w-0">
        <Topbar
          onOpenMobileMenu={() => setMobileOpen(true)}
          searchQuery={searchQuery}
          onSearchChange={onSearchChange}
          connectedAccounts={connectedAccounts}
          onSyncGmail={onSyncGmail}
          syncing={syncing}
          modelVersion={modelVersion}
        />

        <main className="flex-1 p-4 lg:p-6 max-w-[1440px] w-full mx-auto">{children}</main>
      </div>
    </div>
  );
};