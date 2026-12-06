import { Layers } from 'lucide-react';

interface ModulePlaceholderPageProps {
  title: string;
  trackLabel: string;
  issueNumber: number;
  folderPath: string;
  description: string;
  endpoints: string[];
}

export function ModulePlaceholderPage({
  title,
  trackLabel,
  issueNumber,
  folderPath,
  description,
  endpoints,
}: ModulePlaceholderPageProps) {
  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-teal-50 px-3 py-1 text-xs font-semibold text-teal-700">
              <Layers className="h-3.5 w-3.5" />
              {trackLabel} · Issue #{issueNumber}
            </span>
            <h1 className="pt-1 text-2xl font-bold tracking-tight text-slate-900">{title}</h1>
            <p className="max-w-2xl text-sm text-slate-600">{description}</p>
          </div>
          <code className="rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-medium text-slate-700">
            {folderPath}
          </code>
        </div>

        <div className="mt-6 rounded-xl border border-dashed border-slate-300 bg-slate-50 p-5">
          <p className="text-xs font-semibold tracking-wider text-slate-500 uppercase">
            Backend APIs đã sẵn sàng để tích hợp
          </p>
          <ul className="mt-3 grid gap-2 sm:grid-cols-2">
            {endpoints.map((ep) => (
              <li
                key={ep}
                className="rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-xs text-slate-700"
              >
                {ep}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
