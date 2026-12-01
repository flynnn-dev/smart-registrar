export const REQUEST_DOCUMENT_EMBED =
  "request_documents(document_types!request_documents_document_type_id_fkey(name))";

type NamedDocument = { name: string };

export type RequestDocumentEmbed = {
  document_types: NamedDocument | NamedDocument[] | null;
};

function one<T>(value: T | T[] | null | undefined): T | null {
  if (!value) {
    return null;
  }

  return Array.isArray(value) ? (value[0] ?? null) : value;
}

export function requestDocumentNames(
  primary: NamedDocument | NamedDocument[] | null | undefined,
  extras: RequestDocumentEmbed[] | RequestDocumentEmbed | null | undefined,
  fallback = "Registrar document"
): string[] {
  const primaryName = one(primary)?.name;
  const rows = !extras ? [] : Array.isArray(extras) ? extras : [extras];
  const names = [primaryName, ...rows.map((item) => one(item.document_types)?.name)].filter(
    (name): name is string => Boolean(name)
  );
  const unique = [...new Set(names)];

  return unique.length > 0 ? unique : [fallback];
}

export function requestDocumentLabel(
  primary: NamedDocument | NamedDocument[] | null | undefined,
  extras: RequestDocumentEmbed[] | RequestDocumentEmbed | null | undefined,
  fallback = "Registrar document"
): string {
  return requestDocumentNames(primary, extras, fallback).join(", ");
}
