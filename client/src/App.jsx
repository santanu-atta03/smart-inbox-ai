import { useCallback, useEffect, useMemo, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ProtectedRoute } from './components/common/ProtectedRoute';
import { AppShell } from './components/layout/AppShell';
import { LoginPage } from './pages/LoginPage';
import { RegisterPage } from './pages/RegisterPage';
import { DashboardPage } from './pages/DashboardPage';
import { InboxPage } from './pages/InboxPage';
import { AnalyticsPage } from './pages/AnalyticsPage';
import { SettingsPage } from './pages/SettingsPage';
import axiosClient from './api/axiosClient';

const PublicOnlyRoute = ({ children }) => {
  const { isAuthenticated, loading } = useAuth();
  if (loading) return null;
  if (isAuthenticated) return <Navigate to="/dashboard" replace />;
  return children;
};

const WorkspaceContainer = () => {
  const { isAuthenticated, preferences } = useAuth();
  const [activeView, setActiveView] = useState('dashboard');
  const [activeFilter, setActiveFilter] = useState({ type: 'folder', value: 'inbox' });
  const [searchQuery, setSearchQuery] = useState('');
  const [customCategories, setCustomCategories] = useState([]);
  const [systemCategoryNames, setSystemCategoryNames] = useState([
    'Work',
    'Personal',
    'Promotions',
    'Social',
    'Finance',
    'Education',
    'Updates',
    'Spam',
    'Other',
  ]);
  const [labels, setLabels] = useState([]);
  const [connectedAccounts, setConnectedAccounts] = useState([]);
  const [modelVersion, setModelVersion] = useState('');
  const [syncing, setSyncing] = useState(false);
  const [refreshSignal, setRefreshSignal] = useState(0);

  const loadWorkspaceMeta = useCallback(async () => {
    if (!isAuthenticated) return;
    const [catRes, lblRes, accRes, modelRes] = await Promise.all([
      axiosClient.get('/categories').catch(() => null),
      axiosClient.get('/labels').catch(() => null),
      axiosClient.get('/gmail/accounts').catch(() => null),
      axiosClient.get('/ai/model-info').catch(() => null),
    ]);

    if (catRes?.data?.data) {
      const sysNames = (catRes.data.data.systemCategories || []).map((c) => c.name);
      if (sysNames.length > 0) setSystemCategoryNames(sysNames);
      setCustomCategories(catRes.data.data.customCategories || []);
    }
    if (lblRes?.data?.data?.labels) {
      setLabels(lblRes.data.data.labels);
    }
    if (accRes?.data?.data?.accounts) {
      setConnectedAccounts(accRes.data.data.accounts);
    }
    if (modelRes?.data?.data?.modelVersion) {
      setModelVersion(modelRes.data.data.modelVersion);
    }
  }, [isAuthenticated]);

  useEffect(() => {
    loadWorkspaceMeta();
  }, [loadWorkspaceMeta]);

  const handleSelectNav = (view, filter) => {
    setActiveView(view);
    if (filter) setActiveFilter(filter);
  };

  const handleSyncGmail = async (accountId) => {
    setSyncing(true);
    try {
      await axiosClient.post('/gmail/sync', { accountId, maxResults: 20 });
      setRefreshSignal((n) => n + 1);
      await loadWorkspaceMeta();
    } finally {
      setSyncing(false);
    }
  };

  const allCategories = useMemo(() => {
    const customNames = customCategories.map((c) => c.name);
    return [...new Set([...systemCategoryNames, ...customNames])];
  }, [systemCategoryNames, customCategories]);

  return (
    <AppShell
      activeView={activeView}
      activeFilter={activeFilter}
      onSelectNav={handleSelectNav}
      searchQuery={searchQuery}
      onSearchChange={setSearchQuery}
      customCategories={customCategories}
      labels={labels}
      connectedAccounts={connectedAccounts}
      onSyncGmail={handleSyncGmail}
      syncing={syncing}
      modelVersion={modelVersion}
    >
      {activeView === 'dashboard' && (
        <DashboardPage onOpenInbox={() => handleSelectNav('inbox', { type: 'folder', value: 'inbox' })} />
      )}
      {activeView === 'inbox' && (
        <InboxPage
          searchQuery={searchQuery}
          activeFilter={activeFilter}
          allCategories={allCategories}
          labels={labels}
          connectedAccounts={connectedAccounts}
          defaultReplyTone={preferences?.defaultReplyTone || 'formal'}
          refreshSignal={refreshSignal}
        />
      )}
      {activeView === 'analytics' && <AnalyticsPage />}
      {activeView === 'settings' && (
        <SettingsPage
          connectedAccounts={connectedAccounts}
          customCategories={customCategories}
          labels={labels}
          onDataRefresh={() => {
            loadWorkspaceMeta();
            setRefreshSignal((n) => n + 1);
          }}
        />
      )}
    </AppShell>
  );
};

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route
            path="/login"
            element={
              <PublicOnlyRoute>
                <LoginPage />
              </PublicOnlyRoute>
            }
          />
          <Route
            path="/register"
            element={
              <PublicOnlyRoute>
                <RegisterPage />
              </PublicOnlyRoute>
            }
          />
          <Route
            path="/dashboard"
            element={
              <ProtectedRoute>
                <WorkspaceContainer />
              </ProtectedRoute>
            }
          />
          <Route path="/" element={<Navigate to="/dashboard" replace />} />
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}