import { useEffect, useState } from 'react';
import { Archive, Trash2, ShieldAlert, CheckCheck, X } from 'lucide-react';
import axiosClient from '../../api/axiosClient';
import { CategoryBadge, PriorityBadge } from '../common/Badge';
import { ReplyComposer } from './ReplyComposer';
import { InlineSpinner } from '../common/Loader';

const PRIORITIES = ['Critical', 'High', 'Medium', 'Low'];

export const EmailDetailPane = ({
  email,
  allCategories = [],
  labels = [],
  connectedAccounts = [],
  defaultReplyTone = 'formal',
  onClose,
  onEmailUpdated,
  onEmailDeleted,
}) => {
  const [selectedCategory, setSelectedCategory] = useState('Other');
  const [selectedPriority, setSelectedPriority] = useState('Medium');
  const [selectedSpam, setSelectedSpam] = useState(false);
  const [submittingFeedback, setSubmittingFeedback] = useState(false);
  const [statusNote, setStatusNote] = useState('');

  useEffect(() => {
    if (!email) return;
    setSelectedCategory(email.category || 'Other');
    setSelectedPriority(email.priority || 'Medium');
    setSelectedSpam(Boolean(email.isSpam));
    setStatusNote('');
  }, [email]);

  if (!email) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-slate-400 text-sm h-full flex items-center justify-center">
        Select an email from the list to read, adjust AI tags, or draft a reply.
      </div>
    );
  }

  const handleSaveFeedback = async () => {
    setSubmittingFeedback(true);
    setStatusNote('');
    try {
      const res = await axiosClient.post('/ai/feedback', {
        emailId: email._id,
        correctedCategory: selectedCategory,
        correctedPriority: selectedPriority,
        correctedIsSpam: selectedSpam,
      });
      setStatusNote(
        'Saved to training feedback dataset. Model weights update when a retraining run executes.'
      );
      if (res.data?.data?.email) {
        onEmailUpdated?.(res.data.data.email);
      }
    } catch (err) {
      setStatusNote(err.response?.data?.error || 'Failed to save feedback.');
    } finally {
      setSubmittingFeedback(false);
    }
  };

  const handleQuickPatch = async (patchPayload) => {
    try {
      const res = await axiosClient.patch(`/emails/${email._id}`, patchPayload);
      if (res.data?.data?.email) {
        onEmailUpdated?.(res.data.data.email);
      }
    } catch (err) {
      setStatusNote(err.response?.data?.error || 'Failed to update email.');
    }
  };

  const handleDelete = async () => {
    try {
      await axiosClient.delete(`/emails/${email._id}`);
      onEmailDeleted?.(email._id);
    } catch (err) {
      setStatusNote(err.response?.data?.error || 'Failed to delete email.');
    }
  };

  const currentLabelIds = new Set(
    (email.labels || []).map((l) => (typeof l === 'string' ? l : l._id))
  );

  const toggleLabelOnEmail = async (labelId) => {
    const nextIds = new Set(currentLabelIds);
    if (nextIds.has(labelId)) {
      nextIds.delete(labelId);
    } else {
      nextIds.add(labelId);
    }
    await handleQuickPatch({ labelIds: [...nextIds] });
  };

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
      <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-100">
        <div className="min-w-0">
          <h2 className="text-base font-semibold text-slate-900 break-words">
            {email.subject || '(No Subject)'}
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            From: <strong className="font-medium text-slate-800">{email.from?.name || email.from?.email}</strong>{' '}
            &lt;{email.from?.email}&gt;
          </p>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="p-1.5 rounded-lg text-slate-400 hover:text-slate-900 hover:bg-slate-100"
          aria-label="Close detail"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <CategoryBadge category={email.category} />
          <PriorityBadge priority={email.priority} />
          <span className="text-[11px] text-slate-500 bg-slate-100 px-2 py-0.5 rounded-md tabular-nums">
            Conf: {Math.round((email.categoryConfidence || 0) * 100)}%
          </span>
          <span className="text-[11px] text-slate-500 bg-slate-100 px-2 py-0.5 rounded-md tabular-nums">
            Spam: {Math.round((email.spamScore || 0) * 100)}%
          </span>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => handleQuickPatch({ isRead: !email.isRead })}
            className="p-1.5 rounded-md text-slate-600 hover:bg-slate-100"
            title={email.isRead ? 'Mark unread' : 'Mark read'}
          >
            <CheckCheck className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => handleQuickPatch({ isArchived: !email.isArchived })}
            className="p-1.5 rounded-md text-slate-600 hover:bg-slate-100"
            title="Archive"
          >
            <Archive className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => handleQuickPatch({ isSpam: !email.isSpam })}
            className="p-1.5 rounded-md text-slate-600 hover:bg-slate-100"
            title="Toggle spam"
          >
            <ShieldAlert className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={handleDelete}
            className="p-1.5 rounded-md text-red-600 hover:bg-red-50"
            title="Delete permanently"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="text-xs leading-relaxed text-slate-700 whitespace-pre-line bg-slate-50/70 border border-slate-100 rounded-lg p-3.5 max-h-64 overflow-y-auto">
        {email.bodyText || email.snippet || '(Empty body)'}
      </div>

      {labels.length > 0 && (
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
            Labels
          </p>
          <div className="flex flex-wrap gap-1.5">
            {labels.map((lbl) => {
              const active = currentLabelIds.has(lbl._id);
              return (
                <button
                  key={lbl._id}
                  type="button"
                  onClick={() => toggleLabelOnEmail(lbl._id)}
                  className={`px-2 py-0.5 rounded-md text-xs font-medium border transition-colors ${
                    active
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  {lbl.name}
                </button>
              );
            })}
          </div>
        </div>
      )}

      <div className="pt-3 border-t border-slate-200 space-y-2.5">
        <p className="text-xs font-semibold uppercase tracking-wider text-slate-600">
          AI Classification Feedback
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <select
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            className="text-xs border border-slate-200 rounded-lg px-2.5 py-1.5 bg-white"
          >
            {allCategories.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>

          <select
            value={selectedPriority}
            onChange={(e) => setSelectedPriority(e.target.value)}
            className="text-xs border border-slate-200 rounded-lg px-2.5 py-1.5 bg-white"
          >
            {PRIORITIES.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center justify-between gap-2">
          <label className="flex items-center gap-1.5 text-xs text-slate-600 cursor-pointer">
            <input
              type="checkbox"
              checked={selectedSpam}
              onChange={(e) => setSelectedSpam(e.target.checked)}
              className="rounded border-slate-300"
            />
            <span>Mark as Spam</span>
          </label>

          <button
            type="button"
            onClick={handleSaveFeedback}
            disabled={submittingFeedback}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-slate-300 bg-white text-slate-900 hover:bg-slate-50 disabled:opacity-60"
          >
            {submittingFeedback && <InlineSpinner className="h-3.5 w-3.5" />}
            <span>Save Feedback</span>
          </button>
        </div>

        {statusNote && <p className="text-[11px] text-slate-600">{statusNote}</p>}
      </div>

      <ReplyComposer
        email={email}
        connectedAccounts={connectedAccounts}
        defaultTone={defaultReplyTone}
        onSentSuccess={() => setStatusNote('Reply dispatched via Gmail API.')}
      />
    </div>
  );
};