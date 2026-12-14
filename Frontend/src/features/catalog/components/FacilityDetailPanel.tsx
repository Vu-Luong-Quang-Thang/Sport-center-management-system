import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  Building2,
  Check,
  DoorOpen,
  Dumbbell,
  Pencil,
  Plus,
  RefreshCw,
  Save,
  Trash2,
  Users,
} from 'lucide-react';
import {
  AlertBanner,
  Button,
  EmptyState,
  ModalDialog,
  SectionCard,
  SkeletonBlock,
  StatusBadge,
} from '@/components/ui';
import { catalogApi } from '../api/catalogApi';
import type {
  CatalogOptionItem,
  FacilityItem,
  FacilitySportItem,
  RoomItem,
  RoomWritePayload,
  SportItem,
} from '../types/catalog';
import { getErrorMessage } from './catalogFormatters';

interface FacilityDetailPanelProps {
  facility: FacilityItem;
  isManager: boolean;
  onDataChanged: () => void;
}

interface RoomFormState {
  name: string;
  maxCapacity: string;
  roomType: string;
  sportIds: string[];
  isActive: boolean;
}

const DEFAULT_ROOM_TYPES: CatalogOptionItem[] = [
  { value: 'general', label: 'Phòng tập đa năng' },
  { value: 'studio', label: 'Studio lớp nhóm' },
  { value: 'pool', label: 'Hồ bơi' },
  { value: 'court', label: 'Sân thi đấu' },
  { value: 'private', label: 'Phòng tập riêng 1-1' },
];

const EMPTY_ROOM_FORM: RoomFormState = {
  name: '',
  maxCapacity: '20',
  roomType: 'general',
  sportIds: [],
  isActive: true,
};

export function FacilityDetailPanel({
  facility,
  isManager,
  onDataChanged,
}: FacilityDetailPanelProps) {
  const [subTab, setSubTab] = useState<'rooms' | 'sports'>('rooms');
  const [roomTypes, setRoomTypes] = useState<CatalogOptionItem[]>(DEFAULT_ROOM_TYPES);

  // Rooms state
  const [rooms, setRooms] = useState<RoomItem[]>([]);
  const [loadingRooms, setLoadingRooms] = useState(true);
  const [filterSportId, setFilterSportId] = useState<string>('');
  const [includeInactiveRooms, setIncludeInactiveRooms] = useState(false);
  const [busyRoomId, setBusyRoomId] = useState<string | null>(null);

  // Facility sports state
  const [offeredSports, setOfferedSports] = useState<FacilitySportItem[]>([]);
  const [allActiveSports, setAllActiveSports] = useState<SportItem[]>([]);
  const [draftFacilitySportIds, setDraftFacilitySportIds] = useState<string[]>([]);
  const [loadingSports, setLoadingSports] = useState(true);
  const [savingFacilitySports, setSavingFacilitySports] = useState(false);

  // Room modal state
  const [roomModalOpen, setRoomModalOpen] = useState(false);
  const [editingRoom, setEditingRoom] = useState<RoomItem | null>(null);
  const [roomForm, setRoomForm] = useState<RoomFormState>(EMPTY_ROOM_FORM);
  const [roomFormError, setRoomFormError] = useState<string | null>(null);
  const [savingRoom, setSavingRoom] = useState(false);

  const [feedback, setFeedback] = useState<{
    variant: 'error' | 'success' | 'info';
    message: string;
  } | null>(null);

  useEffect(() => {
    let active = true;
    catalogApi
      .getCatalogOptions()
      .then((opts) => {
        if (active && opts.roomTypes.length > 0) {
          setRoomTypes(opts.roomTypes);
        }
      })
      .catch(() => {
        // Keep fallback DEFAULT_ROOM_TYPES if options endpoint is temporarily unreachable.
      });
    return () => {
      active = false;
    };
  }, []);

  const roomTypeLabelMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const item of roomTypes) {
      map.set(item.value, item.label);
    }
    return map;
  }, [roomTypes]);

  const loadFacilitySports = useCallback(async () => {
    setLoadingSports(true);
    try {
      const [facilitySportsResp, allSports] = await Promise.all([
        catalogApi.getFacilitySports(facility.id, false),
        catalogApi.getSports(false),
      ]);
      setOfferedSports(facilitySportsResp.sports);
      setAllActiveSports(allSports);
      setDraftFacilitySportIds(
        facilitySportsResp.sports.filter((s) => s.isOfferedAtFacility).map((s) => s.sportId),
      );
    } catch (error) {
      setFeedback({
        variant: 'error',
        message: getErrorMessage(error, 'Không thể tải danh sách bộ môn của cơ sở.'),
      });
    } finally {
      setLoadingSports(false);
    }
  }, [facility.id]);

  const loadRooms = useCallback(async () => {
    setLoadingRooms(true);
    try {
      const data = await catalogApi.getFacilityRooms(facility.id, {
        sportId: filterSportId || undefined,
        includeInactive: isManager && includeInactiveRooms,
      });
      setRooms(data);
    } catch (error) {
      setFeedback({
        variant: 'error',
        message: getErrorMessage(error, 'Không thể tải danh sách phòng tập của cơ sở.'),
      });
    } finally {
      setLoadingRooms(false);
    }
  }, [facility.id, filterSportId, includeInactiveRooms, isManager]);

  useEffect(() => {
    setFilterSportId('');
    setFeedback(null);
    void loadFacilitySports();
  }, [facility.id, loadFacilitySports]);

  useEffect(() => {
    void loadRooms();
  }, [loadRooms]);

  const hasUnsavedFacilitySports = useMemo(() => {
    const saved = new Set(
      offeredSports.filter((s) => s.isOfferedAtFacility).map((s) => s.sportId),
    );
    if (saved.size !== draftFacilitySportIds.length) return true;
    return draftFacilitySportIds.some((id) => !saved.has(id));
  }, [draftFacilitySportIds, offeredSports]);

  const openCreateRoomModal = () => {
    setEditingRoom(null);
    setRoomForm(EMPTY_ROOM_FORM);
    setRoomFormError(null);
    setRoomModalOpen(true);
  };

  const openEditRoomModal = (room: RoomItem) => {
    setEditingRoom(room);
    setRoomForm({
      name: room.name,
      maxCapacity: String(room.maxCapacity),
      roomType: room.roomType || 'general',
      sportIds: room.sports.map((s) => s.id),
      isActive: room.isActive,
    });
    setRoomFormError(null);
    setRoomModalOpen(true);
  };

  const toggleRoomFormSport = (sportId: string) => {
    setRoomForm((prev) => ({
      ...prev,
      sportIds: prev.sportIds.includes(sportId)
        ? prev.sportIds.filter((id) => id !== sportId)
        : [...prev.sportIds, sportId],
    }));
  };

  const handleRoomSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const trimmedName = roomForm.name.trim();
    const parsedCapacity = Number.parseInt(roomForm.maxCapacity, 10);

    if (!trimmedName) {
      setRoomFormError('Tên phòng tập không được để trống.');
      return;
    }
    if (trimmedName.length > 100) {
      setRoomFormError('Tên phòng tập không được vượt quá 100 ký tự.');
      return;
    }
    if (!Number.isFinite(parsedCapacity) || parsedCapacity <= 0 || parsedCapacity > 500) {
      setRoomFormError('Sức chứa tối đa phải là số nguyên từ 1 đến 500 người.');
      return;
    }

    const payload: RoomWritePayload = {
      name: trimmedName,
      maxCapacity: parsedCapacity,
      roomType: roomForm.roomType,
      sportId: roomForm.sportIds.length === 1 ? roomForm.sportIds[0] : null,
      sportIds: roomForm.sportIds,
      isActive: roomForm.isActive,
    };

    setSavingRoom(true);
    setRoomFormError(null);
    try {
      if (editingRoom) {
        await catalogApi.updateFacilityRoom(facility.id, editingRoom.id, payload);
        setFeedback({
          variant: 'success',
          message: `Đã cập nhật phòng "${trimmedName}" (sức chứa ${parsedCapacity} người).`,
        });
      } else {
        await catalogApi.createFacilityRoom(facility.id, payload);
        setFeedback({
          variant: 'success',
          message: `Đã thêm phòng mới "${trimmedName}" tại ${facility.name}.`,
        });
      }
      setRoomModalOpen(false);
      await loadRooms();
      onDataChanged();
    } catch (error) {
      setRoomFormError(getErrorMessage(error, 'Lưu thông tin phòng tập thất bại.'));
    } finally {
      setSavingRoom(false);
    }
  };

  const handleDeleteRoom = async (room: RoomItem) => {
    const confirmed = window.confirm(
      `Bạn có chắc muốn xóa phòng "${room.name}"?\n(Nếu phòng đã có lịch sử lớp học, hệ thống sẽ chuyển sang ngừng hoạt động mềm.)`,
    );
    if (!confirmed) return;

    setBusyRoomId(room.id);
    setFeedback(null);
    try {
      const result = await catalogApi.deleteFacilityRoom(facility.id, room.id);
      setFeedback({
        variant: result.softDisabled ? 'info' : 'success',
        message: result.softDisabled
          ? `Phòng "${room.name}" có lịch sử lớp học nên đã chuyển sang ngừng hoạt động.`
          : `Đã xóa phòng "${room.name}".`,
      });
      await loadRooms();
      onDataChanged();
    } catch (error) {
      setFeedback({
        variant: 'error',
        message: getErrorMessage(error, 'Không thể xóa phòng tập.'),
      });
    } finally {
      setBusyRoomId(null);
    }
  };

  const toggleFacilitySport = (sportId: string) => {
    setDraftFacilitySportIds((prev) =>
      prev.includes(sportId) ? prev.filter((id) => id !== sportId) : [...prev, sportId],
    );
  };

  const handleSaveFacilitySports = async () => {
    setSavingFacilitySports(true);
    setFeedback(null);
    try {
      const updated = await catalogApi.replaceFacilitySports(facility.id, draftFacilitySportIds);
      setOfferedSports(updated.sports);
      setDraftFacilitySportIds(
        updated.sports.filter((s) => s.isOfferedAtFacility).map((s) => s.sportId),
      );
      setFeedback({
        variant: 'success',
        message: `Đã cập nhật ${updated.sports.length} bộ môn tổ chức tại ${facility.name}.`,
      });
      await loadRooms();
      onDataChanged();
    } catch (error) {
      setFeedback({
        variant: 'error',
        message: getErrorMessage(error, 'Không thể cập nhật bộ môn tổ chức tại cơ sở.'),
      });
    } finally {
      setSavingFacilitySports(false);
    }
  };

  return (
    <SectionCard
      title={`Chi tiết vận hành: ${facility.name}`}
      subtitle="Quản lý danh sách phòng tập (kèm sức chứa & bộ môn phù hợp) và các bộ môn được tổ chức tại cơ sở này."
      actions={
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-[var(--scms-radius-btn)] border border-[var(--scms-border)] bg-[var(--scms-surface-alt)] p-0.5">
            <button
              type="button"
              onClick={() => setSubTab('rooms')}
              className={`inline-flex items-center gap-1.5 rounded-[var(--scms-radius-btn)] px-3 py-1.5 text-xs transition-colors ${
                subTab === 'rooms'
                  ? 'bg-[var(--scms-accent)] font-bold text-[var(--scms-accent-ink)]'
                  : 'font-medium text-[var(--scms-text-secondary)] hover:text-[var(--scms-text)]'
              }`}
            >
              <DoorOpen className="h-3.5 w-3.5" />
              Phòng tập ({rooms.length})
            </button>
            <button
              type="button"
              onClick={() => setSubTab('sports')}
              className={`inline-flex items-center gap-1.5 rounded-[var(--scms-radius-btn)] px-3 py-1.5 text-xs transition-colors ${
                subTab === 'sports'
                  ? 'bg-[var(--scms-accent)] font-bold text-[var(--scms-accent-ink)]'
                  : 'font-medium text-[var(--scms-text-secondary)] hover:text-[var(--scms-text)]'
              }`}
            >
              <Dumbbell className="h-3.5 w-3.5" />
              Bộ môn tại cơ sở ({offeredSports.length})
            </button>
          </div>

          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              void loadFacilitySports();
              void loadRooms();
            }}
            disabled={loadingRooms || loadingSports}
            leftIcon={
              <RefreshCw
                className={`h-3.5 w-3.5 ${loadingRooms || loadingSports ? 'animate-spin' : ''}`}
              />
            }
          >
            Làm mới
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        {feedback ? <AlertBanner variant={feedback.variant} message={feedback.message} /> : null}

        {subTab === 'rooms' ? (
          <div className="space-y-4">
            {/* Rooms Toolbar */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--scms-radius-card)] border border-[var(--scms-border)] bg-[var(--scms-surface-alt)] p-3">
              <div className="flex flex-wrap items-center gap-3">
                <div className="flex items-center gap-2">
                  <label
                    htmlFor="room-sport-filter"
                    className="text-xs font-semibold text-[var(--scms-text-secondary)]"
                  >
                    Lọc phòng theo bộ môn:
                  </label>
                  <select
                    id="room-sport-filter"
                    value={filterSportId}
                    onChange={(e) => setFilterSportId(e.target.value)}
                    className="scms-select min-w-[180px]"
                  >
                    <option value="">Tất cả phòng của cơ sở</option>
                    {offeredSports.map((s) => (
                      <option key={s.sportId} value={s.sportId}>
                        {s.sportName}
                      </option>
                    ))}
                  </select>
                </div>

                {isManager ? (
                  <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-[var(--scms-text-secondary)]">
                    <input
                      type="checkbox"
                      checked={includeInactiveRooms}
                      onChange={(e) => setIncludeInactiveRooms(e.target.checked)}
                      className="h-4 w-4 rounded accent-[var(--scms-accent-hover)]"
                    />
                    Hiện phòng ngừng hoạt động
                  </label>
                ) : null}
              </div>

              {isManager ? (
                <Button
                  variant="primary"
                  size="sm"
                  onClick={openCreateRoomModal}
                  disabled={!facility.isActive}
                  leftIcon={<Plus className="h-4 w-4" />}
                >
                  Thêm phòng tập
                </Button>
              ) : null}
            </div>

            {loadingRooms ? (
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                <SkeletonBlock className="h-28 w-full" />
                <SkeletonBlock className="h-28 w-full" />
                <SkeletonBlock className="h-28 w-full" />
              </div>
            ) : rooms.length === 0 ? (
              <EmptyState
                icon={DoorOpen}
                title="Chưa có phòng tập phù hợp"
                description={
                  filterSportId
                    ? 'Chưa có phòng tập nào phù hợp bộ môn đã chọn tại cơ sở này.'
                    : 'Hãy thêm phòng tập cùng sức chứa tối đa để quản lý lịch lớp chính xác.'
                }
                action={
                  isManager && facility.isActive ? (
                    <Button
                      variant="primary"
                      size="sm"
                      onClick={openCreateRoomModal}
                      leftIcon={<Plus className="h-4 w-4" />}
                    >
                      Thêm phòng đầu tiên
                    </Button>
                  ) : undefined
                }
              />
            ) : (
              <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
                {rooms.map((room) => {
                  const isBusy = busyRoomId === room.id;
                  const typeLabel = roomTypeLabelMap.get(room.roomType) ?? room.roomType;
                  return (
                    <div
                      key={room.id}
                      className={`flex flex-col justify-between rounded-[var(--scms-radius-card)] border p-4 transition-colors ${
                        room.isActive
                          ? 'border-[var(--scms-border)] bg-[var(--scms-surface)]'
                          : 'border-[var(--scms-warn-border)] bg-[var(--scms-surface-alt)] opacity-80'
                      }`}
                    >
                      <div className="space-y-2.5">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <h4 className="truncate text-sm font-bold text-[var(--scms-text)]">
                              {room.name}
                            </h4>
                            <p className="mt-0.5 text-[11px] font-medium text-[var(--scms-text-muted)]">
                              {typeLabel}
                            </p>
                          </div>

                          <StatusBadge
                            label={room.isActive ? 'Hoạt động' : 'Tạm ngừng'}
                            tone={room.isActive ? 'lime' : 'amber'}
                            dot={false}
                          />
                        </div>

                        <div className="flex items-center gap-2 rounded-[var(--scms-radius-btn)] border border-[var(--scms-border)] bg-[var(--scms-surface-alt)] px-3 py-2 text-xs">
                          <Users className="h-4 w-4 shrink-0 text-[var(--scms-accent-text)]" />
                          <span className="text-[var(--scms-text-secondary)]">Sức chứa tối đa:</span>
                          <span className="font-bold tabular-nums text-[var(--scms-text)]">
                            {room.maxCapacity} người
                          </span>
                        </div>

                        <div className="flex flex-wrap gap-1.5">
                          {room.isMultiPurpose ? (
                            <span className="inline-flex items-center rounded-full border border-[var(--scms-info-border)] bg-[var(--scms-info-bg)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--scms-info-text)]">
                              Phòng đa năng (mọi bộ môn của cơ sở)
                            </span>
                          ) : (
                            room.sports.map((s) => (
                              <span
                                key={s.id}
                                className="inline-flex items-center rounded-full border border-[var(--scms-accent-border)] bg-[var(--scms-accent-bg)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--scms-accent-text)]"
                              >
                                {s.name}
                              </span>
                            ))
                          )}
                        </div>
                      </div>

                      {isManager ? (
                        <div className="mt-3 flex items-center justify-end gap-1 border-t border-[var(--scms-border)] pt-2.5">
                          <button
                            type="button"
                            onClick={() => openEditRoomModal(room)}
                            disabled={isBusy}
                            title="Chỉnh sửa phòng"
                            aria-label={`Chỉnh sửa phòng ${room.name}`}
                            className="rounded-[var(--scms-radius-btn)] p-1.5 text-[var(--scms-text-muted)] transition-colors hover:bg-[var(--scms-surface-alt)] hover:text-[var(--scms-text)] disabled:opacity-40"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDeleteRoom(room)}
                            disabled={isBusy}
                            title="Xóa hoặc ngừng hoạt động phòng"
                            aria-label={`Xóa phòng ${room.name}`}
                            className="rounded-[var(--scms-radius-btn)] p-1.5 text-[var(--scms-danger-text)] transition-colors hover:bg-[var(--scms-danger-bg)] disabled:opacity-40"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-4">
            <div className="rounded-[var(--scms-radius-card)] border border-[var(--scms-border)] bg-[var(--scms-surface-alt)] px-3.5 py-2.5 text-xs text-[var(--scms-text-secondary)]">
              Chỉ các bộ môn được bật tại <span className="font-bold text-[var(--scms-text)]">{facility.name}</span> mới được phép gắn cho phòng tập, phân công HLV trực thuộc cơ sở này và mở lớp học.
            </div>

            {loadingSports ? (
              <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                <SkeletonBlock className="h-16 w-full" />
                <SkeletonBlock className="h-16 w-full" />
                <SkeletonBlock className="h-16 w-full" />
              </div>
            ) : allActiveSports.length === 0 ? (
              <EmptyState
                icon={Dumbbell}
                title="Chưa có bộ môn đang hoạt động"
                description="Hãy thêm bộ môn ở tab Bộ môn thể thao trước khi gán vào cơ sở."
              />
            ) : (
              <>
                <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                  {allActiveSports.map((sport) => {
                    const checked = draftFacilitySportIds.includes(sport.id);
                    return (
                      <button
                        key={sport.id}
                        type="button"
                        disabled={!isManager || !facility.isActive || savingFacilitySports}
                        onClick={() => toggleFacilitySport(sport.id)}
                        className={`flex items-center justify-between gap-3 rounded-[var(--scms-radius-btn)] border px-3.5 py-3 text-left transition-all disabled:cursor-not-allowed disabled:opacity-60 ${
                          checked
                            ? 'border-[var(--scms-accent-border)] bg-[var(--scms-accent-bg)] text-[var(--scms-text)]'
                            : 'border-[var(--scms-border)] bg-[var(--scms-surface)] text-[var(--scms-text-secondary)] hover:border-[var(--scms-border-strong)]'
                        }`}
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold">{sport.name}</p>
                          <p className="mt-0.5 text-[11px] text-[var(--scms-text-muted)]">
                            {sport.requiresPrivateClass
                              ? 'Bắt buộc lớp riêng'
                              : sport.supportsPrivateClass
                                ? 'Hỗ trợ lớp nhóm & riêng 1-1'
                                : 'Lớp nhóm tiêu chuẩn'}
                          </p>
                        </div>
                        <span
                          className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition-colors ${
                            checked
                              ? 'border-[var(--scms-accent-hover)] bg-[var(--scms-accent)] text-[var(--scms-accent-ink)]'
                              : 'border-[var(--scms-border-strong)] bg-[var(--scms-surface-alt)]'
                          }`}
                        >
                          {checked ? <Check className="h-3.5 w-3.5 stroke-[3]" /> : null}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {isManager ? (
                  <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--scms-border)] pt-3">
                    <span className="text-xs text-[var(--scms-text-muted)]">
                      {hasUnsavedFacilitySports
                        ? 'Bạn có thay đổi danh sách bộ môn của cơ sở chưa lưu.'
                        : 'Danh sách bộ môn tại cơ sở đã đồng bộ.'}
                    </span>
                    <Button
                      variant="primary"
                      size="sm"
                      disabled={!facility.isActive || !hasUnsavedFacilitySports}
                      loading={savingFacilitySports}
                      onClick={() => void handleSaveFacilitySports()}
                      leftIcon={<Save className="h-3.5 w-3.5" />}
                    >
                      Lưu bộ môn tại cơ sở
                    </Button>
                  </div>
                ) : null}
              </>
            )}
          </div>
        )}
      </div>

      {/* Create / Edit Room Modal */}
      <ModalDialog
        open={roomModalOpen}
        onClose={() => setRoomModalOpen(false)}
        title={editingRoom ? `Chỉnh sửa phòng: ${editingRoom.name}` : `Thêm phòng tập tại ${facility.name}`}
        subtitle="Thiết lập tên phòng, sức chứa tối đa (chặn vượt sĩ số khi xếp lớp) và bộ môn phù hợp."
        maxWidth="lg"
      >
        <form onSubmit={handleRoomSubmit} className="space-y-4">
          {roomFormError ? <AlertBanner variant="error" message={roomFormError} /> : null}

          <div className="flex items-center gap-2 rounded-[var(--scms-radius-btn)] border border-[var(--scms-border)] bg-[var(--scms-surface-alt)] px-3 py-2 text-xs text-[var(--scms-text-secondary)]">
            <Building2 className="h-4 w-4 text-[var(--scms-accent-text)]" />
            <span>
              Cơ sở trực thuộc: <strong className="text-[var(--scms-text)]">{facility.name}</strong>
            </span>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="room-name" className="scms-label mb-1.5">
                Tên phòng tập <span className="text-[var(--scms-danger)]">*</span>
              </label>
              <input
                id="room-name"
                type="text"
                required
                maxLength={100}
                value={roomForm.name}
                onChange={(e) => setRoomForm((prev) => ({ ...prev, name: e.target.value }))}
                placeholder="VD: Studio Yoga 1, Hồ bơi 25m..."
                className="scms-input"
              />
            </div>

            <div>
              <label htmlFor="room-capacity" className="scms-label mb-1.5">
                Sức chứa tối đa (người) <span className="text-[var(--scms-danger)]">*</span>
              </label>
              <input
                id="room-capacity"
                type="number"
                required
                min={1}
                max={500}
                value={roomForm.maxCapacity}
                onChange={(e) => setRoomForm((prev) => ({ ...prev, maxCapacity: e.target.value }))}
                className="scms-input tabular-nums"
              />
            </div>
          </div>

          <div>
            <label htmlFor="room-type" className="scms-label mb-1.5">
              Loại phòng
            </label>
            <select
              id="room-type"
              value={roomForm.roomType}
              onChange={(e) => setRoomForm((prev) => ({ ...prev, roomType: e.target.value }))}
              className="scms-select"
            >
              {roomTypes.map((rt) => (
                <option key={rt.value} value={rt.value}>
                  {rt.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <p className="scms-label mb-1.5">Bộ môn phù hợp với phòng (tùy chọn)</p>
            <p className="mb-2 text-[11px] text-[var(--scms-text-muted)]">
              Để trống nếu là phòng đa năng dùng được cho mọi bộ môn của cơ sở. Chọn cụ thể cho phòng đặc thù (VD: Hồ bơi → Bơi lội, Studio Yoga → Yoga).
            </p>
            {offeredSports.length === 0 ? (
              <p className="rounded-[var(--scms-radius-btn)] border border-dashed border-[var(--scms-border-strong)] p-3 text-xs text-[var(--scms-text-muted)]">
                Cơ sở này chưa kích hoạt bộ môn nào — phòng sẽ được tạo ở chế độ đa năng.
              </p>
            ) : (
              <div className="grid gap-2 sm:grid-cols-2">
                {offeredSports.map((sport) => {
                  const checked = roomForm.sportIds.includes(sport.sportId);
                  return (
                    <label
                      key={sport.sportId}
                      className={`flex cursor-pointer items-center justify-between gap-2 rounded-[var(--scms-radius-btn)] border px-3 py-2 text-xs font-medium transition-colors ${
                        checked
                          ? 'border-[var(--scms-accent-border)] bg-[var(--scms-accent-bg)] text-[var(--scms-text)]'
                          : 'border-[var(--scms-border)] bg-[var(--scms-surface-alt)] text-[var(--scms-text-secondary)]'
                      }`}
                    >
                      <span className="truncate">{sport.sportName}</span>
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleRoomFormSport(sport.sportId)}
                        className="h-4 w-4 rounded accent-[var(--scms-accent-hover)]"
                      />
                    </label>
                  );
                })}
              </div>
            )}
          </div>

          {editingRoom ? (
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-[var(--scms-text-secondary)]">
              <input
                type="checkbox"
                checked={roomForm.isActive}
                onChange={(e) => setRoomForm((prev) => ({ ...prev, isActive: e.target.checked }))}
                className="h-4 w-4 rounded accent-[var(--scms-accent-hover)]"
              />
              Phòng đang hoạt động
            </label>
          ) : null}

          <div className="flex justify-end gap-2 border-t border-[var(--scms-border)] pt-4">
            <Button variant="secondary" size="sm" onClick={() => setRoomModalOpen(false)}>
              Hủy
            </Button>
            <Button variant="primary" size="sm" type="submit" loading={savingRoom}>
              {editingRoom ? 'Lưu phòng tập' : 'Tạo phòng tập'}
            </Button>
          </div>
        </form>
      </ModalDialog>
    </SectionCard>
  );
}
