import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Building2,
  FileSearch,
  Loader2,
  MapPin,
  Phone,
  RefreshCw,
  RotateCcw,
  ScrollText,
  Shield,
} from 'lucide-react';
import { AlertBanner } from '@/components/ui/AlertBanner';
import { catalogApi } from '@/features/catalog/api/catalogApi';
import type { FacilityItem } from '@/features/catalog/types/catalog';
import { ApiError } from '@/lib/apiClient';
import { classBookingReportApi } from '../api/classBookingReportApi';
import { formatDateTimeVn } from '../components/reportFormatters';
import type { AuditLogItem } from '../types/classBookingReport';

type SettingsTab = 'audit' | 'rbac' | 'facilities';

const PAGE_SIZE = 15;

const RBAC_MATRIX = [
  {
    role: 'Quản lý trung tâm (Center Manager)',
    flow1: 'Toàn quyền tài khoản, phân quyền, gói tập & kích hoạt',
    flow2: 'Toàn quyền bộ môn, cơ sở, tạo lớp & duyệt đề xuất HLV',
    flow3: 'Thu ngân, hóa đơn, toàn bộ báo cáo & nhật ký audit',
    flow4: 'Giám sát lịch tập trung tâm',
  },
  {
    role: 'Lễ tân (Receptionist)',
    flow1: 'Đăng ký khách tại quầy, tra cứu & hỗ trợ gói tập',
    flow2: 'Tra cứu lớp, đặt/hủy lớp hộ hội viên',
    flow3: 'Lập hóa đơn, thu tiền mặt/chuyển khoản & in biên nhận',
    flow4: 'Tiếp nhận hỗ trợ hội viên tại quầy',
  },
  {
    role: 'Huấn luyện viên (Coach)',
    flow1: 'Cập nhật hồ sơ cá nhân & chứng chỉ',
    flow2: 'Xem lịch giảng dạy, danh sách lớp & gửi đề xuất mở lớp',
    flow3: 'Không có quyền tài chính hoặc báo cáo',
    flow4: 'Theo dõi sĩ số học viên lớp phụ trách',
  },
  {
    role: 'Hội viên (Member)',
    flow1: 'Đăng ký, quản lý hồ sơ, mua mới & gia hạn gói',
    flow2: 'Khám phá lớp, đặt chỗ, danh sách chờ & lịch cá nhân',
    flow3: 'Xem lịch sử hóa đơn cá nhân',
    flow4: 'Xem lịch lớp đã đăng ký',
  },
] as const;

function summarizeAuditChange(oldValue: string | null, newValue: string | null): string {
  if (!oldValue && !newValue) return '—';
  const shorten = (raw: string) => (raw.length > 90 ? `${raw.slice(0, 87)}...` : raw);
  if (oldValue && newValue) return `${shorten(oldValue)} → ${shorten(newValue)}`;
  return shorten(newValue ?? oldValue ?? '');
}

export function ManagerSettingsPage() {
  const [activeTab, setActiveTab] = useState<SettingsTab>('audit');

  // Audit Log state
  const [entityType, setEntityType] = useState('');
  const [action, setAction] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [page, setPage] = useState(1);
  const [logs, setLogs] = useState<AuditLogItem[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loadingLogs, setLoadingLogs] = useState(true);
  const [logsError, setLogsError] = useState<string | null>(null);

  // Facilities snapshot state
  const [facilities, setFacilities] = useState<FacilityItem[]>([]);
  const [loadingFacilities, setLoadingFacilities] = useState(false);
  const [facilitiesError, setFacilitiesError] = useState<string | null>(null);

  const loadAuditLogs = useCallback(async () => {
    setLoadingLogs(true);
    setLogsError(null);
    try {
      const result = await classBookingReportApi.getAuditLogs({
        entityType: entityType.trim() || undefined,
        action: action.trim() || undefined,
        from: fromDate ? `${fromDate}T00:00:00+07:00` : undefined,
        to: toDate ? `${toDate}T23:59:59+07:00` : undefined,
        page,
        pageSize: PAGE_SIZE,
      });
      setLogs(result.items);
      setTotalCount(result.totalCount);
      setTotalPages(Math.max(1, result.totalPages || 1));
    } catch (err: unknown) {
      setLogsError(err instanceof ApiError ? err.message : 'Không thể tải nhật ký hệ thống.');
    } finally {
      setLoadingLogs(false);
    }
  }, [action, entityType, fromDate, page, toDate]);

  const loadFacilities = useCallback(async () => {
    setLoadingFacilities(true);
    setFacilitiesError(null);
    try {
      setFacilities(await catalogApi.getFacilities(true));
    } catch (err: unknown) {
      setFacilitiesError(err instanceof ApiError ? err.message : 'Không thể tải danh sách cơ sở.');
    } finally {
      setLoadingFacilities(false);
    }
  }, []);

  useEffect(() => {
    if (activeTab === 'audit') {
      void loadAuditLogs();
    } else if (activeTab === 'facilities' && facilities.length === 0) {
      void loadFacilities();
    }
  }, [activeTab, facilities.length, loadAuditLogs, loadFacilities]);

  const handleResetAuditFilters = () => {
    setEntityType('');
    setAction('');
    setFromDate('');
    setToDate('');
    setPage(1);
  };

  return (
    <div className="space-y-6">
      <div>
        <p className="text-[11px] font-extrabold tracking-[1.5px] text-emerald-600 uppercase">
          Quản trị hệ thống · Center Manager
        </p>
        <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
          Cài đặt & Nhật ký hệ thống
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Tra cứu nhật ký thao tác (Audit Log), kiểm tra ma trận phân quyền RBAC và danh sách cơ sở đang vận hành.
        </p>
      </div>

      <div className="flex flex-col gap-6 lg:flex-row">
        {/* Vertical Tab Rail */}
        <aside className="flex shrink-0 flex-row gap-2 overflow-x-auto rounded-2xl border border-slate-200 bg-white p-3 shadow-xs lg:w-64 lg:flex-col">
          {(
            [
              { id: 'audit', label: 'Nhật ký hệ thống', icon: ScrollText },
              { id: 'rbac', label: 'Phân quyền (RBAC)', icon: Shield },
              { id: 'facilities', label: 'Cơ sở & Chi nhánh', icon: Building2 },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex shrink-0 items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-left text-sm transition-colors ${
                  isActive
                    ? 'bg-slate-900 font-bold text-white shadow-xs'
                    : 'font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                <Icon className={`h-4 w-4 ${isActive ? 'text-emerald-400' : 'text-slate-400'}`} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </aside>

        {/* Main Panel */}
        <div className="min-w-0 flex-1 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
          {activeTab === 'audit' ? (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-lg font-extrabold text-slate-900">Nhật ký thao tác (Audit Logs)</h2>
                  <p className="text-xs text-slate-500">
                    Ghi nhận tự động từ Backend cho các thay đổi tài khoản, hóa đơn, gói tập và lớp học.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void loadAuditLogs()}
                  disabled={loadingLogs}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${loadingLogs ? 'animate-spin' : ''}`} />
                  Làm mới
                </button>
              </div>

              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
                <input
                  type="text"
                  value={entityType}
                  onChange={(e) => {
                    setEntityType(e.target.value);
                    setPage(1);
                  }}
                  placeholder="Loại đối tượng (VD: User, Invoice)..."
                  className="rounded-xl border border-slate-300 px-3 py-2 text-xs focus:border-emerald-500 focus:outline-none"
                />
                <input
                  type="text"
                  value={action}
                  onChange={(e) => {
                    setAction(e.target.value);
                    setPage(1);
                  }}
                  placeholder="Hành động (VD: update, collect)..."
                  className="rounded-xl border border-slate-300 px-3 py-2 text-xs focus:border-emerald-500 focus:outline-none"
                />
                <input
                  type="date"
                  aria-label="Từ ngày"
                  value={fromDate}
                  onChange={(e) => {
                    setFromDate(e.target.value);
                    setPage(1);
                  }}
                  className="rounded-xl border border-slate-300 px-3 py-2 text-xs focus:border-emerald-500 focus:outline-none"
                />
                <input
                  type="date"
                  aria-label="Đến ngày"
                  value={toDate}
                  onChange={(e) => {
                    setToDate(e.target.value);
                    setPage(1);
                  }}
                  className="rounded-xl border border-slate-300 px-3 py-2 text-xs focus:border-emerald-500 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleResetAuditFilters}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Đặt lại
                </button>
              </div>

              {logsError ? <AlertBanner variant="error" message={logsError} /> : null}

              <div className="overflow-hidden rounded-xl border border-slate-200">
                {loadingLogs ? (
                  <div className="flex items-center justify-center gap-2 py-14 text-sm text-slate-500">
                    <Loader2 className="h-5 w-5 animate-spin text-emerald-600" />
                    Đang tải nhật ký hệ thống...
                  </div>
                ) : logs.length === 0 ? (
                  <div className="px-6 py-14 text-center">
                    <FileSearch className="mx-auto h-10 w-10 text-slate-300" />
                    <p className="mt-3 text-sm font-bold text-slate-800">Chưa có nhật ký phù hợp</p>
                    <p className="mt-1 text-xs text-slate-500">
                      Thử bỏ bớt điều kiện lọc hoặc thực hiện các thao tác quản trị để ghi nhận lịch sử mới.
                    </p>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[780px] divide-y divide-slate-200 text-left text-xs">
                      <thead className="bg-slate-50 font-semibold text-slate-600 uppercase">
                        <tr>
                          <th className="px-4 py-3">Thời gian (UTC+7)</th>
                          <th className="px-4 py-3">Người thực hiện</th>
                          <th className="px-4 py-3">Hành động & Đối tượng</th>
                          <th className="px-4 py-3">Chi tiết thay đổi</th>
                          <th className="px-4 py-3">IP</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 bg-white">
                        {logs.map((log) => (
                          <tr key={log.id} className="hover:bg-slate-50/70">
                            <td className="px-4 py-3 font-mono text-slate-600 tabular-nums">
                              {formatDateTimeVn(log.createdAtUtc)}
                            </td>
                            <td className="px-4 py-3">
                              <p className="font-semibold text-slate-900">{log.actorName ?? 'Hệ thống'}</p>
                              <p className="text-[11px] text-slate-500">{log.actorEmail ?? '—'}</p>
                            </td>
                            <td className="px-4 py-3">
                              <span className="inline-flex rounded-md bg-emerald-50 px-2 py-0.5 font-bold text-emerald-700">
                                {log.action}
                              </span>
                              <p className="mt-1 font-mono text-[11px] text-slate-600">
                                {log.entityType}
                                {log.entityId ? ` · ${log.entityId.slice(0, 8)}` : ''}
                              </p>
                            </td>
                            <td className="max-w-xs px-4 py-3 font-mono text-[11px] text-slate-600">
                              {summarizeAuditChange(log.oldValue, log.newValue)}
                            </td>
                            <td className="px-4 py-3 font-mono text-slate-500">{log.ipAddress ?? '—'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                {!loadingLogs && totalCount > 0 ? (
                  <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 bg-slate-50/70 px-4 py-3">
                    <span className="text-xs text-slate-600">
                      Tổng {totalCount} bản ghi · Trang {page}/{totalPages}
                    </span>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        disabled={page <= 1}
                        onClick={() => setPage((p) => Math.max(1, p - 1))}
                        className="rounded-lg border border-slate-200 bg-white px-3 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-50"
                      >
                        ‹ Trước
                      </button>
                      <button
                        type="button"
                        disabled={page >= totalPages}
                        onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                        className="rounded-lg border border-slate-200 bg-white px-3 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-50"
                      >
                        Sau ›
                      </button>
                    </div>
                  </div>
                ) : null}
              </div>
            </div>
          ) : activeTab === 'rbac' ? (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-lg font-extrabold text-slate-900">Ma trận vai trò & quyền hạn (RBAC)</h2>
                  <p className="text-xs text-slate-500">
                    Quyền thực thi được bảo vệ ở tầng Backend API; Frontend ẩn/hiện menu theo đúng vai trò chuẩn.
                  </p>
                </div>
                <Link
                  to="/users"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700"
                >
                  Quản lý tài khoản
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>

              <div className="overflow-x-auto rounded-xl border border-slate-200">
                <table className="w-full min-w-[740px] divide-y divide-slate-200 text-left text-xs">
                  <thead className="bg-slate-50 font-bold text-slate-600 uppercase">
                    <tr>
                      <th className="px-4 py-3">Vai trò</th>
                      <th className="px-4 py-3">Flow 1 · Tài khoản & Gói</th>
                      <th className="px-4 py-3">Flow 2 · Lớp & Lịch</th>
                      <th className="px-4 py-3">Flow 3 · Tài chính & Báo cáo</th>
                      <th className="px-4 py-3">Flow 4 · Theo dõi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white">
                    {RBAC_MATRIX.map((row) => (
                      <tr key={row.role} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3.5 font-bold text-slate-900">{row.role}</td>
                        <td className="px-4 py-3.5 text-slate-700">{row.flow1}</td>
                        <td className="px-4 py-3.5 text-slate-700">{row.flow2}</td>
                        <td className="px-4 py-3.5 text-slate-700">{row.flow3}</td>
                        <td className="px-4 py-3.5 text-slate-700">{row.flow4}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-lg font-extrabold text-slate-900">Danh sách cơ sở trực thuộc</h2>
                  <p className="text-xs text-slate-500">
                    Dữ liệu đồng bộ trực tiếp từ phân hệ Bộ môn & Cơ sở.
                  </p>
                </div>
                <Link
                  to="/catalog/facilities"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700"
                >
                  Chỉnh sửa tại Bộ môn & Cơ sở
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>

              {facilitiesError ? <AlertBanner variant="error" message={facilitiesError} /> : null}

              {loadingFacilities ? (
                <div className="flex items-center justify-center gap-2 py-12 text-sm text-slate-500">
                  <Loader2 className="h-5 w-5 animate-spin text-emerald-600" />
                  Đang tải danh sách cơ sở...
                </div>
              ) : facilities.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-10 text-center text-sm text-slate-500">
                  Chưa có cơ sở nào được cấu hình trong hệ thống.
                </div>
              ) : (
                <div className="divide-y divide-slate-100 rounded-xl border border-slate-200">
                  {facilities.map((facility) => (
                    <div
                      key={facility.id}
                      className="flex flex-col justify-between gap-3 p-4 hover:bg-slate-50/70 sm:flex-row sm:items-center"
                    >
                      <div className="space-y-1">
                        <p className="font-bold text-slate-900">{facility.name}</p>
                        <div className="flex flex-wrap gap-4 text-xs text-slate-500">
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="h-3.5 w-3.5 text-emerald-600" />
                            {facility.address || 'Chưa cập nhật địa chỉ'}
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <Phone className="h-3.5 w-3.5 text-emerald-600" />
                            {facility.hotline ?? 'Chưa cập nhật hotline'}
                          </span>
                        </div>
                      </div>
                      <span
                        className={`inline-flex shrink-0 rounded-full px-3 py-1 text-xs font-semibold ${
                          facility.isActive
                            ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200'
                            : 'bg-amber-50 text-amber-800 ring-1 ring-amber-200'
                        }`}
                      >
                        {facility.isActive ? 'Đang hoạt động' : 'Ngừng hoạt động'}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
