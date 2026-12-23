/** Napaka z besedilom, ki ga lahko neposredno pokažemo uporabniku. */
export class UserError extends Error {}

export function describeError(reason: unknown): string {
  if (reason instanceof UserError) return reason.message;
  const code = String(
    (reason as { code?: unknown } | null)?.code ?? "",
  ).replace(/^firestore\//, "");
  switch (code) {
    case "permission-denied":
    case "unauthenticated":
      return "Za to dejanje nimate dovoljenja ali pa je bil dostop spremenjen.";
    case "unavailable":
    case "deadline-exceeded":
      return "Ni povezave s strežnikom. Preverite internet in poskusite znova.";
    case "resource-exhausted":
      return "Dnevna omejitev baze je dosežena. Poskusite znova jutri.";
    case "aborted":
      return "Podatki so se medtem spremenili. Poskusite znova.";
    case "invalid-argument":
      return "Vnos ni veljaven ali pa je prevelik.";
    default:
      return (
        "Operacija ni uspela. Poskusite znova." +
        (code ? " (" + code + ")" : "")
      );
  }
}
