import "server-only";

import {
  addCalendarDays,
  formatAppointmentSlot,
  schoolCalendarDate,
  schoolDayBounds,
  startOfSchoolMonth,
  startOfSchoolWeek,
} from "@/lib/format/datetime";
import { buildRequestProgress } from "@/lib/requests/progress";
import type { RequestHistoryEvent } from "@/lib/requests/progress";
import {
  REQUEST_DOCUMENT_EMBED,
  requestDocumentLabel,
  type RequestDocumentEmbed,
} from "@/lib/requests/document-label";
import { expectedReadyDate, isRequestOverdue } from "@/lib/requests/sla";
import {
  REQUEST_PAGE_SIZE,
  type StaffRequestFilters,
} from "@/lib/registrar/request-filters";
import {
  ACTIVE_REQUEST_STATUSES,
  type AppointmentStatus,
  type RequestStatus,
} from "@/lib/status";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export type StaffRequestSummary = {
  id: string;
  requestNumber: string;
  documentName: string;
  status: RequestStatus;
  submittedAt: string;
  appointmentLabel: string | null;
  studentUserId: string | null;
  studentName: string;
  studentCampusId: string | null;
  processingDays: number;
  expectedReadyOn: string;
  overdue: boolean;
};

export type StaffRequestDetail = StaffRequestSummary & {
  purpose: string | null;
  remarks: string | null;
  completedAt: string | null;
  updatedAt: string;
  studentEmail: string;
  studentPhone: string | null;
  appointmentStatus: AppointmentStatus | null;
  queueNumber: string | null;
  queueDate: string | null;
  correctionNote: string | null;
  history: RequestHistoryEvent[];
  progress: ReturnType<typeof buildRequestProgress>;
};

export type StaffRequestListData = {
  requests: StaffRequestSummary[];
  total: number;
  page: number;
  pageCount: number;
  documentTypes: Array<{ id: string; name: string }>;
};

type ProfileEmbed = {
  id?: string;
  full_name: string | null;
  student_id: string | null;
  email?: string;
  phone?: string | null;
};

type RequestListRow = {
  id: string;
  request_number: string;
  status: RequestStatus;
  submitted_at: string;
  document_types:
    | { name: string; processing_days: number }
    | { name: string; processing_days: number }[]
    | null;
  request_documents?: RequestDocumentEmbed[] | RequestDocumentEmbed | null;
  appointments: {
    appointment_date: string;
    appointment_time: string;
    status: AppointmentStatus;
  } | {
    appointment_date: string;
    appointment_time: string;
    status: AppointmentStatus;
  }[] | null;
  profiles: ProfileEmbed | ProfileEmbed[] | null;
};

type RequestDetailRow = RequestListRow & {
  purpose: string | null;
  remarks: string | null;
  correction_note: string | null;
  updated_at: string;
  completed_at: string | null;
  queue_entries:
    | { queue_number: string; queue_date: string }
    | { queue_number: string; queue_date: string }[]
    | null;
};

function one<T>(value: T | T[] | null | undefined): T | null {
  if (!value) {
    return null;
  }

  return Array.isArray(value) ? (value[0] ?? null) : value;
}

function pickQueue(
  value:
    | { queue_number: string; queue_date: string }
    | { queue_number: string; queue_date: string }[]
    | null,
  appointmentDate?: string
): { queue_number: string; queue_date: string } | null {
  const entries = !value ? [] : Array.isArray(value) ? value : [value];

  if (appointmentDate) {
    const matched = entries.find((entry) => entry.queue_date === appointmentDate);
    if (matched) {
      return matched;
    }
  }

  return (
    [...entries].sort((left, right) =>
      right.queue_date.localeCompare(left.queue_date)
    )[0] ?? null
  );
}

function toSummary(row: RequestListRow): StaffRequestSummary {
  const documentType = one(row.document_types);
  const appointment = one(row.appointments);
  const profile = one(row.profiles);

  return {
    id: row.id,
    requestNumber: row.request_number,
    documentName: requestDocumentLabel(row.document_types, row.request_documents),
    status: row.status,
    submittedAt: row.submitted_at,
    appointmentLabel: appointment
      ? formatAppointmentSlot(
          appointment.appointment_date,
          appointment.appointment_time
        )
      : null,
    studentUserId: profile?.id ?? null,
    studentName: profile?.full_name?.trim() || "Student",
    studentCampusId: profile?.student_id ?? null,
    processingDays: documentType?.processing_days ?? 0,
    expectedReadyOn: expectedReadyDate(
      row.submitted_at,
      documentType?.processing_days ?? 0
    ),
    overdue: isRequestOverdue(
      row.status,
      row.submitted_at,
      documentType?.processing_days ?? 0
    ),
  };
}

const LIST_SELECT =
  `id, request_number, status, submitted_at, document_types!document_requests_document_type_id_fkey(name, processing_days), ${REQUEST_DOCUMENT_EMBED}, appointments(appointment_date, appointment_time, status), profiles!document_requests_student_id_fkey(id, full_name, student_id)`;

const DETAIL_SELECT =
  `id, request_number, status, purpose, remarks, correction_note, submitted_at, updated_at, completed_at, document_types!document_requests_document_type_id_fkey(name, processing_days), ${REQUEST_DOCUMENT_EMBED}, appointments(appointment_date, appointment_time, status), queue_entries(queue_number, queue_date), profiles!document_requests_student_id_fkey(id, full_name, student_id, email, phone)`;

function dateBounds(filter: StaffRequestFilters["date"]): {
  start?: string;
  end?: string;
} {
  if (filter === "all") {
    return {};
  }

  const today = schoolCalendarDate();

  if (filter === "today") {
    return schoolDayBounds(today);
  }

  if (filter === "week") {
    return {
      start: schoolDayBounds(startOfSchoolWeek(today)).start,
      end: schoolDayBounds(addCalendarDays(startOfSchoolWeek(today), 7)).start,
    };
  }

  const monthStart = startOfSchoolMonth(today);
  const nextMonth = `${addCalendarDays(monthStart, 32).slice(0, 7)}-01`;

  return {
    start: schoolDayBounds(monthStart).start,
    end: schoolDayBounds(nextMonth).start,
  };
}

export async function getStaffRequestList(
  filters: StaffRequestFilters
): Promise<StaffRequestListData> {
  const supabase = await createSupabaseServerClient();
  const bounds = dateBounds(filters.date);
  const from = (filters.page - 1) * REQUEST_PAGE_SIZE;
  const to = from + REQUEST_PAGE_SIZE - 1;

  let matchingStudentIds: string[] | null = null;

  if (filters.q) {
    const { data, error } = await supabase
      .from("profiles")
      .select("id")
      .or(
        `full_name.ilike.%${filters.q}%,student_id.ilike.%${filters.q}%,email.ilike.%${filters.q}%`
      )
      .eq("role", "student");

    if (error) {
      throw new Error(`Unable to search students: ${error.message}`);
    }

    matchingStudentIds = (data ?? []).map((row) => row.id);
  }

  let query = supabase
    .from("document_requests")
    .select(LIST_SELECT, { count: "exact" });

  if (filters.status !== "all") {
    query = query.eq("status", filters.status);
  }

  if (filters.documentTypeId) {
    const { data: extraDocuments, error: extraError } = await supabase
      .from("request_documents")
      .select("request_id")
      .eq("document_type_id", filters.documentTypeId);

    if (extraError) {
      throw new Error(`Unable to load document requests: ${extraError.message}`);
    }

    const extraIds = [...new Set((extraDocuments ?? []).map((row) => row.request_id))];
    query =
      extraIds.length > 0
        ? query.or(
            `document_type_id.eq.${filters.documentTypeId},id.in.(${extraIds.join(",")})`
          )
        : query.eq("document_type_id", filters.documentTypeId);
  }

  if (bounds.start) {
    query = query.gte("submitted_at", bounds.start);
  }

  if (bounds.end) {
    query = query.lt("submitted_at", bounds.end);
  }

  if (filters.q) {
    const studentClause =
      matchingStudentIds && matchingStudentIds.length > 0
        ? `,student_id.in.(${matchingStudentIds.join(",")})`
        : "";
    query = query.or(`request_number.ilike.%${filters.q}%${studentClause}`);
  }

  const sortColumn =
    filters.sort === "number"
      ? "request_number"
      : filters.sort === "status"
        ? "status"
        : "submitted_at";

  if (filters.overdue) {
    if (
      filters.status !== "all" &&
      !ACTIVE_REQUEST_STATUSES.includes(
        filters.status as (typeof ACTIVE_REQUEST_STATUSES)[number]
      )
    ) {
      const typesResult = await supabase
        .from("document_types")
        .select("id, name")
        .order("name");

      if (typesResult.error) {
        throw new Error(
          `Unable to load document types: ${typesResult.error.message}`
        );
      }

      return {
        requests: [],
        total: 0,
        page: filters.page,
        pageCount: 1,
        documentTypes: typesResult.data ?? [],
      };
    }

    if (filters.status === "all") {
      query = query.in("status", [...ACTIVE_REQUEST_STATUSES]);
    }
  }

  const listQuery = filters.overdue
    ? query.order(sortColumn, { ascending: filters.sort !== "submitted" }).limit(300)
    : query
        .order(sortColumn, { ascending: filters.sort !== "submitted" })
        .range(from, to);

  const [listResult, typesResult] = await Promise.all([
    listQuery,
    supabase.from("document_types").select("id, name").order("name"),
  ]);

  if (listResult.error) {
    throw new Error(`Unable to load requests: ${listResult.error.message}`);
  }

  if (typesResult.error) {
    throw new Error(
      `Unable to load document types: ${typesResult.error.message}`
    );
  }

  const mapped = ((listResult.data ?? []) as RequestListRow[]).map(toSummary);
  const visible = filters.overdue
    ? mapped.filter((request) => request.overdue)
    : mapped;
  const total = filters.overdue ? visible.length : (listResult.count ?? 0);
  const requests = filters.overdue
    ? visible.slice(from, from + REQUEST_PAGE_SIZE)
    : visible;

  return {
    requests,
    total,
    page: filters.page,
    pageCount: Math.max(1, Math.ceil(total / REQUEST_PAGE_SIZE)),
    documentTypes: typesResult.data ?? [],
  };
}

export async function getStaffRequestDetail(
  requestId: string
): Promise<StaffRequestDetail | null> {
  const supabase = await createSupabaseServerClient();
  const [requestResult, historyResult, notesResult] = await Promise.all([
    supabase
      .from("document_requests")
      .select(DETAIL_SELECT)
      .eq("id", requestId)
      .maybeSingle(),
    supabase
      .from("request_status_history")
      .select(
        "id, old_status, new_status, remarks, created_at, actor:profiles!request_status_history_changed_by_fkey(full_name)"
      )
      .eq("request_id", requestId)
      .order("created_at", { ascending: true }),
    supabase
      .from("request_staff_notes")
      .select("history_id, note")
      .eq("request_id", requestId),
  ]);

  if (requestResult.error) {
    throw new Error(`Unable to load request: ${requestResult.error.message}`);
  }

  if (historyResult.error) {
    throw new Error(
      `Unable to load request history: ${historyResult.error.message}`
    );
  }

  if (notesResult.error) {
    throw new Error(`Unable to load staff notes: ${notesResult.error.message}`);
  }

  if (!requestResult.data) {
    return null;
  }

  const row = requestResult.data as RequestDetailRow;
  const appointment = one(row.appointments);
  const profile = one(row.profiles);
  const queue = pickQueue(row.queue_entries, appointment?.appointment_date);
  const notesByHistory = new Map(
    (notesResult.data ?? [])
      .filter((note) => note.history_id)
      .map((note) => [note.history_id as string, note.note])
  );
  const history = (historyResult.data ?? []).map((event) => {
    const actor = one(
      event.actor as { full_name: string | null } | { full_name: string | null }[] | null
    );

    return {
      id: event.id,
      oldStatus: event.old_status,
      newStatus: event.new_status,
      remarks: event.remarks,
      createdAt: event.created_at,
      actorName: actor?.full_name?.trim() || null,
      staffNote: notesByHistory.get(event.id) ?? null,
    };
  });

  return {
    ...toSummary(row),
    purpose: row.purpose,
    remarks: row.remarks,
    completedAt: row.completed_at,
    updatedAt: row.updated_at,
    studentEmail: profile?.email ?? "",
    studentPhone: profile?.phone ?? null,
    appointmentStatus: appointment?.status ?? null,
    queueNumber: queue?.queue_number ?? null,
    queueDate: queue?.queue_date ?? null,
    correctionNote: row.correction_note,
    history,
    progress: buildRequestProgress(row.status, history, row.submitted_at),
  };
}
