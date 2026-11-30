import "server-only";

import {
  formatAppointmentSlot,
  formatCalendarDate,
  formatDateTime,
} from "@/lib/format/datetime";
import { expectedReadyDate, expectedReadyLabel, isRequestOverdue } from "@/lib/requests/sla";
import { describeStudentNextStep } from "@/lib/student/next-action";
import {
  isActiveRequestStatus,
  type AppointmentStatus,
  type RequestStatus,
} from "@/lib/status";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export type DashboardStats = {
  activeRequests: number;
  readyForPickup: number;
  completedRequests: number;
  upcomingAppointment: string | null;
};

export type FeaturedRequest = {
  id: string;
  requestNumber: string;
  documentName: string;
  status: RequestStatus;
  appointmentLabel: string | null;
  updatedLabel: string;
  correctionNote: string | null;
  expectedReadyLabel: string;
  overdue: boolean;
  queueNumber: string | null;
  peopleAhead: number | null;
  nextTitle: string;
  nextDetail: string;
  nextHref: string;
  nextAction: string;
};

export type StudentDashboardData = {
  stats: DashboardStats;
  featuredRequest: FeaturedRequest | null;
};

type RequestRow = {
  id: string;
  request_number: string;
  status: RequestStatus;
  submitted_at: string;
  updated_at: string;
  correction_note: string | null;
  document_types:
    | { name: string; processing_days: number }
    | { name: string; processing_days: number }[]
    | null;
  appointments: {
    appointment_date: string;
    appointment_time: string;
    status: AppointmentStatus;
  } | {
    appointment_date: string;
    appointment_time: string;
    status: AppointmentStatus;
  }[] | null;
  queue_entries:
    | { queue_number: string; queue_date: string; status: string }
    | { queue_number: string; queue_date: string; status: string }[]
    | null;
};

function one<T>(value: T | T[] | null | undefined): T | null {
  if (!value) {
    return null;
  }

  return Array.isArray(value) ? (value[0] ?? null) : value;
}

const FEATURED_PRIORITY: RequestStatus[] = [
  "rejected",
  "ready_for_pickup",
  "processing",
  "under_review",
  "submitted",
];

function pickFeatured(requests: RequestRow[]): RequestRow | null {
  for (const status of FEATURED_PRIORITY) {
    const match = requests.find((request) => request.status === status);
    if (match) {
      return match;
    }
  }

  return null;
}

function toFeaturedRequest(
  row: RequestRow,
  peopleAhead: number | null
): FeaturedRequest {
  const documentType = one(row.document_types);
  const appointment = one(row.appointments);
  const queueEntries = !row.queue_entries
    ? []
    : Array.isArray(row.queue_entries)
      ? row.queue_entries
      : [row.queue_entries];
  const queue =
    queueEntries.find(
      (entry) => entry.queue_date === appointment?.appointment_date
    ) ?? queueEntries[0] ?? null;
  const processingDays = documentType?.processing_days ?? 0;
  const overdue = isRequestOverdue(row.status, row.submitted_at, processingDays);
  const appointmentLabel = appointment
    ? formatAppointmentSlot(
        appointment.appointment_date,
        appointment.appointment_time
      )
    : null;
  const next = describeStudentNextStep({
    id: row.id,
    status: row.status,
    appointmentLabel,
    correctionNote: row.correction_note,
    expectedReadyLabel: expectedReadyLabel(row.submitted_at, processingDays),
    queueNumber:
      queue && (queue.status === "waiting" || queue.status === "serving")
        ? queue.queue_number
        : null,
    peopleAhead,
    overdue,
  });

  return {
    id: row.id,
    requestNumber: row.request_number,
    documentName: documentType?.name ?? "Registrar document",
    status: row.status,
    appointmentLabel,
    updatedLabel: formatDateTime(row.updated_at),
    correctionNote: row.correction_note,
    expectedReadyLabel: formatCalendarDate(
      expectedReadyDate(row.submitted_at, processingDays)
    ),
    overdue,
    queueNumber: queue?.queue_number ?? null,
    peopleAhead,
    nextTitle: next.title,
    nextDetail: next.detail,
    nextHref: next.href,
    nextAction: next.action,
  };
}

export async function getStudentDashboardData(
  studentId: string
): Promise<StudentDashboardData> {
  const supabase = await createSupabaseServerClient();
  const today = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Manila",
  }).format(new Date());

  const [requestsResult, upcomingResult] = await Promise.all([
    supabase
      .from("document_requests")
      .select(
        "id, request_number, status, submitted_at, updated_at, correction_note, document_types!document_requests_document_type_id_fkey(name, processing_days), appointments(appointment_date, appointment_time, status), queue_entries(queue_number, queue_date, status)"
      )
      .eq("student_id", studentId)
      .order("updated_at", { ascending: false }),
    supabase
      .from("appointments")
      .select("appointment_date, appointment_time")
      .eq("student_id", studentId)
      .in("status", ["scheduled", "checked_in"])
      .gte("appointment_date", today)
      .order("appointment_date", { ascending: true })
      .order("appointment_time", { ascending: true })
      .limit(1),
  ]);

  if (requestsResult.error) {
    throw new Error(`Unable to load requests: ${requestsResult.error.message}`);
  }

  if (upcomingResult.error) {
    throw new Error(
      `Unable to load appointments: ${upcomingResult.error.message}`
    );
  }

  const requests = requestsResult.data as RequestRow[];
  const upcoming = upcomingResult.data[0] ?? null;
  const featured = pickFeatured(requests);
  let peopleAhead: number | null = null;

  if (featured) {
    const appointment = one(featured.appointments);
    if (appointment) {
      const { data: boardRows } = await supabase.rpc("get_queue_board", {
        p_date: appointment.appointment_date,
      });
      const board = boardRows?.[0];
      if (
        board &&
        (board.your_status === "waiting" || board.your_status === "serving")
      ) {
        peopleAhead = board.people_ahead;
      }
    }
  }

  return {
    stats: {
      activeRequests: requests.filter((request) =>
        isActiveRequestStatus(request.status)
      ).length,
      readyForPickup: requests.filter(
        (request) => request.status === "ready_for_pickup"
      ).length,
      completedRequests: requests.filter(
        (request) => request.status === "completed"
      ).length,
      upcomingAppointment: upcoming
        ? formatAppointmentSlot(
            upcoming.appointment_date,
            upcoming.appointment_time
          )
        : null,
    },
    featuredRequest: featured ? toFeaturedRequest(featured, peopleAhead) : null,
  };
}
