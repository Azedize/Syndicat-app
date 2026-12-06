import { Router } from "express";
import { db } from "@workspace/db";
import {
  sinistresTable,
  lotsTable,
  buildingsTable,
  usersTable,
  tenantsTable,
} from "@workspace/db/schema";
import { eq, and, desc, inArray } from "drizzle-orm";
import { isSyndicateTeamRole, requireAuth, requireOperationalAccess } from "../../middleware/auth.js";
import { createAlert, sendEmailToMany } from "../../lib/notify.js";
import { incidentNotificationTemplate } from "../../lib/email/templates.js";
import { getUserBuildingIds, getUserLotIds } from "../../lib/scope.js";
import { getScopedClaim } from "./sinistres.service.js";

import { isoDateSchema } from "../../lib/dateSchemas.js";
const router = Router();

function forbidden(message = "Accès refusé") {
  return Object.assign(new Error(message), { status: 403 });
}

async function getClaimBuildingAccess(
  user: NonNullable<Express.Request["user"]>,
  buildingId: string,
) {
  const [building] = await db
    .select({ id: buildingsTable.id, syndicateId: buildingsTable.syndicateId })
    .from(buildingsTable)
    .where(eq(buildingsTable.id, buildingId))
    .limit(1);
  if (!building) return null;

  if (user.role === "super_admin") return building;
  if (isSyndicateTeamRole(user.role)) {
    if (!user.syndicateId || building.syndicateId !== user.syndicateId)
      throw forbidden();
    return building;
  }

  const allowedBuildings = await getUserBuildingIds(user);
  if (!allowedBuildings.includes(buildingId)) throw forbidden();
  return building;
}

function getSupervisedSyndicate(
  req: import("express").Request,
  res: import("express").Response,
): string | null {
  const user = req.user!;
  if (user.role === "super_admin") {
    const syndicateId =
      typeof req.query.syndicateId === "string" ? req.query.syndicateId : "";
    if (req.query.supervision !== "true" || !syndicateId) {
      res.status(403).json({
        error: "La supervision et un syndicat cible sont requis.",
        code: "SUPERVISION_REQUIRED",
      });
      return null;
    }
    return syndicateId;
  }
  if (!user.syndicateId) {
    res.status(403).json({ error: "Syndicat non défini dans le token" });
    return null;
  }
  return user.syndicateId;
}

// GET /sinistres — (no N+1: batch lot lookup)
router.get("/sinistres", requireAuth, async (req, res) => {
  try {
    const user = (req as any).user;
    const { buildingId, status, type } = req.query as Record<string, string>;
    const scopedSyndicateId = getSupervisedSyndicate(req, res);
    if (!scopedSyndicateId) return;

    const conditions: any[] = [];

    if (buildingId) {
      const building = await getClaimBuildingAccess(user, buildingId);
      if (!building)
        return void res.status(404).json({ error: "Immeuble introuvable" });
      if (building.syndicateId !== scopedSyndicateId)
        return void res.status(403).json({ error: "Accès refusé" });
      conditions.push(eq(sinistresTable.buildingId, buildingId));
    } else {
      let ids: string[];
      if (user.role === "super_admin") {
        ids = (
          await db
            .select({ id: buildingsTable.id })
            .from(buildingsTable)
            .where(eq(buildingsTable.syndicateId, scopedSyndicateId))
        ).map((b) => b.id);
      } else {
        ids = isSyndicateTeamRole(user.role)
          ? user.syndicateId
            ? (
                await db
                  .select({ id: buildingsTable.id })
                  .from(buildingsTable)
                  .where(eq(buildingsTable.syndicateId, user.syndicateId))
              ).map((b) => b.id)
            : []
          : await getUserBuildingIds(user);
      }
      if (ids.length === 0) return void res.json({ data: [], total: 0 });
      conditions.push(inArray(sinistresTable.buildingId, ids));
    }

    // Members and tenants only see the incidents they personally reported —
    // they must not see other residents' claims in the syndicate.
    if (user.role === "member" || user.role === "tenant") {
      conditions.push(eq(sinistresTable.reportedById, user.userId));
    }

    if (status) conditions.push(eq(sinistresTable.status, status));
    if (type) conditions.push(eq(sinistresTable.type, type));

    const rows = await db
      .select()
      .from(sinistresTable)
      .where(conditions.length ? and(...conditions) : undefined)
      .orderBy(desc(sinistresTable.createdAt));

    if (rows.length === 0) return void res.json({ data: [], total: 0 });

    // Batch-load lots to avoid N+1
    const lotIds = [
      ...new Set(rows.map((r) => r.lotId).filter(Boolean)),
    ] as string[];
    const lots = lotIds.length
      ? await db
          .select({
            id: lotsTable.id,
            number: lotsTable.number,
            floor: lotsTable.floor,
          })
          .from(lotsTable)
          .where(inArray(lotsTable.id, lotIds))
      : [];
    const lotMap = new Map(lots.map((l) => [l.id, l]));

    const enriched = rows.map((s) => ({
      ...s,
      lot: s.lotId ? (lotMap.get(s.lotId) ?? null) : null,
    }));

    res.json({ data: enriched, total: enriched.length });
  } catch (e) {
    const error = e as { status?: number; message?: string };
    if (error.status)
      return void res
        .status(error.status)
        .json({ error: error.message ?? "Accès refusé" });
    console.error(e);
    res.status(500).json({ error: "Server error" });
  }
});

// POST /sinistres — Declare a claim/incident
// Types and urgencies the app offers, plus older stored values still accepted.
const SINISTRE_TYPES = ["degat_eau", "degat_eaux", "incendie", "vol", "vandalisme", "ascenseur", "dommage_commun", "autre"];
const SINISTRE_URGENCIES = ["low", "medium", "normal", "high", "critical"];

router.post("/sinistres", requireAuth, async (req, res) => {
  try {
    const user = req.user!;
    const {
      buildingId,
      lotId,
      type,
      description,
      date,
      estimatedAmount,
      notes,
      urgency,
      imageUrls,
    } = req.body;

    if (!buildingId || !type || !description || !date) {
      return void res.status(400).json({
        error: "buildingId, type, description et date sont obligatoires",
      });
    }
    if (!isoDateSchema.safeParse(date).success) {
      return void res.status(400).json({ error: "Date invalide (AAAA-MM-JJ)", code: "INVALID_DATE" });
    }
    // Any type, urgency, amount or image string was stored (a negative or non-numeric estimate,
    // a date in the future, a description made of spaces, a device URI as photo).
    const invalid = (error: string) => void res.status(400).json({ error, code: "INVALID_SINISTRE" });
    if (!SINISTRE_TYPES.includes(String(type))) return invalid("Type de sinistre inconnu");
    if (urgency !== undefined && urgency !== null && !SINISTRE_URGENCIES.includes(String(urgency))) return invalid("Niveau d'urgence inconnu");
    if (typeof description !== "string" || description.trim().length < 3) return invalid("Décrivez le sinistre (3 caractères au moins)");
    if (String(date) > new Date().toISOString().slice(0, 10)) return invalid("La date du sinistre ne peut pas être dans le futur");
    if (estimatedAmount !== undefined && estimatedAmount !== null && estimatedAmount !== "") {
      const n = Number(estimatedAmount);
      if (!Number.isFinite(n) || n <= 0) return invalid("Le montant estimé doit être un nombre positif");
    }
    if (imageUrls !== undefined && (!Array.isArray(imageUrls) || imageUrls.some((u: unknown) => typeof u !== "string" || !(u.startsWith("/objects/") || u.startsWith("https://"))))) {
      return invalid("Photo invalide : envoyez-la d'abord sur le serveur");
    }

    const supervisedSyndicateId =
      user.role === "super_admin"
        ? getSupervisedSyndicate(req, res)
        : user.syndicateId;
    if (!supervisedSyndicateId && user.role !== "super_admin") {
      return;
    }

    const building = await getClaimBuildingAccess(user, String(buildingId));
    if (!building)
      return void res.status(404).json({ error: "Immeuble introuvable" });
    if (building.syndicateId !== supervisedSyndicateId) {
      return void res
        .status(403)
        .json({ error: "Accès refusé à cet immeuble" });
    }

    if (lotId) {
      const [lot] = await db
        .select({
          buildingId: lotsTable.buildingId,
          ownerId: lotsTable.ownerId,
          tenantId: lotsTable.tenantId,
        })
        .from(lotsTable)
        .where(eq(lotsTable.id, String(lotId)))
        .limit(1);
      if (!lot || lot.buildingId !== String(buildingId)) {
        return void res.status(400).json({ error: "Lot ou immeuble invalide" });
      }
      // Current owner or co-owner of the lot (ownership register).
      if (user.role === "member" && !(await getUserLotIds(user)).includes(String(lotId))) {
        return void res.status(403).json({ error: "Accès refusé" });
      }
      if (user.role === "tenant" && lot.tenantId !== user.userId) {
        const [tenant] = await db
          .select({ id: tenantsTable.id })
          .from(tenantsTable)
          .where(eq(tenantsTable.email, user.email))
          .limit(1);
        if (!tenant || lot.tenantId !== tenant.id)
          return void res.status(403).json({ error: "Accès refusé" });
      }
    }

    const [sinistre] = await db
      .insert(sinistresTable)
      .values({
        buildingId,
        lotId,
        type,
        description: description.trim(),
        date,
        estimatedAmount: estimatedAmount ? Number(estimatedAmount) : undefined,
        urgency: urgency ?? "normal",
        imageUrls: JSON.stringify(Array.isArray(imageUrls) ? imageUrls : []),
        reportedById: user.userId,
        reportedByName: user.name,
        notes,
      } as any)
      .returning();

    // Find syndicate for scoped alert
    createAlert({
      key: "claim.declared",
      params: { type, description },
      type: "error",
      syndicateId: building?.syndicateId ?? null,
      target: "admin",
    }).catch(() => {});

    (async () => {
      const admins = await db
        .select({ email: usersTable.email })
        .from(usersTable)
        .where(
          building?.syndicateId
            ? and(
                eq(usersTable.syndicateId, building.syndicateId),
                eq(usersTable.role, "syndicate_admin"),
              )
            : eq(usersTable.role, "super_admin"),
        );
      const { subject, html } = incidentNotificationTemplate(
        type,
        description,
        urgency ?? "normal",
      );
      await sendEmailToMany(
        admins.map((a) => a.email),
        subject,
        html,
        "incident_notification",
        building?.syndicateId ?? null,
      );
    })().catch(() => {});

    res
      .status(201)
      .json({ data: sinistre, message: "Sinistre déclaré avec succès" });
  } catch (e) {
    const error = e as { status?: number; message?: string };
    if (error.status)
      return void res
        .status(error.status)
        .json({ error: error.message ?? "Accès refusé" });
    console.error(e);
    res.status(500).json({ error: "Server error" });
  }
});

// PUT /sinistres/:id — Update claim status/amounts
router.put(
  "/sinistres/:id",
  requireAuth,
  requireOperationalAccess,
  async (req, res) => {
    try {
      const user = req.user!;
      const syndicateId = getSupervisedSyndicate(req, res);
      if (!syndicateId) return;
      const existing = await getScopedClaim(String(req.params.id), syndicateId);
      if (!existing)
        return void res
          .status(404)
          .json({ error: "Sinistre introuvable ou accès refusé" });

      const allowed = [
        "status",
        "urgency",
        "estimatedAmount",
        "indemnisedAmount",
        "claimNumber",
        "notes",
        "contractorId",
        "resolutionNote",
        "invoiceUrl",
        "imageUrls",
      ];
      const updates: Record<string, any> = {};
      for (const k of allowed) {
        if (req.body[k] !== undefined) {
          updates[k] =
            k === "imageUrls" && Array.isArray(req.body[k])
              ? JSON.stringify(req.body[k])
              : req.body[k];
        }
      }
      // Auto-set resolvedAt when closing
      if (req.body.status === "resolved" || req.body.status === "closed") {
        updates.resolvedAt = new Date();
      }

      const [updated] = await db
        .update(sinistresTable)
        .set(updates)
        .where(
          and(
            eq(sinistresTable.id, String(req.params.id)),
            eq(sinistresTable.buildingId, existing.buildingId),
          ),
        )
        .returning();

      if (!updated)
        return void res.status(404).json({ error: "Sinistre introuvable" });
      res.json({ data: updated, message: "Sinistre mis à jour" });
    } catch (e) {
      const error = e as { status?: number; message?: string };
      if (error.status)
        return void res
          .status(error.status)
          .json({ error: error.message ?? "Accès refusé" });
      console.error(e);
      res.status(500).json({ error: "Server error" });
    }
  },
);

export default router;
