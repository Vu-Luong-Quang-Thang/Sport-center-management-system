import { apiClient } from '@/lib/apiClient';
import type { AvailableClass, BookingResult, ClassFilters, ScheduleEntry, UserDirectoryEntry } from '../types/booking';

export const bookingApi = {
  getAvailableClasses: (filters: ClassFilters = {}) =>
    apiClient.get<AvailableClass[]>('/api/classes/available', {
      query: { from: filters.from, to: filters.to, level: filters.level },
    }),
  bookClass: (classId: string, subscriptionId?: string) =>
    apiClient.post<BookingResult>(`/api/classes/${classId}/book`, { subscriptionId: subscriptionId?.trim() || null }),
  cancelBooking: (classId: string) =>
    apiClient.post<BookingResult>(`/api/classes/${classId}/cancel-booking`),
  bookForMember: (classId: string, memberId: string, subscriptionId?: string) =>
    apiClient.post<BookingResult>(`/api/classes/${classId}/book-for-member`, { memberId, subscriptionId: subscriptionId?.trim() || null }),
  cancelForMember: (classId: string, memberId: string) =>
    apiClient.post<BookingResult>(`/api/classes/${classId}/cancel-for-member`, { memberId }),
  getMemberSchedule: () => apiClient.get<ScheduleEntry[]>('/api/schedule/member'),
  getCoachSchedule: () => apiClient.get<ScheduleEntry[]>('/api/schedule/coach'),
  getManagerSchedule: () => apiClient.get<ScheduleEntry[]>('/api/schedule/manager'),
  getUsers: () => apiClient.get<UserDirectoryEntry[]>('/api/users'),
};
