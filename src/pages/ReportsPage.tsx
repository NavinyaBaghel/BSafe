import { useMemo, useState } from 'react';
import { FileWarning, Search, ArrowRight } from 'lucide-react';
import {
  getReportsForActor,
  getReportSummaryCounts,
} from '../lib/data/reportsRepo';
import { REPORT_CATEGORIES } from '../lib/data/categoryMap';
import { ReportStatus, SessionUser } from '../lib/data/types';
import { ReportCategory } from '../lib/rules/types';
import { StatusIndicator } from '../components/StatusIndicator';

interface ReportsPageProps {
  user: SessionUser;
  onOpenReport: (reportId: string) => void;
  onNewReport: () => void;
}

const STATUS_FILTERS: Array<'All' | ReportStatus> = [
  'All',
  'Submitted',
  'Under Review',
  'Resolved',
  'Rejected',
];

export function ReportsPage({
  user,
  onOpenReport,
  onNewReport,
}: ReportsPageProps) {
  const [statusFilter, setStatusFilter] = useState<'All' | ReportStatus>('All');
  const [categoryFilter, setCategoryFilter] = useState<'All' | ReportCategory>('All');
  const [searchQuery, setSearchQuery] = useState('');

  const allReports = getReportsForActor(user);
  const counts = getReportSummaryCounts(allReports);

  const filteredReports = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allReports.filter((r) => {
      if (statusFilter !== 'All' && r.status !== statusFilter) return false;
      if (categoryFilter !== 'All' && r.category !== categoryFilter) return false;
      if (q) {
        const hay = `${r.id} ${r.title} ${r.description} ${r.reporterName} ${r.category} ${r.suspiciousContent ?? ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [allReports, statusFilter, categoryFilter, searchQuery]);

  const isReviewer = user.role === 'reviewer';

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-slate-900">
            {isReviewer ? 'Reports Dashboard' : 'My Reports'}
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            {isReviewer
              ? 'Review all citizen fraud reports, filter by status or category, and record triage notes.'
              : 'Track the live status and reviewer notes for cyber fraud incidents you have reported.'}
          </p>
        </div>

        {!isReviewer && (
          <button
            type="button"
            onClick={onNewReport}
            className="inline-flex items-center gap-2 rounded-md bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 transition-colors whitespace-nowrap self-start sm:self-auto"
          >
            <FileWarning className="w-4 h-4" aria-hidden="true" />
            <span>New Fraud Report</span>
          </button>
        )}
      </div>

      {/* Reviewer Summary Cards */}
      {isReviewer && (
        <section
          aria-label="Report status summary"
          className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4"
        >
          {[
            { label: 'Total', value: counts.total, tone: 'text-slate-900', filter: 'All' as const },
            { label: 'Submitted', value: counts.submitted, tone: 'text-blue-700', filter: 'Submitted' as const },
            { label: 'Under Review', value: counts.underReview, tone: 'text-amber-800', filter: 'Under Review' as const },
            { label: 'Resolved', value: counts.resolved, tone: 'text-emerald-800', filter: 'Resolved' as const },
            { label: 'Rejected', value: counts.rejected, tone: 'text-red-700', filter: 'Rejected' as const },
          ].map((card) => (
            <button
              key={card.label}
              type="button"
              onClick={() => setStatusFilter(card.filter)}
              className={`text-left rounded-lg border p-4 transition-colors ${
                statusFilter === card.filter
                  ? 'border-slate-900 bg-white ring-1 ring-slate-900'
                  : 'border-slate-200 bg-white hover:border-slate-300'
              }`}
            >
              <div className="text-xs text-slate-500">{card.label}</div>
              <div className={`mt-1 font-mono text-2xl font-semibold tabular-nums ${card.tone}`}>
                {card.value}
              </div>
            </button>
          ))}
        </section>
      )}

      {/* Filters Toolbar */}
      <section className="rounded-lg border border-slate-200 bg-white p-4 space-y-3">
        <div className="flex flex-col md:flex-row gap-3">
          <div className="relative flex-1">
            <Search
              className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2"
              aria-hidden="true"
            />
            <label htmlFor="reports-search" className="sr-only">
              Search reports
            </label>
            <input
              id="reports-search"
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by Report ID, title, category, or suspicious text..."
              className="w-full rounded-md border border-slate-300 bg-white pl-9 pr-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:outline-none"
            />
          </div>

          <div className="w-full md:w-52">
            <label htmlFor="reports-category-filter" className="sr-only">
              Filter by category
            </label>
            <select
              id="reports-category-filter"
              value={categoryFilter}
              onChange={(e) =>
                setCategoryFilter(e.target.value as 'All' | ReportCategory)
              }
              className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-700 focus:outline-none"
            >
              <option value="All">All Categories</option>
              {REPORT_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter by status">
          {STATUS_FILTERS.map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                statusFilter === st
                  ? 'bg-slate-900 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {st}
            </button>
          ))}
        </div>
      </section>

      {/* Reports Table / List */}
      {filteredReports.length === 0 ? (
        <div className="rounded-lg border border-slate-200 bg-white p-10 text-center space-y-3">
          <p className="text-sm font-semibold text-slate-900">No matching reports found</p>
          <p className="text-sm text-slate-600">
            {allReports.length === 0
              ? 'You have not submitted any cyber fraud reports yet.'
              : 'Try adjusting your status, category, or search filters.'}
          </p>
          {allReports.length === 0 && !isReviewer ? (
            <button
              type="button"
              onClick={onNewReport}
              className="rounded-md bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
            >
              Report Fraud
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                setStatusFilter('All');
                setCategoryFilter('All');
                setSearchQuery('');
              }}
              className="rounded-md border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50"
            >
              Reset Filters
            </button>
          )}
        </div>
      ) : isReviewer ? (
        <div className="rounded-lg border border-slate-200 bg-white overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                <th className="py-3 px-4">Report ID</th>
                <th className="py-3 px-4">Incident</th>
                <th className="py-3 px-4">Category</th>
                <th className="py-3 px-4">Reporter</th>
                <th className="py-3 px-4 text-right">Amount Lost</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-sm">
              {filteredReports.map((report) => (
                <tr
                  key={report.id}
                  className="hover:bg-slate-50/80 transition-colors"
                >
                  <td className="py-3.5 px-4 font-mono text-xs font-medium text-slate-700 whitespace-nowrap">
                    {report.id}
                  </td>
                  <td className="py-3.5 px-4 max-w-xs">
                    <div className="font-medium text-slate-900 truncate">
                      {report.title}
                    </div>
                    <div className="text-xs text-slate-500 font-mono tabular-nums mt-0.5">
                      Incident: {report.incidentDate} · {report.notes.length}{' '}
                      {report.notes.length === 1 ? 'note' : 'notes'}
                    </div>
                  </td>
                  <td className="py-3.5 px-4 text-xs text-slate-700 whitespace-nowrap">
                    {report.category}
                  </td>
                  <td className="py-3.5 px-4 text-xs text-slate-700 whitespace-nowrap">
                    {report.reporterName}
                  </td>
                  <td className="py-3.5 px-4 text-right font-mono text-xs text-slate-800 tabular-nums whitespace-nowrap">
                    {report.amountLost && report.amountLost > 0
                      ? `₹${report.amountLost.toLocaleString('en-IN')}`
                      : '₹0'}
                  </td>
                  <td className="py-3.5 px-4 whitespace-nowrap">
                    <StatusIndicator status={report.status} />
                  </td>
                  <td className="py-3.5 px-4 text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => onOpenReport(report.id)}
                      className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-100 transition-colors"
                    >
                      Open
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="divide-y divide-slate-200 rounded-lg border border-slate-200 bg-white">
          {filteredReports.map((report) => (
            <div
              key={report.id}
              className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-slate-50/70 transition-colors"
            >
              <div className="min-w-0 space-y-1.5">
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                  <span className="font-mono font-semibold text-slate-800">{report.id}</span>
                  <span aria-hidden="true">·</span>
                  <span>{report.category}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">Incident {report.incidentDate}</span>
                  <span aria-hidden="true">·</span>
                  <span>
                    {report.notes.length}{' '}
                    {report.notes.length === 1 ? 'reviewer note' : 'reviewer notes'}
                  </span>
                </div>

                <h3 className="text-base font-semibold text-slate-900">{report.title}</h3>

                {report.notes.length > 0 && (
                  <p className="text-xs text-slate-600 line-clamp-1">
                    Latest update ({report.notes[report.notes.length - 1].reviewerName}):{' '}
                    {report.notes[report.notes.length - 1].note}
                  </p>
                )}
              </div>

              <div className="flex items-center gap-4 shrink-0">
                <StatusIndicator status={report.status} />
                <button
                  type="button"
                  onClick={() => onOpenReport(report.id)}
                  className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-800 hover:bg-slate-100 transition-colors whitespace-nowrap"
                >
                  <span>View Timeline</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
