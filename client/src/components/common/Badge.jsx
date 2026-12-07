const PRIORITY_STYLES = {
  Critical: 'bg-red-50 text-red-700 border-red-200',
  High: 'bg-amber-50 text-amber-800 border-amber-200',
  Medium: 'bg-slate-100 text-slate-700 border-slate-200',
  Low: 'bg-zinc-100 text-zinc-600 border-zinc-200',
};

const CATEGORY_STYLES = {
  Work: 'bg-blue-50 text-blue-700 border-blue-200',
  Personal: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Promotions: 'bg-fuchsia-50 text-fuchsia-700 border-fuchsia-200',
  Social: 'bg-sky-50 text-sky-700 border-sky-200',
  Finance: 'bg-teal-50 text-teal-700 border-teal-200',
  Education: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  Updates: 'bg-cyan-50 text-cyan-700 border-cyan-200',
  Spam: 'bg-rose-50 text-rose-700 border-rose-200',
  Other: 'bg-slate-100 text-slate-600 border-slate-200',
};

export const CategoryBadge = ({ category = 'Other' }) => {
  const style = CATEGORY_STYLES[category] || 'bg-slate-100 text-slate-700 border-slate-200';
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-medium border ${style}`}>
      {category}
    </span>
  );
};

export const PriorityBadge = ({ priority = 'Medium' }) => {
  const style = PRIORITY_STYLES[priority] || PRIORITY_STYLES.Medium;
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-medium border ${style}`}>
      {priority}
    </span>
  );
};