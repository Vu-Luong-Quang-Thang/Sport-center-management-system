import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Clock,
  Eye,
  Filter,
  History,
  RefreshCw,
  RotateCcw,
  Search,
} from 'lucide-react';
import {
  ApiProblemAlert,
  Button,
  EmptyState,
  ModalDialog,
  SectionCard,
  SkeletonCard,
  StatusBadge,
  type StatusTone,
} from '@/components/ui';
import { auditLogApi } from '../api/auditLogApi';
import type { AuditLogItem } from '../types/auditLog';

const ENTITY_TYPE_OPTIONS = [
  { value: '', label: 'Tất cả đối tượng' },
  { value: 'invoice', label: 'Hóa đơn (invoice)' },
  { value: 'subscription', label: 'Gói đăng ký (subscription)' },
  { value: 'user', label: 'Người dùng (user)' },
  { value: 'class', label: 'Lớp học (class)' },
  { value: 'package', label: 'Gói tập (package)' },
  { value: 'facility', label: 'Cơ sở (facility)' },
  { value: 'sport', label: 'Bộ môn (sport)' },
] as const;

function formatVietnamDateTimeSeconds(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return iso;
  }
  return new Intl.DateTimeFormat('vi-VN', {
    timeZone: 'Asia/Ho_Chi_Minh',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).format(date);
}

function getInitials(name: string | null | undefined): string {
  const cleaned = (name ?? 'SYS').trim();
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'SY';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function prettyJson(raw: string | null): string {
  if (!raw || raw.trim().length === 0) {
    return '— Không có dữ liệu —';
  }
  try {
    return JSON.stringify(JSON.parse(raw), null, 2);
  } catch {
    return raw;
  }
}

function computeChangedKeys(oldRaw: string | null, newRaw: string | null): string[] {
  if (!oldRaw || !newRaw) return [];
  try {
    const oldObj = JSON.parse(oldRaw) as Record<string, unknown>;
    const newObj = JSON.parse(newRaw) as Record<string, unknown>;
    if (
      typeof oldObj !== 'object' ||
      oldObj === null ||
      Array.isArray(oldObj) ||
      typeof newObj !== 'object' ||
      newObj === null ||
      Array.isArray(newObj)
    ) {
      return [];
    }
    const keys = new Set([...Object.keys(oldObj), ...Object.keys(newObj)]);
    return Array.from(keys).filter(
      (key) => JSON.stringify(oldObj[key]) !== JSON.stringify(newObj[key]),
    );
  } catch {
    return [];
  }
}

function getActionTone(action: string): StatusTone {
  const lower = action.toLowerCase();
  if (
    lower.includes('cancel') ||
    lower.includes('reject') ||
    lower.includes('deactivat') ||
    lower.includes('suspend') ||
    lower.includes('delete')
  ) {
    return 'rose';
  }
  if (
    lower.includes('collect') ||
    lower.includes('confirm') ||
    lower.includes('approve') ||
    lower.includes('reactivat')
  ) {
    return 'lime';
  }
  if (lower.includes('create') || lower.includes('register')) {
    return 'sky';
  }
  return 'slate';
}

interface AuditLogsPanelProps {
  refreshKey?: number;
}

export function AuditLogsPanel({ refreshKey = 0 }: AuditLogsPanelProps = {}) {
  const [entityType, setEntityType] = useState('');
  const [actionDraft, setActionDraft] = useState('');
  const [actionFilter, setActionFilter] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);

  const [items, setItems] = useState<AuditLogItem[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);
  const [selectedLog, setSelectedLog] = useState<AuditLogItem | null>(null);

  const loadLogs = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const fromParam = fromDate ? `${fromDate}T00:00:00` : undefined;
      let toParam: string | undefined;
      if (toDate) {
        const end = new Date(`${toDate}T00:00:00`);
        if (!Number.isNaN(end.getTime())) {
          end.setDate(end.getDate() + 1);
          const yyyy = end.getFullYear();
          const mm = String(end.getMonth() + 1).padStart(2, '0');
          const dd = String(end.getDate()).padStart(2, '0');
          toParam = `${yyyy}-${mm}-${dd}T00:00:00`;
        }
      }

      const data = await auditLogApi.list({
        entityType: entityType || undefined,
        action: actionFilter || undefined,
        from: fromParam,
        to: toParam,
        page,
        pageSize,
      });

      setItems(data.items);
      setTotalCount(data.totalCount);
      setTotalPages(data.totalPages);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, [entityType, actionFilter, fromDate, toDate, page, pageSize]);

  useEffect(() => {
    void loadLogs();
  }, [loadLogs, refreshKey]);

  const handleSearchSubmit = (event: FormEvent) => {
    event.preventDefault();
    setPage(1);
    setActionFilter(actionDraft.trim());
  };

  const handleReset = () => {
    setEntityType('');
    setActionDraft('');
    setActionFilter('');
    setFromDate('');
    setToDate('');
    setPage(1);
    setPageSize(20);
  };

  const hasActiveFilters = Boolean(entityType || actionFilter || fromDate || toDate);

  const changedKeys = useMemo(
    () => (selectedLog ? computeChangedKeys(selectedLog.oldValue, selectedLog.newValue) : []),
    [selectedLog],
  );

  return (
    <div className="space-y-5">
      {/* Filter & Search Bar */}
      <SectionCard
        title="Nhật ký thao tác & kiểm toán hệ thống"
        subtitle="Toàn bộ lịch sử biến động hóa đơn, thanh toán VNPay, vòng đời gói tập và phân quyền."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {hasActiveFilters ? (
              <Button
                size="sm"
                variant="ghost"
                onClick={handleReset}
                leftIcon={<RotateCcw className="h-3.5 w-3.5" />}
              >
                Xóa lọc
              </Button>
            ) : null}
            <Button
              size="sm"
              variant="secondary"
              onClick={() => void loadLogs()}
              disabled={loading}
              leftIcon={<RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />}
            >
              Làm mới
            </Button>
            <StatusBadge label={`${totalCount} bản ghi`} tone="lime" size="md" dot={false} />
          </div>
        }
      >
        <form onSubmit={handleSearchSubmit} className="grid gap-3 lg:grid-cols-12 lg:items-end">
          <div className="space-y-1.5 lg:col-span-4">
            <label htmlFor="audit-action-search" className="scms-label">
              Tìm theo hành động
            </label>
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[var(--scms-text-muted)]" />
              <input
                id="audit-action-search"
                type="text"
                value={actionDraft}
                onChange={(e) => setActionDraft(e.target.value)}
                placeholder="VD: invoice.collected, subscription..."
                className="scms-input pl-10"
              />
            </div>
          </div>

          <div className="space-y-1.5 lg:col-span-2">
            <label htmlFor="audit-entity-type" className="scms-label flex items-center gap-1">
              <Filter className="h-3 w-3 text-[var(--scms-accent-text)]" />
              Đối tượng
            </label>
            <select
              id="audit-entity-type"
              value={entityType}
              onChange={(e) => {
                setEntityType(e.target.value);
                setPage(1);
              }}
              className="scms-select"
            >
              {ENTITY_TYPE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5 lg:col-span-2">
            <label htmlFor="audit-from-date" className="scms-label">
              Từ ngày
            </label>
            <input
              id="audit-from-date"
              type="date"
              value={fromDate}
              onChange={(e) => {
                setFromDate(e.target.value);
                setPage(1);
              }}
              className="scms-input"
            />
          </div>

          <div className="space-y-1.5 lg:col-span-2">
            <label htmlFor="audit-to-date" className="scms-label">
              Đến ngày
            </label>
            <input
              id="audit-to-date"
              type="date"
              value={toDate}
              onChange={(e) => {
                setToDate(e.target.value);
                setPage(1);
              }}
              className="scms-input"
            />
          </div>

          <div className="flex items-end gap-2 lg:col-span-2">
            <select
              value={pageSize}
              onChange={(e) => {
                setPageSize(Number(e.target.value));
                setPage(1);
              }}
              aria-label="Số dòng mỗi trang"
              className="scms-select w-20 shrink-0"
            >
              <option value={10}>10</option>
              <option value={20}>20</option>
              <option value={50}>50</option>
            </select>
            <Button type="submit" variant="primary" fullWidth>
              Tìm kiếm
            </Button>
          </div>
        </form>
      </SectionCard>

      {error ? (
        <ApiProblemAlert error={error} fallback="Không thể tải nhật ký hệ thống." />
      ) : null}

      {/* Audit Logs Table */}
      <SectionCard noPadding>
        {loading ? (
          <div className="space-y-3 p-5">
            <SkeletonCard lines={2} />
            <SkeletonCard lines={2} />
          </div>
        ) : items.length === 0 ? (
          <EmptyState
            icon={History}
            title="Không có bản ghi nhật ký phù hợp"
            description="Thử thay đổi bộ lọc đối tượng hoặc khoảng thời gian để xem thêm lịch sử thao tác."
            className="border-0 bg-transparent"
          />
        ) : (
          <>
            <div className="scms-table-wrap rounded-none border-x-0 border-t-0">
              <table className="scms-table min-w-[780px]">
                <thead>
                  <tr>
                    <th className="scms-th">Thời gian (UTC+7)</th>
                    <th className="scms-th">Người thực hiện</th>
                    <th className="scms-th">Hành động</th>
                    <th className="scms-th">Đối tượng</th>
                    <th className="scms-th">Mã thực thể</th>
                    <th className="scms-th text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((log) => (
                    <tr key={log.id} className="scms-tr">
                      <td className="scms-td whitespace-nowrap">
                        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--scms-text-secondary)] tabular-nums">
                          <Clock className="h-3.5 w-3.5 text-[var(--scms-text-muted)]" />
                          {formatVietnamDateTimeSeconds(log.createdAtUtc)}
                        </span>
                      </td>
                      <td className="scms-td">
                        <div className="flex items-center gap-2.5">
                          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[var(--scms-accent-border)] bg-[var(--scms-accent-bg)] text-xs font-bold text-[var(--scms-accent-text)]">
                            {getInitials(log.actorName)}
                          </div>
                          <div className="min-w-0">
                            <p className="truncate text-xs font-semibold text-[var(--scms-text)]">
                              {log.actorName ?? 'Hệ thống / VNPay'}
                            </p>
                            <p className="truncate font-mono text-[11px] text-[var(--scms-text-muted)]">
                              {log.actorEmail ??
                                (log.actorId ? `${log.actorId.slice(0, 8)}...` : 'Automated')}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="scms-td">
                        <StatusBadge
                          label={log.action}
                          tone={getActionTone(log.action)}
                          className="font-mono"
                        />
                      </td>
                      <td className="scms-td">
                        <span className="rounded-[var(--scms-radius-btn)] border border-[var(--scms-border)] bg-[var(--scms-surface-alt)] px-2.5 py-1 font-mono text-xs font-medium text-[var(--scms-text-secondary)]">
                          {log.entityType}
                        </span>
                      </td>
                      <td className="scms-td font-mono text-xs text-[var(--scms-text-muted)]">
                        {log.entityId ? `${log.entityId.slice(0, 8).toUpperCase()}…` : '—'}
                      </td>
                      <td className="scms-td text-right">
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => setSelectedLog(log)}
                          leftIcon={<Eye className="h-3.5 w-3.5" />}
                        >
                          Chi tiết
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {totalPages > 1 ? (
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--scms-border)] px-6 py-3.5 text-xs text-[var(--scms-text-muted)]">
                <span className="tabular-nums">
                  Trang <strong className="text-[var(--scms-text)]">{page}</strong> / {totalPages} ·
                  Tổng <strong className="text-[var(--scms-text)]">{totalCount}</strong> bản ghi
                </span>
                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={page <= 1 || loading}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    leftIcon={<ChevronLeft className="h-3.5 w-3.5" />}
                  >
                    Trước
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={page >= totalPages || loading}
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    rightIcon={<ChevronRight className="h-3.5 w-3.5" />}
                  >
                    Sau
                  </Button>
                </div>
              </div>
            ) : null}
          </>
        )}
      </SectionCard>

      {/* Before / After JSON Diff Modal (Figma S65) */}
      <ModalDialog
        open={selectedLog !== null}
        onClose={() => setSelectedLog(null)}
        title={
          selectedLog
            ? `Chi tiết bản ghi kiểm toán · ${selectedLog.entityType}`
            : 'Chi tiết bản ghi kiểm toán'
        }
        subtitle={selectedLog ? selectedLog.action : undefined}
        maxWidth="2xl"
        footer={
          <Button variant="secondary" onClick={() => setSelectedLog(null)}>
            Đóng cửa sổ
          </Button>
        }
      >
        {selectedLog ? (
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-3">
              <div className="rounded-[var(--scms-radius-card)] border border-[var(--scms-border)] bg-[var(--scms-surface-alt)] p-3.5">
                <p className="text-[var(--scms-text-muted)]">Thời gian (UTC+7)</p>
                <p className="mt-1 font-bold text-[var(--scms-text)] tabular-nums">
                  {formatVietnamDateTimeSeconds(selectedLog.createdAtUtc)}
                </p>
              </div>
              <div className="rounded-[var(--scms-radius-card)] border border-[var(--scms-border)] bg-[var(--scms-surface-alt)] p-3.5">
                <p className="text-[var(--scms-text-muted)]">Người thực hiện</p>
                <p className="mt-1 font-bold text-[var(--scms-text)]">
                  {selectedLog.actorName ?? 'Hệ thống / VNPay'}
                </p>
                {selectedLog.actorEmail ? (
                  <p className="mt-0.5 truncate font-mono text-[11px] text-[var(--scms-text-muted)]">
                    {selectedLog.actorEmail}
                  </p>
                ) : null}
              </div>
              <div className="rounded-[var(--scms-radius-card)] border border-[var(--scms-border)] bg-[var(--scms-surface-alt)] p-3.5">
                <p className="text-[var(--scms-text-muted)]">Entity ID / IP</p>
                <p className="mt-1 break-all font-mono font-bold text-[var(--scms-accent-text)]">
                  {selectedLog.entityId ?? '—'}
                </p>
                {selectedLog.ipAddress ? (
                  <p className="mt-0.5 font-mono text-[11px] text-[var(--scms-text-muted)]">
                    IP: {selectedLog.ipAddress}
                  </p>
                ) : null}
              </div>
            </div>

            {changedKeys.length > 0 ? (
              <div className="flex flex-wrap items-center gap-2 rounded-[var(--scms-radius-card)] border border-[var(--scms-info-border)] bg-[var(--scms-info-bg)] px-3.5 py-2.5 text-xs">
                <span className="font-bold text-[var(--scms-info-text)]">Trường thay đổi:</span>
                {changedKeys.map((key) => (
                  <span
                    key={key}
                    className="rounded-md border border-[var(--scms-info-border)] bg-[var(--scms-surface)] px-2 py-0.5 font-mono text-[11px] font-semibold text-[var(--scms-text)]"
                  >
                    {key}
                  </span>
                ))}
              </div>
            ) : null}

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div>
                <p className="mb-1.5 text-xs font-bold tracking-wider text-[var(--scms-warn-text)] uppercase">
                  Giá trị trước (Before / OldValue)
                </p>
                <pre className="max-h-72 overflow-auto rounded-[var(--scms-radius-card)] border border-[var(--scms-warn-border)] bg-[var(--scms-surface-alt)] p-4 font-mono text-xs text-[var(--scms-text)]">
                  {prettyJson(selectedLog.oldValue)}
                </pre>
              </div>
              <div>
                <p className="mb-1.5 text-xs font-bold tracking-wider text-[var(--scms-accent-text)] uppercase">
                  Giá trị sau (After / NewValue)
                </p>
                <pre className="max-h-72 overflow-auto rounded-[var(--scms-radius-card)] border border-[var(--scms-accent-border)] bg-[var(--scms-surface-alt)] p-4 font-mono text-xs text-[var(--scms-text)]">
                  {prettyJson(selectedLog.newValue)}
                </pre>
              </div>
            </div>
          </div>
        ) : null}
      </ModalDialog>
    </div>
  );
}
