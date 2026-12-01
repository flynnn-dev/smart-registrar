import { describe, expect, it } from "vitest";

import { requestDocumentLabel, requestDocumentNames } from "@/lib/requests/document-label";

describe("requestDocumentLabel", () => {
  it("joins the primary document with the extra documents on the request", () => {
    const names = requestDocumentNames(
      { name: "Transcript of Records" },
      [
        { document_types: { name: "Certificate of Enrollment" } },
        { document_types: { name: "Transcript of Records" } },
      ]
    );

    expect(names).toEqual(["Transcript of Records", "Certificate of Enrollment"]);
    expect(
      requestDocumentLabel({ name: "Transcript of Records" }, [
        { document_types: { name: "Certificate of Enrollment" } },
      ])
    ).toBe("Transcript of Records, Certificate of Enrollment");
  });

  it("keeps a single document unchanged", () => {
    expect(requestDocumentLabel({ name: "Diploma Request" }, [])).toBe("Diploma Request");
  });
});
