import {
  addCalendarDays,
  formatCalendarDate,
  schoolCalendarDate,
  toSchoolCalendarDate,
} from "@/lib/format/datetime";
import { isActiveRequestStatus, type RequestStatus } from "@/lib/status";

export function expectedReadyDate(
  submittedAt: string,
  processingDays: number
): string {
  const days = Number.isFinite(processingDays) ? Math.max(0, Math.trunc(processingDays)) : 0;
  return addCalendarDays(toSchoolCalendarDate(submittedAt), days);
}

export function isRequestOverdue(
  status: RequestStatus,
  submittedAt: string,
  processingDays: number,
  today = schoolCalendarDate()
): boolean {
  if (!isActiveRequestStatus(status)) {
    return false;
  }

  return expectedReadyDate(submittedAt, processingDays) < today;
}

export function expectedReadyLabel(
  submittedAt: string,
  processingDays: number
): string {
  return formatCalendarDate(expectedReadyDate(submittedAt, processingDays));
}
