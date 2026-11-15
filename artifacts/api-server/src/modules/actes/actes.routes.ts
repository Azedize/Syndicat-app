import { Router } from "express";
import { db } from "@workspace/db";
import { actesAdministratifsTable, syndicatesTable } from "@workspace/db/schema";
import { and, eq, desc, sql } from "drizzle-orm";
import { requireAuth, requireRole } from "../../middleware/auth.js";
import { serverAuditLog } from "../../lib/audit.js";
import { isoDateSchema, optionalIsoDateSchema } from "../../lib/dateSchemas.js";

const router = Router();

const ACTE_TYPES = ["convocation", "decision", "pv", "proces_verbal_ag", "resolution", "mandat", "attestation", "courrier_officiel"] as const;
const ACTE_STATUTS = ["brouillon", "valide", "diffuse", "archive"] as const;

// ─── GET /actes ───────────────────────────────────────────────────────────────

router.get("/actes", requireAuth, async (req, res) => {
  const { role, syndicateId } = req.user!;
  if (role === "super_admin" && req.query.supervision !== "true") {
    res.status(403).json({
      error: "La supervision est requise pour consulter les actes syndicaux.",
      code: "SUPERVISION_REQUIRED",
    });
    return;
  }
  if (!syndicateId && role !== "super_admin") {
    res.status(400).json({ error: "Syndicat requis" });
    return;
  }
  try {
    const rows = await db
      .select()
      .from(actesAdministratifsTable)
      .where(
        role === "super_admin"
          ? undefined
          : eq(actesAdministratifsTable.syndicateId, syndicateId!),
      )
      .orderBy(desc(actesAdministratifsTable.date));
    res.json({ data: rows });
  } catch (err) {
    req.log.error({ err }, "GET /actes error");
    res.status(500).json({ error: "Erreur serveur" });
  }
});

// ─── GET /actes/:id ──────────────────────────────────────────────────────────

router.get("/actes/:id", requireAuth, async (req, res) => {
  const { id } = req.params as { id: string };
  const { role, syndicateId } = req.user!;
  if (role === "super_admin" && req.query.supervision !== "true") {
    res.status(403).json({
      error: "La supervision est requise pour consulter cet acte syndical.",
      code: "SUPERVISION_REQUIRED",
    });
    return;
  }
  if (role !== "super_admin" && !syndicateId) {
    res.status(403).json({ error: "Syndicat non défini dans le token" });
    return;
  }
  try {
    const [acte] = await db
      .select()
      .from(actesAdministratifsTable)
      .where(eq(actesAdministratifsTable.id, id));
    if (!acte) {
      res.status(404).json({ error: "Acte introuvable" });
      return;
    }
    if (role !== "super_admin" && acte.syndicateId !== syndicateId) {
      res.status(403).json({ error: "Accès refusé" });
      return;
    }
    res.json(acte);
  } catch (err) {
    req.log.error({ err }, "GET /actes/:id error");
    res.status(500).json({ error: "Erreur serveur" });
  }
});

// ─── POST /actes ──────────────────────────────────────────────────────────────

router.post(
  "/actes",
  requireAuth,
  // Secretary creates administrative acts; president signs them.
  requireRole("syndicate_admin", "secretary", "president"),
  async (req, res) => {
    const { role, syndicateId, userId, name } = req.user!;
    const {
      type,
      statut = "brouillon",
      numero,
      titre,
      objet,
      date,
      dateEcheance,
      auteur,
      signataires = [],
      destinataires = [],
      resumeContenu,
      important = false,
    } = req.body as {
      type: string;
      statut?: string;
      numero: string;
      titre: string;
      objet: string;
      date: string;
      dateEcheance?: string;
      auteur: string;
      signataires?: string[];
      destinataires?: string[];
      resumeContenu?: string;
      important?: boolean;
    };

    if (!type || !numero || !titre || !objet || !date || !auteur) {
      res.status(400).json({
        error:
          "Champs obligatoires manquants : type, numero, titre, objet, date, auteur",
      });
      return;
    }

    // The values the app offers; anything else (a typo, 2026-02-30) was stored as is.
    if (
      !ACTE_TYPES.includes(type as (typeof ACTE_TYPES)[number]) ||
      !ACTE_STATUTS.includes(statut as (typeof ACTE_STATUTS)[number]) ||
      !isoDateSchema.safeParse(date).success ||
      !optionalIsoDateSchema.safeParse(dateEcheance).success
    ) {
      res.status(400).json({ error: "Données de l'acte invalides.", code: "INVALID_ACTE" });
      return;
    }

    if (role === "super_admin" && req.query.supervision !== "true") {
      res.status(403).json({
        error:
          "Les Super Admins doivent activer le mode supervision pour créer un acte syndical.",
        code: "SUPERVISION_REQUIRED",
      });
      return;
    }

    const targetSyndicateId =
      role === "super_admin"
        ? ((req.body.syndicateId as string | undefined) ?? syndicateId)
        : syndicateId;

    if (!targetSyndicateId) {
      res.status(400).json({ error: "Syndicat requis" });
      return;
    }

    try {
      const [targetSyndicate] = await db
        .select({ id: syndicatesTable.id })
        .from(syndicatesTable)
        .where(eq(syndicatesTable.id, targetSyndicateId));
      if (!targetSyndicate) {
        res.status(404).json({ error: "Syndicat introuvable" });
        return;
      }

      // A reference number names one act of the condominium.
      const [taken] = await db
        .select({ id: actesAdministratifsTable.id })
        .from(actesAdministratifsTable)
        .where(
          and(
            eq(actesAdministratifsTable.syndicateId, targetSyndicateId),
            sql`lower(trim(${actesAdministratifsTable.numero})) = lower(trim(${numero}))`,
          ),
        )
        .limit(1);
      if (taken) {
        res.status(409).json({
          error: "Ce numéro de référence est déjà utilisé par un autre acte de la copropriété.",
          code: "ACTE_NUMBER_TAKEN",
        });
        return;
      }

      const [created] = await db
        .insert(actesAdministratifsTable)
        .values({
          syndicateId: targetSyndicateId,
          createdById: userId,
          type,
          statut,
          numero,
          titre,
          objet,
          date,
          dateEcheance: dateEcheance ?? null,
          auteur,
          signataires,
          destinataires,
          resumeContenu: resumeContenu ?? null,
          important,
        })
        .returning();

      await serverAuditLog(req, {
        syndicateId: targetSyndicateId,
        action: "acte.create",
        entity: "acte_administratif",
        entityId: created.id,
        details: `Créé: ${titre} (${type}, ${statut})`,
      });

      res.status(201).json(created);
    } catch (err) {
      req.log.error({ err }, "POST /actes error");
      res.status(500).json({ error: "Erreur serveur" });
    }
  },
);

// ─── PATCH /actes/:id ─────────────────────────────────────────────────────────

router.patch(
  "/actes/:id",
  requireAuth,
  requireRole("syndicate_admin", "super_admin"),
  async (req, res) => {
    const { id } = req.params as { id: string };
    const { role, syndicateId, userId, name } = req.user!;
    if (role === "super_admin" && req.query.supervision !== "true") {
      res.status(403).json({
        error:
          "Les Super Admins doivent activer le mode supervision pour modifier un acte syndical.",
        code: "SUPERVISION_REQUIRED",
      });
      return;
    }
    if (role !== "super_admin" && !syndicateId) {
      res.status(403).json({ error: "Syndicat non défini dans le token" });
      return;
    }
    try {
      const [existing] = await db
        .select()
        .from(actesAdministratifsTable)
        .where(eq(actesAdministratifsTable.id, id));
      if (!existing) {
        res.status(404).json({ error: "Acte introuvable" });
        return;
      }
      if (role !== "super_admin" && existing.syndicateId !== syndicateId) {
        res.status(403).json({ error: "Accès refusé" });
        return;
      }

      const updates: Partial<typeof existing> = {};
      const allowed = [
        "statut",
        "titre",
        "objet",
        "date",
        "dateEcheance",
        "auteur",
        "signataires",
        "destinataires",
        "resumeContenu",
        "important",
      ] as const;
      for (const key of allowed) {
        if (req.body[key] !== undefined) (updates as any)[key] = req.body[key];
      }

      const [updated] = await db
        .update(actesAdministratifsTable)
        .set(updates)
        .where(eq(actesAdministratifsTable.id, id))
        .returning();

      await serverAuditLog(req, {
        syndicateId: existing.syndicateId ?? undefined,
        action: "acte.update",
        entity: "acte_administratif",
        entityId: id,
        details: `Mis à jour: ${Object.keys(updates).join(", ")}`,
      });

      res.json(updated);
    } catch (err) {
      req.log.error({ err }, "PATCH /actes/:id error");
      res.status(500).json({ error: "Erreur serveur" });
    }
  },
);

// ─── DELETE /actes/:id ────────────────────────────────────────────────────────

router.delete(
  "/actes/:id",
  requireAuth,
  requireRole("syndicate_admin", "super_admin"),
  async (req, res) => {
    const { id } = req.params as { id: string };
    const { role, syndicateId, userId, name } = req.user!;
    if (role === "super_admin" && req.query.supervision !== "true") {
      res.status(403).json({
        error:
          "Les Super Admins doivent activer le mode supervision pour supprimer un acte syndical.",
        code: "SUPERVISION_REQUIRED",
      });
      return;
    }
    if (role !== "super_admin" && !syndicateId) {
      res.status(403).json({ error: "Syndicat non défini dans le token" });
      return;
    }
    try {
      const [existing] = await db
        .select()
        .from(actesAdministratifsTable)
        .where(eq(actesAdministratifsTable.id, id));
      if (!existing) {
        res.status(404).json({ error: "Acte introuvable" });
        return;
      }
      if (role !== "super_admin" && existing.syndicateId !== syndicateId) {
        res.status(403).json({ error: "Accès refusé" });
        return;
      }

      await db
        .delete(actesAdministratifsTable)
        .where(eq(actesAdministratifsTable.id, id));

      await serverAuditLog(req, {
        syndicateId: existing.syndicateId ?? undefined,
        action: "acte.delete",
        entity: "acte_administratif",
        entityId: id,
        details: `Supprimé: ${existing.titre}`,
      });

      res.json({ ok: true });
    } catch (err) {
      req.log.error({ err }, "DELETE /actes/:id error");
      res.status(500).json({ error: "Erreur serveur" });
    }
  },
);

export default router;
