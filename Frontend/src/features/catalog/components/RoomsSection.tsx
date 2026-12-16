import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Building2, Check, DoorOpen, Edit3, Plus, RefreshCw, Trash2, Users } from 'lucide-react';
import {
  AlertBanner,
  Button,
  EmptyState,
  ModalDialog,
  SectionCard,
  SkeletonCard,
  StatusBadge,
} from '@/components/ui';
import { catalogApi } from '../api/catalogApi';
import type { FacilityItem, RoomItem, SportItem } from '../types/catalog';
import { getErrorMessage } from './catalogFormatters';

const ROOM_TYPE_OPTIONS = [
  { value: 'general', label: 'Phòng tập chung' },
  { value: 'studio', label: 'Phòng Studio' },
  { value: 'pool', label: 'Hồ bơi' },
  { value: 'court', label: 'Sân thi đấu' },
  { value: 'sport_specific', label: 'Phòng chuyên môn' },
] as const;

const ROOM_TYPE_LABEL_MAP: Record<string, string> = {
  general: 'Phòng tập chung',
  studio: 'Phòng Studio',
  pool: 'Hồ bơi',
  court: 'Sân thi đấu',
  sport_specific: 'Phòng chuyên môn',
  private: 'Phòng tập riêng 1-1',
};

function getRoomTypeLabel(roomType: string): string {
  return ROOM_TYPE_LABEL_MAP[roomType.trim().toLowerCase()] ?? roomType;
}

interface RoomsSectionProps {
  isManager: boolean;
  onDataChanged?: () => void;
}

export function RoomsSection({ isManager, onDataChanged }: RoomsSectionProps) {
  const [facilities, setFacilities] = useState<FacilityItem[]>([]);
  const [sports, setSports] = useState<SportItem[]>([]);
  const [selectedFacilityId, setSelectedFacilityId] = useState<string>('');
  const [rooms, setRooms] = useState<RoomItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingRooms, setLoadingRooms] = useState(false);
  const [feedback, setFeedback] = useState<{ variant: 'error' | 'success' | 'info'; message: string } | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingRoom, setEditingRoom] = useState<RoomItem | null>(null);
  const [name, setName] = useState('');
  const [maxCapacity, setMaxCapacity] = useState('15');
  const [roomType, setRoomType] = useState('general');
  const [selectedSportIds, setSelectedSportIds] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);

  const loadBase = useCallback(async () => {
    setLoading(true);
    setFeedback(null);
    try {
      const [facs, spts] = await Promise.all([
        catalogApi.getFacilities(false),
        catalogApi.getSports(false),
      ]);
      setFacilities(facs);
      setSports(spts);
      setSelectedFacilityId((prev) =>
        prev && facs.some((f) => f.id === prev) ? prev : facs[0]?.id ?? '',
      );
    } catch (error) {
      setFeedback({ variant: 'error', message: getErrorMessage(error, 'Không thể tải danh sách cơ sở.') });
    } finally {
      setLoading(false);
    }
  }, []);

  const loadRooms = useCallback(
    async (facilityId: string) => {
      if (!facilityId) {
        setRooms([]);
        return;
      }
      setLoadingRooms(true);
      try {
        const list = await catalogApi.getFacilityRooms(facilityId, { includeInactive: isManager });
        setRooms(list);
      } catch (error) {
        setFeedback({ variant: 'error', message: getErrorMessage(error, 'Không thể tải danh sách phòng tập.') });
      } finally {
        setLoadingRooms(false);
      }
    },
    [isManager],
  );

  useEffect(() => {
    void loadBase();
  }, [loadBase]);

  useEffect(() => {
    if (selectedFacilityId) {
      void loadRooms(selectedFacilityId);
    }
  }, [loadRooms, selectedFacilityId]);

  const openCreateModal = () => {
    setEditingRoom(null);
    setName('');
    setMaxCapacity('15');
    setRoomType('general');
    setSelectedSportIds([]);
    setModalOpen(true);
  };

  const openEditModal = (room: RoomItem) => {
    setEditingRoom(room);
    setName(room.name);
    setMaxCapacity(String(room.maxCapacity));
    setRoomType(room.roomType);
    setSelectedSportIds(room.sports.map((s) => s.id));
    setModalOpen(true);
  };

  const toggleSportId = (sportId: string) => {
    setSelectedSportIds((prev) =>
      prev.includes(sportId) ? prev.filter((id) => id !== sportId) : [...prev, sportId],
    );
  };

  const handleSave = async (event: FormEvent) => {
    event.preventDefault();
    if (!selectedFacilityId) return;
    const cap = Number.parseInt(maxCapacity, 10);
    if (!name.trim()) {
      setFeedback({ variant: 'error', message: 'Vui lòng nhập tên phòng tập.' });
      return;
    }
    if (!Number.isFinite(cap) || cap < 1 || cap > 500) {
      setFeedback({ variant: 'error', message: 'Sức chứa tối đa của phòng phải từ 1 đến 500 người.' });
      return;
    }

    setSaving(true);
    setFeedback(null);
    try {
      const payload = {
        name: name.trim(),
        maxCapacity: cap,
        roomType,
        isActive: editingRoom ? editingRoom.isActive : true,
        sportIds: selectedSportIds,
      };
      if (editingRoom) {
        await catalogApi.updateFacilityRoom(selectedFacilityId, editingRoom.id, payload);
        setFeedback({ variant: 'success', message: `Đã cập nhật phòng '${payload.name}'.` });
      } else {
        await catalogApi.createFacilityRoom(selectedFacilityId, payload);
        setFeedback({ variant: 'success', message: `Đã tạo phòng '${payload.name}' (tối đa ${cap} người).` });
      }
      setModalOpen(false);
      await loadRooms(selectedFacilityId);
      onDataChanged?.();
    } catch (error) {
      setFeedback({ variant: 'error', message: getErrorMessage(error, 'Không thể lưu phòng tập.') });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (room: RoomItem) => {
    if (!selectedFacilityId) return;
    if (!window.confirm(`Xóa hoặc vô hiệu hóa phòng '${room.name}'?`)) return;
    setFeedback(null);
    try {
      const res = await catalogApi.deleteFacilityRoom(selectedFacilityId, room.id);
      setFeedback({
        variant: 'info',
        message: res.softDisabled
          ? `Phòng '${room.name}' đã được chuyển sang tạm ngừng hoạt động (có lịch sử lớp học).`
          : `Đã xóa phòng '${room.name}'.`,
      });
      await loadRooms(selectedFacilityId);
    } catch (error) {
      setFeedback({ variant: 'error', message: getErrorMessage(error, 'Không thể xóa phòng tập.') });
    }
  };

  if (loading) {
    return (
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        <SkeletonCard />
        <SkeletonCard />
        <SkeletonCard />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {feedback ? <AlertBanner variant={feedback.variant} message={feedback.message} /> : null}

      <SectionCard
        title="Danh sách phòng tập theo cơ sở"
        subtitle="Quản lý sức chứa tối đa của từng phòng tập (sĩ số lớp không vượt sức chứa phòng) và các bộ môn đặc thù được phép giảng dạy."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {facilities.length > 1 ? (
              <select
                aria-label="Chọn cơ sở"
                value={selectedFacilityId}
                onChange={(e) => setSelectedFacilityId(e.target.value)}
                className="scms-select w-auto min-w-[200px]"
              >
                {facilities.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name}
                  </option>
                ))}
              </select>
            ) : facilities[0] ? (
              <StatusBadge label={facilities[0].name} tone="slate" dot={false} />
            ) : null}
            <Button
              variant="secondary"
              size="sm"
              leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
              onClick={() => void loadRooms(selectedFacilityId)}
            >
              Tải lại
            </Button>
            {isManager ? (
              <Button
                variant="primary"
                size="sm"
                leftIcon={<Plus className="h-3.5 w-3.5" />}
                onClick={openCreateModal}
                disabled={!selectedFacilityId}
              >
                Thêm phòng tập
              </Button>
            ) : null}
          </div>
        }
      >
        {loadingRooms ? (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            <SkeletonCard />
            <SkeletonCard />
          </div>
        ) : rooms.length === 0 ? (
          <EmptyState
            icon={DoorOpen}
            title="Cơ sở này chưa có phòng tập nào"
            description="Hãy thêm phòng tập cùng sức chứa tối đa và bộ môn phù hợp để phục vụ xếp lịch lớp."
          />
        ) : (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {rooms.map((room) => (
              <article
                key={room.id}
                className="flex flex-col justify-between gap-4 rounded-[var(--scms-radius-card)] border border-[var(--scms-border)] bg-[var(--scms-surface-alt)] p-4"
              >
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="truncate text-base font-bold text-[var(--scms-text)]">{room.name}</h3>
                      <p className="mt-0.5 flex items-center gap-1.5 text-xs text-[var(--scms-text-muted)]">
                        <Building2 className="h-3.5 w-3.5 shrink-0" />
                        {getRoomTypeLabel(room.roomType)}
                      </p>
                    </div>
                    <StatusBadge
                      label={room.isActive ? 'Hoạt động' : 'Ngừng'}
                      tone={room.isActive ? 'lime' : 'slate'}
                    />
                  </div>

                  <div className="flex items-center gap-2 rounded-[var(--scms-radius-btn)] border border-[var(--scms-border)] bg-[var(--scms-surface)] px-3 py-2 text-xs">
                    <Users className="h-4 w-4 text-[var(--scms-accent-text)]" />
                    <span className="text-[var(--scms-text-secondary)]">Sức chứa tối đa:</span>
                    <strong className="ml-auto text-sm font-extrabold tabular-nums text-[var(--scms-text)]">
                      {room.maxCapacity} người
                    </strong>
                  </div>

                  <div className="space-y-1">
                    <p className="text-[11px] font-semibold tracking-wider text-[var(--scms-text-muted)] uppercase">
                      Bộ môn phù hợp
                    </p>
                    {room.sports.length > 0 ? (
                      <div className="flex flex-wrap gap-1.5">
                        {room.sports.map((s) => (
                          <span
                            key={s.id}
                            className="inline-flex items-center rounded-full border border-[var(--scms-accent-border)] bg-[var(--scms-accent-bg)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--scms-accent-text)]"
                          >
                            {s.name}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <p className="text-xs text-[var(--scms-text-muted)]">Phòng đa năng (mọi bộ môn)</p>
                    )}
                  </div>
                </div>

                {isManager ? (
                  <div className="flex items-center justify-end gap-2 border-t border-[var(--scms-border)] pt-3">
                    <Button
                      variant="secondary"
                      size="sm"
                      leftIcon={<Edit3 className="h-3.5 w-3.5" />}
                      onClick={() => openEditModal(room)}
                    >
                      Sửa
                    </Button>
                    <Button
                      variant="danger"
                      size="sm"
                      leftIcon={<Trash2 className="h-3.5 w-3.5" />}
                      onClick={() => void handleDelete(room)}
                    >
                      Xóa
                    </Button>
                  </div>
                ) : null}
              </article>
            ))}
          </div>
        )}
      </SectionCard>

      <ModalDialog
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingRoom ? `Cập nhật phòng: ${editingRoom.name}` : 'Thêm phòng tập mới'}
        subtitle="Thiết lập tên phòng, loại phòng, sức chứa tối đa và các bộ môn đặc thù được phép dạy."
      >
        <form onSubmit={(e) => void handleSave(e)} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5 sm:col-span-2">
              <label htmlFor="room-name" className="scms-label">
                Tên phòng tập *
              </label>
              <input
                id="room-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                placeholder="VD: Studio Yoga 1, Hồ bơi trong nhà..."
                className="scms-input"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="room-capacity" className="scms-label">
                Sức chứa tối đa (người) *
              </label>
              <input
                id="room-capacity"
                type="number"
                min={1}
                max={500}
                value={maxCapacity}
                onChange={(e) => setMaxCapacity(e.target.value)}
                required
                className="scms-input"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="room-type" className="scms-label">
                Loại phòng
              </label>
              <select
                id="room-type"
                value={roomType}
                onChange={(e) => setRoomType(e.target.value)}
                className="scms-select"
              >
                {ROOM_TYPE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="space-y-2">
            <p className="scms-label">Bộ môn phù hợp (bỏ trống nếu là phòng đa năng)</p>
            <div className="grid gap-2 sm:grid-cols-2">
              {sports.map((sport) => {
                const checked = selectedSportIds.includes(sport.id);
                return (
                  <button
                    key={sport.id}
                    type="button"
                    onClick={() => toggleSportId(sport.id)}
                    className={`flex items-center justify-between rounded-[var(--scms-radius-btn)] border px-3 py-2 text-left text-xs transition ${
                      checked
                        ? 'border-[var(--scms-accent-border)] bg-[var(--scms-accent-bg)] font-bold text-[var(--scms-text)]'
                        : 'border-[var(--scms-border)] bg-[var(--scms-surface-alt)] text-[var(--scms-text-secondary)]'
                    }`}
                  >
                    <span className="truncate">{sport.name}</span>
                    {checked ? <Check className="h-3.5 w-3.5 text-[var(--scms-accent-text)]" /> : null}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex justify-end gap-2 border-t border-[var(--scms-border)] pt-4">
            <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>
              Hủy
            </Button>
            <Button type="submit" variant="primary" loading={saving}>
              {editingRoom ? 'Lưu thay đổi' : 'Tạo phòng'}
            </Button>
          </div>
        </form>
      </ModalDialog>
    </div>
  );
}
