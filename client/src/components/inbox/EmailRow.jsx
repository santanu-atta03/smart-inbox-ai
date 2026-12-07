import { Star, Paperclip } from 'lucide-react';
import { CategoryBadge, PriorityBadge } from '../common/Badge';

const formatShortDate = (isoDate) => {
  if (!isoDate) return '';
  const d = new Date(isoDate);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
};

export const EmailRow = ({ email, isSelected = false, onSelect, onToggleStar }) => {
  const senderLabel = email.from?.name || email.from?.email || 'Unknown Sender';

  return (
    <div
      onClick={() => onSelect?.(email)}
      className={`group flex items-start sm:items-center gap-3 px-4 py-3 border-b border-slate-100 cursor-pointer transition-colors ${
        isSelected
          ? 'bg-slate-100/90'
          : email.isRead
            ? 'bg-white hover:bg-slate-50/80'
            : 'bg-slate-50/60 hover:bg-slate-100/60'
      }`}
    >
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onToggleStar?.(email);
        }}
        className="mt-0.5 sm:mt-0 text-slate-400 hover:text-amber-500 transition-colors shrink-0"
        aria-label={email.isStarred ? 'Unstar email' : 'Star email'}
      >
        <Star
          className={`h-4 w-4 ${
            email.isStarred ? 'fill-amber-400 text-amber-400' : ''
          }`}
        />
      </button>

      <div className="min-w-0 flex-1 grid grid-cols-1 sm:grid-cols-12 gap-1 sm:gap-3 items-center">
        <div className="sm:col-span-3 truncate">
          <span
            className={`text-sm truncate block ${
              email.isRead ? 'font-normal text-slate-700' : 'font-semibold text-slate-900'
            }`}
          >
            {senderLabel}
          </span>
        </div>

        <div className="sm:col-span-6 min-w-0">
          <div className="flex items-center gap-1.5 min-w-0">
            <span
              className={`text-sm truncate ${
                email.isRead ? 'font-medium text-slate-800' : 'font-semibold text-slate-950'
              }`}
            >
              {email.subject || '(No Subject)'}
            </span>
            {email.snippet && (
              <span className="hidden md:inline text-xs text-slate-400 truncate">
                — {email.snippet}
              </span>
            )}
          </div>
          {Array.isArray(email.labels) && email.labels.length > 0 && (
            <div className="flex flex-wrap gap-1 mt-1">
              {email.labels.map((lbl) => (
                <span
                  key={lbl._id || lbl}
                  className="inline-flex items-center gap-1 px-1.5 py-0.2 rounded text-[10px] font-medium bg-slate-100 text-slate-700"
                >
                  <span
                    className="h-1.5 w-1.5 rounded-full"
                    style={{ backgroundColor: lbl.color || '#0F172A' }}
                  />
                  {lbl.name || 'Label'}
                </span>
              ))}
            </div>
          )}
        </div>

        <div className="sm:col-span-3 flex items-center justify-between sm:justify-end gap-2 shrink-0">
          <div className="flex items-center gap-1.5">
            <CategoryBadge category={email.category} />
            <PriorityBadge priority={email.priority} />
          </div>
          <span className="text-xs text-slate-400 tabular-nums w-12 text-right">
            {formatShortDate(email.receivedAt)}
          </span>
        </div>
      </div>
    </div>
  );
};