import { useState } from 'react';
import { Link2, Trash2, Plus } from 'lucide-react';
import axiosClient from '../api/axiosClient';
import { useAuth } from '../context/AuthContext';

export const SettingsPage = ({
  connectedAccounts = [],
  customCategories = [],
  labels = [],
  onDataRefresh,
}) => {
  const { user, preferences, setPreferences } = useAuth();
  const [newCatName, setNewCatName] = useState('');
  const [newLabelName, setNewLabelName] = useState('');
  const [tone, setTone] = useState(preferences?.defaultReplyTone || 'formal');
  const [message, setMessage] = useState('');

  const handleConnectGmail = async () => {
    setMessage('');
    try {
      const res = await axiosClient.get('/gmail/auth-url');
      const authUrl = res.data?.data?.authUrl;
      if (authUrl) {
        window.open(authUrl, '_blank', 'noopener,noreferrer');
        setMessage('Opened Google OAuth consent in a new tab. Complete sign-in, then refresh.');
      }
    } catch (err) {
      setMessage(err.response?.data?.error || 'Could not initiate Google OAuth.');
    }
  };

  const handleDisconnectGmail = async (accountId) => {
    try {
      await axiosClient.delete(`/gmail/accounts/${accountId}`);
      setMessage('Disconnected Gmail account.');
      onDataRefresh?.();
    } catch (err) {
      setMessage(err.response?.data?.error || 'Failed to disconnect account.');
    }
  };

  const handleAddCategory = async (e) => {
    e.preventDefault();
    if (!newCatName.trim()) return;
    try {
      await axiosClient.post('/categories', { name: newCatName.trim() });
      setNewCatName('');
      setMessage('Custom category added.');
      onDataRefresh?.();
    } catch (err) {
      setMessage(err.response?.data?.error || 'Could not add category.');
    }
  };

  const handleDeleteCategory = async (categoryId) => {
    try {
      await axiosClient.delete(`/categories/${categoryId}`);
      onDataRefresh?.();
    } catch {
      // Ignore
    }
  };

  const handleAddLabel = async (e) => {
    e.preventDefault();
    if (!newLabelName.trim()) return;
    try {
      await axiosClient.post('/labels', { name: newLabelName.trim() });
      setNewLabelName('');
      setMessage('Label created.');
      onDataRefresh?.();
    } catch (err) {
      setMessage(err.response?.data?.error || 'Could not create label.');
    }
  };

  const handleDeleteLabel = async (labelId) => {
    try {
      await axiosClient.delete(`/labels/${labelId}`);
      onDataRefresh?.();
    } catch {
      // Ignore
    }
  };

  const handleSavePreferences = async (e) => {
    e.preventDefault();
    try {
      const res = await axiosClient.patch('/users/profile', {
        preferences: { defaultReplyTone: tone },
      });
      if (res.data?.data?.preferences) {
        setPreferences(res.data.data.preferences);
      }
      setMessage('Preferences saved.');
    } catch (err) {
      setMessage(err.response?.data?.error || 'Failed to save preferences.');
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-slate-900">Workspace Settings</h1>
        <p className="text-xs text-slate-500">
          Signed in as {user?.name} ({user?.email}). Manage Gmail OAuth, categories, labels, and defaults.
        </p>
      </div>

      {message && (
        <div className="px-4 py-2.5 rounded-lg bg-slate-900 text-white text-xs font-medium">
          {message}
        </div>
      )}

      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-900">Connected Gmail Accounts</h2>
          <button
            type="button"
            onClick={handleConnectGmail}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-medium hover:bg-slate-800"
          >
            <Link2 className="h-3.5 w-3.5" />
            <span>Connect Google Account</span>
          </button>
        </div>

        {connectedAccounts.length === 0 ? (
          <p className="text-xs text-slate-500">No Gmail account connected yet.</p>
        ) : (
          <div className="divide-y divide-slate-100">
            {connectedAccounts.map((acc) => (
              <div key={acc._id} className="py-2.5 flex items-center justify-between text-xs">
                <div>
                  <span className="font-medium text-slate-900">{acc.providerEmail}</span>
                  <span className="ml-2 px-2 py-0.5 rounded bg-slate-100 text-slate-600">
                    {acc.status}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => handleDisconnectGmail(acc._id)}
                  className="text-red-600 hover:underline inline-flex items-center gap-1"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Disconnect</span>
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
          <h2 className="text-sm font-semibold text-slate-900">Custom Categories</h2>
          <form onSubmit={handleAddCategory} className="flex gap-2">
            <input
              type="text"
              value={newCatName}
              onChange={(e) => setNewCatName(e.target.value)}
              placeholder="e.g., Interviews"
              className="flex-1 text-xs border border-slate-200 rounded-lg px-3 py-1.5"
            />
            <button
              type="submit"
              className="px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-medium inline-flex items-center gap-1"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Add</span>
            </button>
          </form>
          <div className="space-y-1.5">
            {customCategories.map((c) => (
              <div key={c._id} className="flex items-center justify-between text-xs py-1">
                <span>{c.name}</span>
                <button
                  type="button"
                  onClick={() => handleDeleteCategory(c._id)}
                  className="text-slate-400 hover:text-red-600"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
          <h2 className="text-sm font-semibold text-slate-900">User Labels</h2>
          <form onSubmit={handleAddLabel} className="flex gap-2">
            <input
              type="text"
              value={newLabelName}
              onChange={(e) => setNewLabelName(e.target.value)}
              placeholder="e.g., Follow-Up"
              className="flex-1 text-xs border border-slate-200 rounded-lg px-3 py-1.5"
            />
            <button
              type="submit"
              className="px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-medium inline-flex items-center gap-1"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Add</span>
            </button>
          </form>
          <div className="space-y-1.5">
            {labels.map((l) => (
              <div key={l._id} className="flex items-center justify-between text-xs py-1">
                <span>{l.name}</span>
                <button
                  type="button"
                  onClick={() => handleDeleteLabel(l._id)}
                  className="text-slate-400 hover:text-red-600"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>

      <form onSubmit={handleSavePreferences} className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
        <h2 className="text-sm font-semibold text-slate-900">AI Reply Default Tone</h2>
        <div className="flex items-center gap-3">
          <select
            value={tone}
            onChange={(e) => setTone(e.target.value)}
            className="text-xs border border-slate-200 rounded-lg px-3 py-1.5 bg-white"
          >
            <option value="formal">Formal</option>
            <option value="friendly">Friendly</option>
            <option value="concise">Concise</option>
          </select>
          <button
            type="submit"
            className="px-3.5 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-medium hover:bg-slate-800"
          >
            Save Preferences
          </button>
        </div>
      </form>
    </div>
  );
};