import { useQuery } from "@tanstack/react-query";
import { apiRequest } from "@/lib/api";

export interface MyChargesSummary {
  /** Amount still due across all calls (partial payments deducted). */
  due: number;
  /** Amount called across all non-cancelled calls. */
  total: number;
  /** Part of `total` already settled (total − due, validated payments only). */
  paid: number;
  overdueCount: number;
  underReviewCount: number;
  paidCount: number;
  openCount: number;
  /** paid | overdue | under_review | due | none */
  status: "paid" | "overdue" | "under_review" | "due" | "none";
}

/**
 * The signed-in co-owner's calls for funds, summarised from the API (the
 * server scopes /appels-de-fonds to the resident's own lots). Used by the
 * home screen and the profile instead of the legacy "cotisations" data.
 */
export function useMyCharges(enabled = true) {
  return useQuery({
    queryKey: ["my-charges"],
    enabled,
    staleTime: 30_000,
    queryFn: async (): Promise<MyChargesSummary> => {
      const res = await apiRequest<{ data: Array<{ status: string; remaining?: string; amount: string; amountPaid?: string; dueDate?: string | null }> }>(
        "/appels-de-fonds",
      );
      const rows = (res.data ?? []).filter((a) => a.status !== "cancelled");
      const due = rows.reduce(
        (s, a) => s + Number(a.remaining ?? Number(a.amount) - Number(a.amountPaid ?? 0)),
        0,
      );
      // Late = something still due after the due date, whatever the status: a partly paid call or
      // one whose declared payment awaits validation is late too (« 5 en retard » for 10).
      const now = new Date();
      const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
      const remainingOf = (a: (typeof rows)[number]) => Number(a.remaining ?? Number(a.amount) - Number(a.amountPaid ?? 0));
      const overdueCount = rows.filter(
        (a) => a.status !== "paid" && remainingOf(a) > 0 && (a.status === "overdue" || (!!a.dueDate && a.dueDate.slice(0, 10) < today)),
      ).length;
      const underReviewCount = rows.filter((a) => a.status === "pending_validation").length;
      const status: MyChargesSummary["status"] =
        rows.length === 0
          ? "none"
          : overdueCount > 0
            ? "overdue"
            : due <= 0
              ? "paid"
              : underReviewCount > 0
                ? "under_review"
                : "due";
      const paidCount = rows.filter((a) => a.status === "paid").length;
      const openCount = rows.length - paidCount - overdueCount;
      const total = rows.reduce((s, a) => s + Number(a.amount), 0);
      return { due, total, paid: Math.max(0, total - due), overdueCount, underReviewCount, paidCount, openCount, status };
    },
  });
}
