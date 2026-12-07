import { useCallback, useEffect, useState } from 'react';
import axiosClient from '../api/axiosClient';
import { EmailList } from '../components/inbox/EmailList';
import { EmailDetailPane } from '../components/inbox/EmailDetailPane';

export const InboxPage = ({
  searchQuery = '',
  activeFilter = { type: 'folder', value: 'inbox' },
  allCategories = [],
  labels = [],
  connectedAccounts = [],
  defaultReplyTone = 'formal',
  refreshSignal = 0,
}) => {
  const [emails, setEmails] = useState([]);
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 20,
    totalCount: 0,
    totalPages: 1,
  });
  const [loading, setLoading] = useState(false);
  const [selectedEmail, setSelectedEmail] = useState(null);
  const [folder, setFolder] = useState('inbox');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [labelFilter, setLabelFilter] = useState('');
  const [priorityFilter, setPriorityFilter] = useState('All');
  const [unreadOnly, setUnreadOnly] = useState(false);

  useEffect(() => {
    setPagination((prev) => ({ ...prev, page: 1 }));
    if (activeFilter.type === 'folder') {
      setFolder(activeFilter.value || 'inbox');
      setCategoryFilter('');
      setLabelFilter('');
    } else if (activeFilter.type === 'category') {
      setFolder('all');
      setCategoryFilter(activeFilter.value || '');
      setLabelFilter('');
    } else if (activeFilter.type === 'label') {
      setFolder('all');
      setCategoryFilter('');
      setLabelFilter(activeFilter.value || '');
    }
  }, [activeFilter]);

  const fetchEmails = useCallback(async () => {
    setLoading(true);
    try {
      const params = {
        page: pagination.page,
        limit: pagination.limit,
        folder,
        ...(categoryFilter ? { category: categoryFilter } : {}),
        ...(labelFilter ? { labelId: labelFilter } : {}),
        ...(priorityFilter !== 'All' ? { priority: priorityFilter } : {}),
        ...(unreadOnly ? { isRead: false } : {}),
        ...(searchQuery.trim() ? { search: searchQuery.trim() } : {}),
      };
      const res = await axiosClient.get('/emails', { params });
      setEmails(res.data?.data?.emails || []);
      if (res.data?.data?.pagination) {
        setPagination((prev) => ({ ...prev, ...res.data.data.pagination }));
      }
    } catch {
      setEmails([]);
    } finally {
      setLoading(false);
    }
  }, [
    pagination.page,
    pagination.limit,
    folder,
    categoryFilter,
    labelFilter,
    priorityFilter,
    unreadOnly,
    searchQuery,
    refreshSignal,
  ]);

  useEffect(() => {
    fetchEmails();
  }, [fetchEmails]);

  const handleSelectEmail = async (item) => {
    setSelectedEmail(item);
    if (!item.isRead) {
      try {
        const res = await axiosClient.patch(`/emails/${item._id}`, { isRead: true });
        const updated = res.data?.data?.email || { ...item, isRead: true };
        setSelectedEmail(updated);
        setEmails((prev) => prev.map((e) => (e._id === updated._id ? updated : e)));
      } catch {
        // Ignore read-state error
      }
    }
  };

  const handleToggleStar = async (item) => {
    try {
      const res = await axiosClient.patch(`/emails/${item._id}`, { isStarred: !item.isStarred });
      const updated = res.data?.data?.email;
      if (updated) {
        setEmails((prev) => prev.map((e) => (e._id === updated._id ? updated : e)));
        if (selectedEmail?._id === updated._id) setSelectedEmail(updated);
      }
    } catch {
      // Ignore star toggle error
    }
  };

  const handleEmailUpdated = (updated) => {
    setEmails((prev) => prev.map((e) => (e._id === updated._id ? updated : e)));
    setSelectedEmail(updated);
  };

  const handleEmailDeleted = (deletedId) => {
    setEmails((prev) => prev.filter((e) => e._id !== deletedId));
    if (selectedEmail?._id === deletedId) setSelectedEmail(null);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">
            {categoryFilter
              ? `${categoryFilter} Emails`
              : folder === 'inbox'
                ? 'Smart Inbox'
                : `${folder.charAt(0).toUpperCase()}${folder.slice(1)}`}
          </h1>
          <p className="text-xs text-slate-500">
            AI-categorized messages, priority triage, feedback corrections, and assisted replies.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        <div className="xl:col-span-7">
          <EmailList
            emails={emails}
            pagination={pagination}
            loading={loading}
            selectedEmailId={selectedEmail?._id || ''}
            onSelectEmail={handleSelectEmail}
            onToggleStar={handleToggleStar}
            folder={folder}
            onFolderChange={(nextFolder) => {
              setFolder(nextFolder);
              setCategoryFilter('');
              setLabelFilter('');
              setPagination((p) => ({ ...p, page: 1 }));
            }}
            priorityFilter={priorityFilter}
            onPriorityFilterChange={(val) => {
              setPriorityFilter(val);
              setPagination((p) => ({ ...p, page: 1 }));
            }}
            unreadOnly={unreadOnly}
            onUnreadOnlyChange={(val) => {
              setUnreadOnly(val);
              setPagination((p) => ({ ...p, page: 1 }));
            }}
            onPageChange={(nextPage) => setPagination((p) => ({ ...p, page: nextPage }))}
            onResetFilters={() => {
              setFolder('inbox');
              setCategoryFilter('');
              setLabelFilter('');
              setPriorityFilter('All');
              setUnreadOnly(false);
              setPagination((p) => ({ ...p, page: 1 }));
            }}
          />
        </div>

        <div className="xl:col-span-5">
          <EmailDetailPane
            email={selectedEmail}
            allCategories={allCategories}
            labels={labels}
            connectedAccounts={connectedAccounts}
            defaultReplyTone={defaultReplyTone}
            onClose={() => setSelectedEmail(null)}
            onEmailUpdated={handleEmailUpdated}
            onEmailDeleted={handleEmailDeleted}
          />
        </div>
      </div>
    </div>
  );
};