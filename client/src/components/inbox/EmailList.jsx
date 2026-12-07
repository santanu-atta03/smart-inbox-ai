import { ChevronLeft, ChevronRight, MailOpen, RotateCcw } from 'lucide-react';
import { EmailRow } from './EmailRow';
import { InlineSpinner } from '../common/Loader';

const PRIORITIES = ['All', 'Critical', 'High', 'Medium', 'Low'];
const FOLDERS = [
  { id: 'inbox', label: 'Inbox' },
  { id: 'important', label: 'Important' },
  { id: 'archive', label: 'Archive' },
  { id: 'spam', label: 'Spam' },
  { id: 'trash', label: 'Trash' },
];

// Add bulk action handler inside EmailList
const handleBulkAction = async (action) => {
  if (selectedIds.length === 0) return;
  await axiosClient.post('/emails/bulk', { emailIds: selectedIds, action });
  setSelectedIds([]);
  onBulkComplete?.();
};

export const EmailList = ({
  emails = [],
  pagination = { page: 1, totalPages: 1, totalCount: 0 },
  loading = false,
  selectedEmailId = '',
  onSelectEmail,
  onToggleStar,
  folder = 'inbox',
  onFolderChange,
  priorityFilter = 'All',
  onPriorityFilterChange,
  unreadOnly = false,
  onUnreadOnlyChange,
  onPageChange,
  onResetFilters,
}) => {
  return (
    <div className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col">
      <div className="px-4 py-3 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 bg-slate-50/50">
        <div className="flex flex-wrap items-center gap-1.5">
          {FOLDERS.map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => onFolderChange?.(f.id)}
              className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors ${
                folder === f.id
                  ? 'bg-slate-900 text-white'
                  : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={priorityFilter}
            onChange={(e) => onPriorityFilterChange?.(e.target.value)}
            aria-label="Filter by priority"
            className="text-xs bg-white border border-slate-200 rounded-md px-2.5 py-1.5 text-slate-700 focus:outline-none focus:border-slate-900"
          >
            {PRIORITIES.map((p) => (
              <option key={p} value={p}>
                {p === 'All' ? 'All Priorities' : p}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => onUnreadOnlyChange?.(!unreadOnly)}
            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-medium border transition-colors ${
              unreadOnly
                ? 'bg-slate-900 text-white border-slate-900'
                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
            }`}
          >
            <MailOpen className="h-3.5 w-3.5" />
            <span>Unread</span>
          </button>

          {onResetFilters && (
            <button
              type="button"
              onClick={onResetFilters}
              className="p-1.5 rounded-md text-slate-500 hover:text-slate-900 hover:bg-slate-100"
              title="Reset filters"
              aria-label="Reset filters"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      <div className="divide-y divide-slate-100 min-h-[320px]">
        {loading ? (
          <div className="py-16 flex items-center justify-center gap-2 text-sm text-slate-500">
            <InlineSpinner className="h-4 w-4" />
            <span>Loading emails...</span>
          </div>
        ) : emails.length === 0 ? (
          <div className="py-16 px-4 text-center">
            <p className="text-sm font-medium text-slate-700">No emails match your current view.</p>
            <p className="text-xs text-slate-500 mt-1">
              Sync a connected Gmail account or adjust your folder, category, or search filter.
            </p>
          </div>
        ) : (
          emails.map((item) => (
            <EmailRow
              key={item._id}
              email={item}
              isSelected={item._id === selectedEmailId}
              onSelect={onSelectEmail}
              onToggleStar={onToggleStar}
            />
          ))
        )}
      </div>

      <div className="px-4 py-2.5 border-t border-slate-200 bg-slate-50/50 flex items-center justify-between text-xs text-slate-600">
        <span>
          Showing page <strong className="font-semibold text-slate-900">{pagination.page}</strong> of{' '}
          <strong className="font-semibold text-slate-900">{pagination.totalPages}</strong> ({pagination.totalCount} total)
        </span>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={pagination.page <= 1}
            onClick={() => onPageChange?.(pagination.page - 1)}
            className="p-1.5 rounded-md border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 disabled:opacity-40"
            aria-label="Previous page"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            disabled={pagination.page >= pagination.totalPages}
            onClick={() => onPageChange?.(pagination.page + 1)}
            className="p-1.5 rounded-md border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 disabled:opacity-40"
            aria-label="Next page"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
};