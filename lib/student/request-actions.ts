"use server";

import { revalidatePath } from "next/cache";

import { getAuthContext } from "@/lib/auth/session";
import {
  documentRequestSchema,
  type DocumentRequestValues,
} from "@/lib/student/request-schema";
import { createSupabaseServerClient } from "@/lib/supabase/server";

function toRequestError(message: string): string {
  const known = [
    "Enter a purpose of at least 10 characters.",
    "Purpose is too long.",
    "Notes are too long.",
    "Select a valid document type.",
    "Select an appointment schedule.",
    "Select a future appointment schedule.",
    "That appointment slot is not offered.",
    "This appointment slot is no longer available.",
    "You already have an appointment in that slot.",
    "Only students can submit document requests.",
    "The registrar is closed on that date.",
    "Only students can update a request.",
    "This request cannot be resubmitted.",
    "Enter a purpose of at least 10 characters.",
    "Purpose is too long.",
    "Notes are too long.",
  ];

  return known.find((item) => message.includes(item))
    ?? "We could not submit your request. Please try again.";
}

export async function createStudentDocumentRequest(
  values: DocumentRequestValues
): Promise<{ requestId: string } | { error: string }> {
  const parsed = documentRequestSchema.safeParse(values);

  if (!parsed.success) {
    return { error: "Check your request details and try again." };
  }

  const context = await getAuthContext();

  if (!context || context.profile.role !== "student") {
    return { error: "You must be signed in as a student." };
  }

  const supabase = await createSupabaseServerClient();
  const documentTypeIds = parsed.data.documentTypeIds;
  const [firstDocumentId] = documentTypeIds;

  if (!firstDocumentId) {
    return { error: "Select a document type." };
  }

  const { data, error } = await supabase.rpc("create_student_document_request", {
    p_document_type_id: firstDocumentId,
    p_purpose: parsed.data.purpose,
    p_remarks: parsed.data.remarks || null,
    p_appointment_date: parsed.data.appointmentDate,
    p_appointment_time: parsed.data.appointmentTime,
  });

  let requestId = data?.[0]?.request_id;
  let appointmentId: string | null = null;

  if (error?.message.includes("You already have an appointment in that slot.")) {
    const { data: appointments, error: appointmentError } = await supabase
      .from("appointments")
      .select("id, appointment_time")
      .eq("student_id", context.userId)
      .eq("appointment_date", parsed.data.appointmentDate)
      .in("status", ["scheduled", "checked_in"]);

    const existing = appointments?.find(
      (appointment) =>
        appointment.appointment_time.slice(0, 5) ===
        parsed.data.appointmentTime.slice(0, 5)
    );

    if (appointmentError || !existing) {
      return { error: toRequestError(error.message) };
    }

    appointmentId = existing.id;
  } else if (error) {
    return { error: toRequestError(error.message) };
  } else if (!requestId) {
    return { error: "We could not submit your request. Please try again." };
  } else {
    const { data: createdRequest, error: createdError } = await supabase
      .from("document_requests")
      .select("appointment_id")
      .eq("id", requestId)
      .maybeSingle();

    if (createdError || !createdRequest?.appointment_id) {
      return { error: "We could not submit your request. Please try again." };
    }

    appointmentId = createdRequest.appointment_id;
  }

  if (!appointmentId) {
    return { error: "We could not submit your request. Please try again." };
  }

  const { data: existingRequests, error: existingError } = await supabase
    .from("document_requests")
    .select("id, document_type_id")
    .eq("appointment_id", appointmentId);

  if (existingError) {
    return { error: "We could not submit your request. Please try again." };
  }

  const savedIds = new Set(
    (existingRequests ?? []).map((request) => request.document_type_id)
  );
  const missingIds = documentTypeIds.filter((id) => !savedIds.has(id));

  if (missingIds.length > 0) {
    const { data: attachedId, error: attachError } = await supabase.rpc(
      "attach_student_request_documents",
      {
        p_appointment_id: appointmentId,
        p_document_type_ids: missingIds,
        p_purpose: parsed.data.purpose,
        p_remarks: parsed.data.remarks || null,
      }
    );

    if (attachError) {
      return { error: toRequestError(attachError.message) };
    }

    requestId = attachedId ?? requestId;
  }

  requestId = requestId ?? existingRequests?.[0]?.id;

  if (!requestId) {
    const { data: savedRequest } = await supabase
      .from("document_requests")
      .select("id")
      .eq("appointment_id", appointmentId)
      .limit(1)
      .maybeSingle();
    requestId = savedRequest?.id;
  }

  if (!requestId) {
    return { error: "We could not submit your request. Please try again." };
  }

  revalidatePath("/student/dashboard");
  revalidatePath("/student/requests");
  revalidatePath("/student/requests/new");
  revalidatePath(`/student/requests/${requestId}`);

  return { requestId };
}

export async function resubmitStudentRequest(
  requestId: string,
  values: Pick<DocumentRequestValues, "purpose" | "remarks">
): Promise<{ ok: true } | { error: string }> {
  const parsed = documentRequestSchema
    .pick({ purpose: true, remarks: true })
    .safeParse(values);

  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? "Check the request and try again.",
    };
  }

  const context = await getAuthContext();

  if (!context || context.profile.role !== "student") {
    return { error: "You must be signed in as a student." };
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("resubmit_student_request", {
    p_request_id: requestId,
    p_purpose: parsed.data.purpose,
    p_remarks: parsed.data.remarks || null,
  });

  if (error) {
    return { error: toRequestError(error.message) };
  }

  revalidatePath("/student/dashboard");
  revalidatePath("/student/requests");
  revalidatePath(`/student/requests/${requestId}`);
  revalidatePath("/registrar/requests");
  revalidatePath(`/registrar/requests/${requestId}`);

  return { ok: true };
}
