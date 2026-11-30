"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { resubmitStudentRequest } from "@/lib/student/request-actions";

type ResubmitRequestFormProps = {
  requestId: string;
  purpose: string | null;
  remarks: string | null;
  correctionNote: string | null;
};

export function ResubmitRequestForm({
  requestId,
  purpose,
  remarks,
  correctionNote,
}: ResubmitRequestFormProps) {
  const router = useRouter();
  const [nextPurpose, setNextPurpose] = useState(purpose ?? "");
  const [nextRemarks, setNextRemarks] = useState(remarks ?? "");
  const [pending, setPending] = useState(false);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setPending(true);
    const result = await resubmitStudentRequest(requestId, {
      purpose: nextPurpose,
      remarks: nextRemarks,
    });
    setPending(false);

    if ("error" in result) {
      toast.error(result.error);
      return;
    }

    toast.success("Request sent back to the registrar");
    router.refresh();
  }

  return (
    <form onSubmit={onSubmit} className="surface-card space-y-4 p-5 sm:p-6">
      <div>
        <h3 className="text-section">Update and resubmit</h3>
        <p className="mt-1 text-sm text-muted-foreground">
          {correctionNote?.trim() ||
            "The registrar asked for a correction before this request can continue."}
        </p>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="resubmit-purpose">Purpose</Label>
        <Textarea
          id="resubmit-purpose"
          value={nextPurpose}
          onChange={(event) => setNextPurpose(event.target.value)}
          maxLength={500}
          required
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="resubmit-remarks">Notes for the office</Label>
        <Textarea
          id="resubmit-remarks"
          value={nextRemarks}
          onChange={(event) => setNextRemarks(event.target.value)}
          maxLength={500}
        />
      </div>
      <Button type="submit" disabled={pending}>
        {pending ? "Sending…" : "Update and resubmit"}
      </Button>
    </form>
  );
}
