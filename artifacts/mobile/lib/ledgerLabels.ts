/**
 * Labels the server writes in French when it records a payment in the
 * register (« Appel de fonds 2025-Q4 — Reçu REC-2026-000074 »). They are
 * stored as text, so the payments screen showed French in every language
 * (found on 6 December 2026). Known patterns are rewritten for display in the
 * reader's language; anything else is shown as stored. The stored value is not changed.
 */
const CALL: Record<string, string> = { fr: "Appel de fonds", en: "Call for funds", ar: "طلب المساهمة", es: "Llamada a fondos" };
const RECEIPT: Record<string, string> = { fr: "Reçu", en: "Receipt", ar: "إيصال", es: "Recibo" }; // as paymentReceiptLabel

const CALL_WITH_RECEIPT = /^Appel de fonds (\S+) — Reçu (\S+)$/;

export function localizeLedgerLabel(label: string | null | undefined, lang: string): string {
  const text = label ?? "";
  if (lang === "fr") return text;
  const m = CALL_WITH_RECEIPT.exec(text);
  if (!m) return text;
  const call = CALL[lang] ?? CALL.fr;
  const receipt = RECEIPT[lang] ?? RECEIPT.fr;
  return `${call} ${m[1]} — ${receipt} ${m[2]}`;
}
