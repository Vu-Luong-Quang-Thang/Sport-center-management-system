import { CalendarDays, Clock3, Dumbbell, MapPin, UserRound } from 'lucide-react';
import type { AvailableClass } from '../types/booking';

interface Props {
  item: AvailableClass;
  busy: boolean;
  canBook: boolean;
  canAssist: boolean;
  onBook: (item: AvailableClass) => void;
  onCancel: (item: AvailableClass) => void;
  onAssist: (item: AvailableClass) => void;
}

const formatDate = (value: string) => new Intl.DateTimeFormat('vi-VN', {
  weekday: 'short', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit',
}).format(new Date(value));

export function ClassCard({ item, busy, canBook, canAssist, onBook, onCancel, onAssist }: Props) {
  const isFull = item.availableSpots <= 0;
  return (
    <article className="flex h-full flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition hover:-translate-y-0.5 hover:border-teal-300 hover:shadow-md">
      <div className="flex items-start justify-between gap-3">
        <div><p className="text-xs font-semibold text-teal-700">{item.sportName ?? 'Lớp nhóm'}</p><h3 className="mt-1 text-lg font-bold text-slate-900">{item.className}</h3></div>
        <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${isFull ? 'bg-amber-50 text-amber-700' : 'bg-emerald-50 text-emerald-700'}`}>{isFull ? 'Có thể chờ' : `Còn ${item.availableSpots} chỗ`}</span>
      </div>
      <dl className="mt-4 space-y-2 text-sm text-slate-600">
        <div className="flex items-center gap-2"><CalendarDays className="h-4 w-4 text-slate-400" /><span>{formatDate(item.scheduleTime)}</span></div>
        <div className="flex items-center gap-2"><Clock3 className="h-4 w-4 text-slate-400" /><span>{item.durationMinutes} phút · kết thúc {new Date(item.endsAt).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}</span></div>
        <div className="flex items-center gap-2"><MapPin className="h-4 w-4 text-slate-400" /><span>{item.facilityName ?? 'Chưa xác định cơ sở'}{item.room ? ` · ${item.room}` : ''}</span></div>
        <div className="flex items-center gap-2"><UserRound className="h-4 w-4 text-slate-400" /><span>{item.coachName ?? 'Chưa phân công HLV'}</span></div>
        <div className="flex items-center gap-2"><Dumbbell className="h-4 w-4 text-slate-400" /><span>{item.level ?? 'Mọi trình độ'} · {item.currentEnrolled}/{item.capacity} người</span></div>
      </dl>
      {canBook && <div className="mt-auto grid grid-cols-2 gap-2 pt-5">
        <button type="button" disabled={busy} onClick={() => onBook(item)} className="rounded-xl bg-teal-600 px-3 py-2.5 text-sm font-bold text-white hover:bg-teal-700 disabled:opacity-50">{isFull ? 'Vào danh sách chờ' : 'Đặt lớp'}</button>
        <button type="button" disabled={busy} onClick={() => onCancel(item)} className="rounded-xl border border-slate-300 px-3 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50">Hủy đặt chỗ</button>
      </div>}
      {canAssist && <button type="button" onClick={() => onAssist(item)} className="mt-auto rounded-xl bg-teal-600 px-3 py-2.5 text-sm font-bold text-white hover:bg-teal-700">Đặt lớp này cho hội viên</button>}
    </article>
  );
}
