import { useEffect, useState } from 'react';
import { Sparkles, Send, ShieldCheck } from 'lucide-react';
import axiosClient from '../../api/axiosClient';
import { InlineSpinner } from '../common/Loader';

const TONES = [
  { id: 'formal', label: 'Formal' },
  { id: 'friendly', label: 'Friendly' },
  { id: 'concise', label: 'Concise' },
];

export const ReplyComposer = ({
  email,
  connectedAccounts = [],
  defaultTone = 'formal',
  onSentSuccess,
}) => {
  const [tone, setTone] = useState(defaultTone);
  const [drafts, setDrafts] = useState({ formal: '', friendly: '', concise: '' });
  const [replySubject, setReplySubject] = useState('');
  const [draftText, setDraftText] = useState('');
  const [generating, setGenerating] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [sending, setSending] = useState(false);
  const [feedbackMsg, setFeedbackMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const activeAccount =
    connectedAccounts.find((a) => a.status === 'active') || connectedAccounts[0];

  useEffect(() => {
    setTone(defaultTone || 'formal');
    setDrafts({ formal: '', friendly: '', concise: '' });
    setDraftText('');
    setReplySubject(email?.subject ? `Re: ${email.subject.replace(/^re\s*:\s*/i, '')}` : 'Re:');
    setConfirmed(false);
    setFeedbackMsg('');
    setErrorMsg('');
  }, [email?._id, defaultTone]);

  const handleGenerateDrafts = async () => {
    if (!email?._id) return;
    setGenerating(true);
    setErrorMsg('');
    setFeedbackMsg('');
    try {
      const res = await axiosClient.post('/ai/suggest-reply', {
        emailId: email._id,
      });
      const data = res.data.data;
      setDrafts(data.drafts || {});
      setReplySubject(data.replySubject || replySubject);
      setDraftText(data.drafts?.[tone] || data.drafts?.formal || '');
      setConfirmed(false);
    } catch (err) {
      setErrorMsg(err.response?.data?.error || 'Failed to generate AI reply drafts.');
    } finally {
      setGenerating(false);
    }
  };

  const handleSelectTone = (nextTone) => {
    setTone(nextTone);
    if (drafts[nextTone]) {
      setDraftText(drafts[nextTone]);
      setConfirmed(false);
    }
  };

  const handleSendEmail = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setFeedbackMsg('');

    if (!activeAccount?._id) {
      setErrorMsg('Connect a Gmail account in Settings before sending emails.');
      return;
    }

    if (!confirmed) {
      setErrorMsg('Please check the confirmation box after reviewing your message before sending.');
      return;
    }

    setSending(true);
    try {
      await axiosClient.post('/gmail/send', {
        accountId: activeAccount._id,
        to: email.from?.email,
        subject: replySubject,
        body: draftText,
        threadId: email.threadId || '',
        confirmed: true,
      });
      setFeedbackMsg(`Sent via ${activeAccount.providerEmail} after your confirmation.`);
      setConfirmed(false);
      onSentSuccess?.();
    } catch (err) {
      setErrorMsg(err.response?.data?.error || 'Unable to send email.');
    } finally {
      setSending(false);
    }
  };

  if (!email) return null;

  return (
    <div className="mt-5 pt-5 border-t border-slate-200 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold uppercase tracking-wider text-slate-600 flex items-center gap-1.5">
          <Sparkles className="h-3.5 w-3.5 text-slate-900" />
          AI Response Suggestions
        </span>

        <button
          type="button"
          onClick={handleGenerateDrafts}
          disabled={generating}
          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium bg-slate-900 text-white hover:bg-slate-800 disabled:opacity-60 transition-colors"
        >
          {generating ? <InlineSpinner className="h-3.5 w-3.5" /> : <Sparkles className="h-3.5 w-3.5" />}
          <span>{generating ? 'Drafting...' : 'Generate Drafts'}</span>
        </button>
      </div>

      <div className="flex items-center gap-1.5">
        {TONES.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => handleSelectTone(t.id)}
            className={`px-2.5 py-1 rounded-md text-xs font-medium border transition-colors ${
              tone === t.id
                ? 'bg-slate-900 text-white border-slate-900'
                : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {errorMsg && (
        <div className="px-3 py-2 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
          {errorMsg}
        </div>
      )}

      {feedbackMsg && (
        <div className="px-3 py-2 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800">
          {feedbackMsg}
        </div>
      )}

      <form onSubmit={handleSendEmail} className="space-y-2.5">
        <div>
          <label className="block text-[11px] font-medium text-slate-500 mb-1">
            To: {email.from?.email}
          </label>
          <input
            type="text"
            value={replySubject}
            onChange={(e) => setReplySubject(e.target.value)}
            placeholder="Subject"
            className="w-full px-3 py-1.5 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-slate-900"
          />
        </div>

        <textarea
          rows={5}
          value={draftText}
          onChange={(e) => {
            setDraftText(e.target.value);
            setConfirmed(false);
          }}
          placeholder="Click 'Generate Drafts' for AI suggestions or write your reply here..."
          className="w-full px-3 py-2 text-xs leading-relaxed border border-slate-200 rounded-lg focus:outline-none focus:border-slate-900"
        />

        <label className="flex items-start gap-2 text-xs text-slate-600 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={confirmed}
            onChange={(e) => setConfirmed(e.target.checked)}
            className="mt-0.5 rounded border-slate-300 text-slate-900 focus:ring-slate-900"
          />
          <span className="flex items-center gap-1">
            <ShieldCheck className="h-3.5 w-3.5 text-slate-700 shrink-0" />
            I reviewed this message and confirm sending it.
          </span>
        </label>

        <button
          type="submit"
          disabled={sending || !draftText.trim() || !confirmed}
          className="w-full py-2 px-3 rounded-lg bg-slate-900 text-white text-xs font-medium hover:bg-slate-800 disabled:opacity-45 flex items-center justify-center gap-1.5 transition-colors"
        >
          {sending ? <InlineSpinner className="h-3.5 w-3.5" /> : <Send className="h-3.5 w-3.5" />}
          <span>{sending ? 'Sending...' : 'Send Confirmed Reply'}</span>
        </button>
      </form>
    </div>
  );
};