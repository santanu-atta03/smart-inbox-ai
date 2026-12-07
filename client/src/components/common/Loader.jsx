import { Loader2 } from 'lucide-react';

export const PageLoader = ({ label = 'Loading workspace...' }) => (
    <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50 text-slate-600 gap-3">
        <Loader2 className="h-6 w-6 animate-spin text-slate-900" />
        <p className="text-sm font-medium tracking-tight">{label}</p>
    </div>
);

export const InlineSpinner = ({ className = 'h-4 w-4' }) => (
    <Loader2 className={`animate-spin ${className}`} />
);