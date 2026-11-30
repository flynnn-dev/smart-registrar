import "server-only";

import {
  formatAppointmentSlot,
  formatProcessingDays,
} from "@/lib/format/datetime";
import type { RequestStatus } from "@/lib/status";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export type RequestDocumentType = {
  id: string;
  name: string;
  description: string | null;
  processingDays: number;
  processingLabel: string;
};

export type AppointmentSlot = {
  date: string;
  time: string;
  capacity: number;
  booked: number;
  remaining: number;
};

export type RequestReceipt = {
  id: string;
  requestNumber: string;
  queueNumber: string | null;
  status: RequestStatus;
  documentName: string;
  documents: {
    name: string;
    requestNumber: string;
    queueNumber: string | null;
  }[];
  purpose: string | null;
  appointmentLabel: string | null;
};

type ReceiptRow = {
  id: string;
  request_number: string;
  appointment_id: string | null;
  status: RequestStatus;
  purpose: string | null;
  document_types: { name: string } | { name: string }[] | null;
  appointments: {
    appointment_date: string;
    appointment_time: string;
  } | {
    appointment_date: string;
    appointment_time: string;
  }[] | null;
  queue_entries: {
    queue_number: string;
  } | {
    queue_number: string;
  }[] | null;
};

function one<T>(value: T | T[] | null | undefined): T | null {
  if (!value) {
    return null;
  }

  return Array.isArray(value) ? (value[0] ?? null) : value;
}

export async function getRequestDocumentTypes(): Promise<RequestDocumentType[]> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("document_types")
    .select("id, name, description, processing_days")
    .eq("is_active", true)
    .order("name");

  if (error) {
    throw new Error(`Unable to load document types: ${error.message}`);
  }

  return data.map((row) => ({
    id: row.id,
    name: row.name,
    description: row.description,
    processingDays: row.processing_days,
    processingLabel: formatProcessingDays(row.processing_days),
  }));
}

export async function getAvailableAppointmentSlots(): Promise<AppointmentSlot[]> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc(
    "list_available_appointment_slots",
    {
      p_from: null,
      p_to: null,
    }
  );

  if (error) {
    throw new Error(`Unable to load appointment slots: ${error.message}`);
  }

  return (data ?? []).map((row) => ({
    date: row.appointment_date,
    time: row.appointment_time,
    capacity: row.capacity,
    booked: row.booked,
    remaining: row.remaining,
  }));
}

export async function getStudentRequestReceipt(
  requestId: string,
  studentId: string
): Promise<RequestReceipt | null> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("document_requests")
    .select(
      "id, request_number, appointment_id, status, purpose, document_types!document_requests_document_type_id_fkey(name), appointments(appointment_date, appointment_time), queue_entries(queue_number)"
    )
    .eq("id", requestId)
    .eq("student_id", studentId)
    .maybeSingle();

  if (error) {
    throw new Error(`Unable to load request: ${error.message}`);
  }

  if (!data) {
    return null;
  }

  const row = data as ReceiptRow;
  const documentType = one(row.document_types);
  const appointment = one(row.appointments);
  const queue = one(row.queue_entries);

  const documentName = documentType?.name ?? "Registrar document";
  let documents = [
    {
      name: documentName,
      requestNumber: row.request_number,
      queueNumber: queue?.queue_number ?? null,
    },
  ];

  if (row.appointment_id) {
    const { data: related, error: relatedError } = await supabase
      .from("document_requests")
      .select(
        "request_number, document_types!document_requests_document_type_id_fkey(name), queue_entries(queue_number)"
      )
      .eq("appointment_id", row.appointment_id)
      .eq("student_id", studentId)
      .order("request_number");

    if (relatedError) {
      throw new Error(`Unable to load request: ${relatedError.message}`);
    }

    if (related && related.length > 0) {
      documents = related.map((item) => {
        const relatedDocument = one(
          item.document_types as { name: string } | { name: string }[] | null
        );
        const relatedQueue = one(
          item.queue_entries as
            | { queue_number: string }
            | { queue_number: string }[]
            | null
        );

        return {
          name: relatedDocument?.name ?? "Registrar document",
          requestNumber: item.request_number,
          queueNumber: relatedQueue?.queue_number ?? null,
        };
      });
    }
  }

  const { data: extras } = await supabase
    .from("request_documents")
    .select("document_types!request_documents_document_type_id_fkey(name)")
    .eq("request_id", row.id);

  for (const extra of extras ?? []) {
    const extraDocument = one(
      extra.document_types as { name: string } | { name: string }[] | null
    );

    if (
      extraDocument?.name &&
      !documents.some((document) => document.name === extraDocument.name)
    ) {
      documents.push({
        name: extraDocument.name,
        requestNumber: row.request_number,
        queueNumber: queue?.queue_number ?? null,
      });
    }
  }

  return {
    id: row.id,
    requestNumber: row.request_number,
    queueNumber: queue?.queue_number ?? null,
    status: row.status,
    documentName,
    documents,
    purpose: row.purpose,
    appointmentLabel: appointment
      ? formatAppointmentSlot(
          appointment.appointment_date,
          appointment.appointment_time
        )
      : null,
  };
}
