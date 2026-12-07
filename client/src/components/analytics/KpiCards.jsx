export const KpiCards = ({ summary = {} }) => {
  const {
    totalEmails = 0,
    unreadEmails = 0,
    spamEmails = 0,
    spamRatePercent = 0,
    readRatePercent = 0,
  } = summary;

  const cards = [
    { label: 'Total Emails', value: totalEmails, sub: 'Active non-trashed' },
    { label: 'Unread', value: unreadEmails, sub: `${readRatePercent}% read rate` },
    { label: 'Spam Flagged', value: spamEmails, sub: `${spamRatePercent}% spam rate` },
    { label: 'Read Rate', value: `${readRatePercent}%`, sub: 'Inbox engagement' },
  ];

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      {cards.map((card) => (
        <div key={card.label} className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs font-medium text-slate-500">{card.label}</p>
          <p className="text-2xl font-semibold text-slate-900 mt-1 tabular-nums">{card.value}</p>
          <p className="text-[11px] text-slate-400 mt-1">{card.sub}</p>
        </div>
      ))}
    </div>
  );
};