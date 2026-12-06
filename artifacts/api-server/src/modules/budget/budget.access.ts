import { db } from "@workspace/db";
import { syndicatesTable } from "@workspace/db/schema";
import { eq } from "drizzle-orm";
import { isSyndicateTeamRole } from "../../middleware/auth.js";

/** True when the user is syndicate-scoped (not super_admin). Used for row-level scoping in finance queries. */
export function isSyndicateScoped(role: string): boolean {
  return isSyndicateTeamRole(role as any);
}

/**
 * Council roles are co-owners too: they read and pay their OWN calls like a
 * member (scoped to the calls they owe). 24 presidents, 18 secretaries and 34
 * council members with unpaid calls could neither see nor pay them.
 */
export const PERSONAL_CHARGE_ROLES = ["member", "president", "secretary", "committee_member"] as const;
export const isPersonalChargeRole = (role: string) => (PERSONAL_CHARGE_ROLES as readonly string[]).includes(role);

export const CHARGE_READ_ROLES = [
  "super_admin",
  "syndicate_admin",
  "treasurer",
  "member",
  "president",
  "secretary",
  "committee_member",
] as const;

export async function resolveSupervisedChargeSyndicate(req: any): Promise<string> {
  if (req.query.supervision !== "true") {
    throw Object.assign(
      new Error("La supervision est requise pour cibler un syndicat."),
      { status: 403, code: "SUPERVISION_REQUIRED" },
    );
  }

  const syndicateId =
    typeof req.query.syndicateId === "string"
      ? req.query.syndicateId.trim()
      : "";
  if (!syndicateId) {
    throw Object.assign(new Error("syndicateId est requis."), {
      status: 403,
      code: "SYNDICATE_TARGET_REQUIRED",
    });
  }

  const [syndicate] = await db
    .select({ id: syndicatesTable.id })
    .from(syndicatesTable)
    .where(eq(syndicatesTable.id, syndicateId))
    .limit(1);
  if (!syndicate) {
    throw Object.assign(new Error("Syndicat introuvable."), { status: 404 });
  }
  return syndicateId;
}
