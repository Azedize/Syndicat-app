import { Router } from "express";
import { db } from "@workspace/db";
import {
  appelPaymentsTable,
  membersTable,
  syndicatesTable,
  cotisationsTable,
  ledgerEntriesTable,
  unionActionsTable,
  supportTicketsTable,
  usersTable,
  electionsTable,
  buildingsTable,
  lotsTable,
  tenantsTable,
  sinistresTable,
  documentsTable,
  meetingsTable,
  appelsDeFondsTable,
} from "@workspace/db/schema";
import {
  eq,
  and,
  count,
  gte,
  desc,
  sql,
  inArray,
} from "drizzle-orm";
import { requireAuth, requireRole } from "../../middleware/auth.js";
import { syndicateWhere } from "../../lib/syndicate-filter.js";
import { fromCents, toCents } from "../../lib/treasury.js";
import {
  METRIC_DEFINITIONS,
  cashBalances,
  collectionRate,
  ledgerFlows,
  ymd,
} from "../../lib/finance-metrics.js";
import { flowsIn, syndicateCurrency, lastNMonths } from "./statistics.service.js";

/** Syndicate a statistics request is scoped to (null: the whole platform, super admin only). */
function statisticsScope(req: any): string | null {
  syndicateWhere(req, syndicatesTable.id); // validates supervision / token scope
  if (req.user!.role === "super_admin") return (req.query.syndicateId as string | undefined) || null;
  return req.user!.syndicateId!;
}

const router = Router();

function respondWithStatisticsError(req: any, res: any, err: unknown): void {
  req.log.error(err);
  const details =
    err && typeof err === "object"
      ? (err as {
          status?: unknown;
          code?: unknown;
          message?: unknown;
        })
      : {};
  const status =
    typeof details.status === "number"
      ? details.status
      : typeof details.status === "string"
        ? Number(details.status)
        : NaN;

  if (Number.isInteger(status) && status >= 400 && status < 500) {
    res.status(status).json({
      error:
        typeof details.message === "string"
          ? details.message
          : "Requête invalide",
      ...(typeof details.code === "string" ? { code: details.code } : {}),
    });
    return;
  }

  res.status(500).json({ error: "Erreur serveur" });
}

async function resolveScopedSyndicateId(req: any): Promise<string> {
  const user = req.user!;
  if (user.role !== "super_admin") {
    if (!user.syndicateId) {
      throw Object.assign(new Error("Syndicat non défini dans le token"), {
        status: 403,
      });
    }
    return user.syndicateId;
  }

  if (req.query.supervision !== "true") {
    throw Object.assign(
      new Error(
        "Les Super Admins doivent activer le mode supervision pour accéder aux statistiques d'un syndicat.",
      ),
      { status: 403, code: "SUPERVISION_REQUIRED" },
    );
  }

  const syndicateId =
    typeof req.query.syndicateId === "string"
      ? req.query.syndicateId.trim()
      : "";
  if (!syndicateId) {
    throw Object.assign(new Error("Un syndicat cible est requis"), {
      status: 400,
    });
  }

  const [target] = await db
    .select({ id: syndicatesTable.id })
    .from(syndicatesTable)
    .where(eq(syndicatesTable.id, syndicateId))
    .limit(1);
  if (!target) {
    throw Object.assign(new Error("Syndicat cible introuvable"), {
      status: 404,
    });
  }
  return syndicateId;
}

// ─── Platform-wide statistics (super_admin only) ──────────────────────────────
router.get(
  "/statistics/platform",
  requireAuth,
  requireRole("super_admin"),
  async (req, res) => {
    try {
      // 6 months by default; the screen asks 12 for its quarter and year views.
      const requested = Number.parseInt(String(req.query.months ?? ""), 10);
      const months = lastNMonths(Number.isInteger(requested) && requested >= 1 && requested <= 24 ? requested : 6);

      const [
        syndicatesRows,
        totalMembersRow,
        activeMembersRow,
        platformFlows,
        openTicketsRow,
        activeSubs,
      ] = await Promise.all([
        db
          .select({ id: syndicatesTable.id, status: syndicatesTable.status })
          .from(syndicatesTable),
        db.select({ value: count() }).from(membersTable),
        db
          .select({ value: count() })
          .from(membersTable)
          .where(eq(membersTable.status, "active")),
        ledgerFlows({ syndicateId: null }),
        db
          .select({ value: count() })
          .from(supportTicketsTable)
          .where(eq(supportTicketsTable.status, "open")),
        db
          .select({ value: count() })
          .from(syndicatesTable)
          .where(eq(syndicatesTable.status, "active")),
      ]);

      // Monthly charts (last 6 months) from the journal, MAD only.
      const dailyFlows = (await ledgerFlows({ syndicateId: null }, { from: ymd(months[0].from), byDay: true })).filter((f) => f.currency === "MAD");
      const inMonth = (m: { from: Date; to: Date }) => dailyFlows.filter((f) => f.day! >= ymd(m.from) && f.day! <= ymd(m.to));
      const platformTotals = flowsIn(platformFlows, "MAD");

      const allMembers = await db
        .select({ createdAt: membersTable.createdAt })
        .from(membersTable)
        .where(gte(membersTable.createdAt, months[0].from));

      const revenueChart = months.map((m) => ({ label: m.label, key: m.key, value: flowsIn(inMonth(m), "MAD").income }));

      const membersChart = months.map((m) => {
        const val = allMembers.filter(
          (mem) =>
            mem.createdAt && mem.createdAt >= m.from && mem.createdAt <= m.to,
        ).length;
        return { label: m.label, key: m.key, value: val };
      });

      const expensesChart = months.map((m) => ({ label: m.label, key: m.key, value: flowsIn(inMonth(m), "MAD").expenses }));

      res.json({
        data: {
          totalSyndicates: syndicatesRows.length,
          activeSyndicates: Number(activeSubs[0].value),
          totalMembers: Number(totalMembersRow[0].value),
          activeMembers: Number(activeMembersRow[0].value),
          totalRevenue: platformTotals.income,
          totalExpenses: platformTotals.expenses,
          currency: "MAD",
          definitions: { totalRevenue: METRIC_DEFINITIONS.income, totalExpenses: METRIC_DEFINITIONS.expenses },
          openTickets: Number(openTicketsRow[0].value),
          charts: {
            revenue: revenueChart,
            members: membersChart,
            expenses: expensesChart,
          },
        },
      });
    } catch (err) {
      respondWithStatisticsError(req, res, err);
    }
  },
);

// ─── HR indicators (scoped to syndicate) ─────────────────────────────────────
router.get(
  "/statistics/hr",
  requireAuth,
  requireRole("super_admin", "syndicate_admin"),
  async (req, res) => {
    try {
      const syndicateId = await resolveScopedSyndicateId(req);
      const where = eq(membersTable.syndicateId, syndicateId);
      const cotWhere = eq(cotisationsTable.syndicateId, syndicateId);
      const actionWhere = eq(unionActionsTable.syndicateId, syndicateId);
      const months = lastNMonths(6);

      const [
        totalMembersRow,
        activeMembersRow,
        cotisationsRows,
        actionsRows,
        allMembersRows,
      ] = await Promise.all([
        db.select({ value: count() }).from(membersTable).where(where),
        db
          .select({ value: count() })
          .from(membersTable)
          .where(and(where, eq(membersTable.status, "active"))),
        db
          .select({
            status: cotisationsTable.status,
            amount: cotisationsTable.amount,
            paidDate: cotisationsTable.paidDate,
            createdAt: cotisationsTable.createdAt,
          })
          .from(cotisationsTable)
          .where(cotWhere)
          .orderBy(desc(cotisationsTable.createdAt))
          .limit(2000),
        db
          .select({
            date: unionActionsTable.date,
            createdAt: unionActionsTable.createdAt,
          })
          .from(unionActionsTable)
          .where(
            and(actionWhere, gte(unionActionsTable.createdAt!, months[0].from)),
          )
          .limit(500),
        db
          .select({ createdAt: membersTable.createdAt })
          .from(membersTable)
          .where(and(where, gte(membersTable.createdAt!, months[0].from)))
          .limit(500),
      ]);

      const totalMembers = Number(totalMembersRow[0].value);
      const activeMembers = Number(activeMembersRow[0].value);
      const paidCotisations = cotisationsRows.filter(
        (c) => c.status === "paid",
      ).length;
      const totalCotisations = cotisationsRows.length;
      const cotisationRate =
        totalCotisations > 0
          ? Math.round((paidCotisations / totalCotisations) * 100)
          : 0;
      const overdueMembers = cotisationsRows.filter(
        (c) => c.status === "overdue",
      ).length;

      const adhesionsChart = months.map((m) => ({
        label: m.label,
        valeur: allMembersRows.filter(
          (mem) =>
            mem.createdAt && mem.createdAt >= m.from && mem.createdAt <= m.to,
        ).length,
      }));

      const cotisationsChart = months.map((m) => ({
        label: m.label,
        valeur: Math.round(
          cotisationsRows
            .filter(
              (c) =>
                c.status === "paid" &&
                c.createdAt &&
                c.createdAt >= m.from &&
                c.createdAt <= m.to,
            )
            .reduce((s, c) => s + toCents(c.amount), 0) / 100,
        ),
      }));

      const actionsChart = months.map((m) => ({
        label: m.label,
        valeur: actionsRows.filter(
          (a) => a.createdAt && a.createdAt >= m.from && a.createdAt <= m.to,
        ).length,
      }));

      res.json({
        data: {
          totalMembers,
          activeMembers,
          cotisationRate,
          overdueMembers,
          paidCotisations,
          totalCotisations,
          charts: {
            adhesions: adhesionsChart,
            cotisations: cotisationsChart,
            actions: actionsChart,
          },
        },
      });
    } catch (err) {
      respondWithStatisticsError(req, res, err);
    }
  },
);

// ─── Finance summary for syndicat dashboard ───────────────────────────────────
router.get(
  "/statistics/finance/summary",
  requireAuth,
  requireRole("super_admin", "syndicate_admin"),
  async (req, res) => {
    try {
      const syndicateId = await resolveScopedSyndicateId(req);
      const now = new Date();
      const monthStart = ymd(new Date(now.getFullYear(), now.getMonth(), 1));
      const [currency, month, allTime, balances] = await Promise.all([
        syndicateCurrency(syndicateId),
        ledgerFlows({ syndicateId }, { from: monthStart }),
        ledgerFlows({ syndicateId }),
        cashBalances({ syndicateId }),
      ]);
      const m = flowsIn(month, currency);
      const all = flowsIn(allTime, currency);

      res.json({
        data: {
          currency,
          caisseBalance: Number(fromCents(balances.get(currency) ?? 0)),
          monthlyRevenue: m.income,
          monthlyExpenses: m.expenses,
          totalRevenue: all.income,
          totalExpenses: all.expenses,
          period: { monthFrom: monthStart },
          definitions: {
            caisseBalance: METRIC_DEFINITIONS.cashBalance,
            monthlyRevenue: METRIC_DEFINITIONS.income,
            monthlyExpenses: METRIC_DEFINITIONS.expenses,
            totalRevenue: `${METRIC_DEFINITIONS.income} (depuis l'ouverture)`,
            totalExpenses: `${METRIC_DEFINITIONS.expenses} (depuis l'ouverture)`,
          },
        },
      });
    } catch (err) {
      respondWithStatisticsError(req, res, err);
    }
  },
);

// ─── Finance action items (admin / treasurer dashboard) ─────────────────────
// Payments declared by co-owners and waiting for review, then overdue calls
// for funds. Source of truth: appel_payments / appels_de_fonds (the legacy
// cotisations module is no longer written to).
router.get(
  "/statistics/finance/pending",
  requireAuth,
  requireRole("super_admin", "syndicate_admin", "treasurer"),
  async (req, res) => {
    try {
      const syndicateId = await resolveScopedSyndicateId(req);
      const [pendingPayments, overdueAppels] = await Promise.all([
        db
          .select({
            paymentId: appelPaymentsTable.id,
            appelId: appelPaymentsTable.appelId,
            amount: appelPaymentsTable.amount,
            proofUrl: appelPaymentsTable.proofUrl,
            declaredBy: appelPaymentsTable.declaredBy,
            createdAt: appelPaymentsTable.createdAt,
            period: appelsDeFondsTable.period,
            type: appelsDeFondsTable.type,
            dueDate: appelsDeFondsTable.dueDate,
            ownerId: appelsDeFondsTable.ownerId,
          })
          .from(appelPaymentsTable)
          .innerJoin(appelsDeFondsTable, eq(appelsDeFondsTable.id, appelPaymentsTable.appelId))
          .where(and(eq(appelPaymentsTable.syndicateId, syndicateId), eq(appelPaymentsTable.status, "pending")))
          .orderBy(appelPaymentsTable.createdAt)
          .limit(200),
        db
          .select({
            id: appelsDeFondsTable.id,
            period: appelsDeFondsTable.period,
            type: appelsDeFondsTable.type,
            dueDate: appelsDeFondsTable.dueDate,
            ownerId: appelsDeFondsTable.ownerId,
            outstanding: sql<string>`${appelsDeFondsTable.amount} - ${appelsDeFondsTable.amountPaid}`,
          })
          .from(appelsDeFondsTable)
          .innerJoin(buildingsTable, eq(buildingsTable.id, appelsDeFondsTable.buildingId))
          .where(and(eq(buildingsTable.syndicateId, syndicateId), eq(appelsDeFondsTable.status, "overdue")))
          .orderBy(appelsDeFondsTable.dueDate)
          .limit(200),
      ]);

      const ownerIds = [
        ...new Set([...pendingPayments, ...overdueAppels].map((r) => r.ownerId).filter((v): v is string => !!v)),
      ];
      const owners = ownerIds.length
        ? await db
            .select({ id: membersTable.id, name: membersTable.name })
            .from(membersTable)
            .where(and(inArray(membersTable.id, ownerIds), eq(membersTable.syndicateId, syndicateId)))
        : [];
      const ownerName = new Map(owners.map((o) => [o.id, o.name]));
      const label = (type: string | null, period: string) => `Appel de fonds ${period}${type && type !== "charges_courantes" ? ` (${type})` : ""}`;

      const items = [
        ...pendingPayments.map((p) => ({
          id: p.appelId,
          memberId: p.ownerId ?? "",
          memberName: (p.ownerId && ownerName.get(p.ownerId)) || "—",
          label: label(p.type, p.period),
          // The French label was shown as is in every language: the app composes its own.
          type: p.type ?? null,
          period: p.period,
          amount: Number(p.amount),
          dueDate: p.dueDate,
          status: "pending_validation",
          proof: {
            id: p.paymentId,
            proofUrl: p.proofUrl ?? "",
            uploadedById: p.declaredBy,
            createdAt: (p.createdAt ?? new Date()).toISOString(),
          },
        })),
        ...overdueAppels.map((a) => ({
          id: a.id,
          memberId: a.ownerId ?? "",
          memberName: (a.ownerId && ownerName.get(a.ownerId)) || "—",
          label: label(a.type, a.period),
          type: a.type ?? null,
          period: a.period,
          amount: Number(a.outstanding),
          dueDate: a.dueDate,
          status: "overdue",
          proof: null,
        })),
      ];

      res.json({
        data: {
          overdueCount: overdueAppels.length,
          pendingValidationCount: pendingPayments.length,
          items,
        },
      });
    } catch (err) {
      respondWithStatisticsError(req, res, err);
    }
  },
);

// ─── Enriched syndicates list (super_admin only) ──────────────────────────────
router.get(
  "/statistics/syndicates",
  requireAuth,
  requireRole("super_admin"),
  async (req, res) => {
    try {
      const [
        syndicates,
        allMembers,
        allTickets,
        allCaisse,
        allElections,
        admins,
        collection,
        buildingCounts,
        syndicAccounts,
      ] = await Promise.all([
        db
          .select()
          .from(syndicatesTable)
          .orderBy(desc(syndicatesTable.membersCount)),
        db
          .select({
            syndicateId: membersTable.syndicateId,
            status: membersTable.status,
          })
          .from(membersTable),
        db
          .select({
            syndicateId: supportTicketsTable.syndicateId,
            status: supportTicketsTable.status,
          })
          .from(supportTicketsTable),
        db
          .select({
            syndicateId: ledgerEntriesTable.syndicateId,
            // Treasury balance from the journal (sum of all accounts).
            balance: sql<string>`SUM(CASE WHEN ${ledgerEntriesTable.direction} = 'in' THEN ${ledgerEntriesTable.amount} ELSE -${ledgerEntriesTable.amount} END)`,
            amount: sql<string>`0`,
            createdAt: sql<Date>`MAX(${ledgerEntriesTable.createdAt})`,
          })
          .from(ledgerEntriesTable)
          .groupBy(ledgerEntriesTable.syndicateId),
        db
          .select({
            syndicateId: electionsTable.syndicateId,
            status: electionsTable.status,
          })
          .from(electionsTable),
        db
          .select({ id: usersTable.id, name: usersTable.name })
          .from(usersTable),
        // Collection rate as everywhere else (lib/finance-metrics collectionRate):
        // validated paid ÷ called, calls for funds not cancelled. The legacy
        // `cotisations` table read before held 7 rows for 2 condominiums, so 64 of 66
        // showed 0 % and « Critique ».
        db
          .select({
            syndicateId: buildingsTable.syndicateId,
            called: sql<string>`COALESCE(SUM(${appelsDeFondsTable.amount}), 0)`,
            paid: sql<string>`COALESCE(SUM(${appelsDeFondsTable.amountPaid}), 0)`,
          })
          .from(appelsDeFondsTable)
          .innerJoin(buildingsTable, eq(buildingsTable.id, appelsDeFondsTable.buildingId))
          .where(sql`${appelsDeFondsTable.status} <> 'cancelled'`)
          .groupBy(buildingsTable.syndicateId),
        db
          .select({ syndicateId: buildingsTable.syndicateId, n: sql<number>`count(*)::int` })
          .from(buildingsTable)
          .groupBy(buildingsTable.syndicateId),
        // Most condominiums have no admin_id: name their syndic account instead of « N/A ».
        db
          .select({ syndicateId: usersTable.syndicateId, name: usersTable.name })
          .from(usersTable)
          .where(and(eq(usersTable.role, "syndicate_admin"), eq(usersTable.status, "active")))
          .orderBy(usersTable.createdAt),
      ]);

      const rateBySyndicate = new Map(
        collection.map((c) => {
          const called = toCents(c.called);
          return [c.syndicateId, called > 0 ? Math.round((toCents(c.paid) / called) * 100) : null] as const;
        }),
      );
      const buildingsBySyndicate = new Map(buildingCounts.map((b) => [b.syndicateId, Number(b.n)]));
      const syndicBySyndicate = new Map<string, string>();
      for (const a of syndicAccounts) if (a.syndicateId && !syndicBySyndicate.has(a.syndicateId)) syndicBySyndicate.set(a.syndicateId, a.name);

      const enriched = syndicates.map((sy) => {
        const syMembers = allMembers.filter((m) => m.syndicateId === sy.id);
        const activeMembers = syMembers.filter(
          (m) => m.status === "active",
        ).length;

        // null when nothing was ever called: no rate rather than a false 0 %.
        const cotisationRate = rateBySyndicate.get(sy.id) ?? null;

        const openTickets = allTickets.filter(
          (t) => t.syndicateId === sy.id && t.status === "open",
        ).length;

        // Latest caisse balance for this syndicate
        const syCaisse = allCaisse.filter((c) => c.syndicateId === sy.id);
        let balance = 0;
        if (syCaisse.length > 0 && syCaisse[0].balance != null) {
          balance = Number(syCaisse[0].balance ?? 0);
        }

        const pendingElections = allElections.filter(
          (e) => e.syndicateId === sy.id && e.status === "upcoming",
        ).length;

        const adminUser = sy.adminId
          ? admins.find((a) => a.id === sy.adminId)
          : null;

        let status: "healthy" | "warning" | "critical" = "healthy";
        const rate = cotisationRate ?? 100; // no call for funds: judged on tickets only
        if (rate < 70 || openTickets > 15) status = "critical";
        else if (rate < 80 || openTickets > 7) status = "warning";

        return {
          id: sy.id,
          name: sy.name,
          region: sy.region ?? "National",
          sector: sy.sector ?? "",
          members: syMembers.length,
          activeMembers,
          cotisationRate,
          balance,
          pendingElections,
          openTickets,
          status,
          adminName: adminUser?.name ?? syndicBySyndicate.get(sy.id) ?? null,
          adminId: sy.adminId ?? null,
          syStatus: sy.status,
          city: sy.city ?? null,
          registrationNumber: sy.registrationNumber ?? null,
          buildingsCount: buildingsBySyndicate.get(sy.id) ?? 0,
        };
      });

      res.json({ data: [...enriched].sort((a, b) => b.members - a.members) });
    } catch (err) {
      respondWithStatisticsError(req, res, err);
    }
  },
);

// ─── Per-syndicate building stats (super_admin only) ──────────────────────────
// GET /statistics/buildings
// Returns aggregated stats for each syndicate: buildings, lots, occupancy,
// owners, tenants, employees, incidents, documents, meetings, charges, finance.
router.get(
  "/statistics/buildings",
  requireAuth,
  requireRole("super_admin"),
  async (req, res) => {
    try {
      // Fetch all syndicates
      const syndicates = await db
        .select({ id: syndicatesTable.id, name: syndicatesTable.name })
        .from(syndicatesTable)
        .orderBy(syndicatesTable.name);

      if (syndicates.length === 0) {
        res.json({ data: [] });
        return;
      }

      // --- Bulk aggregation queries (no N+1) ---

      // Buildings per syndicate
      const buildingCounts = await db
        .select({
          syndicateId: buildingsTable.syndicateId,
          total: count(),
        })
        .from(buildingsTable)
        .groupBy(buildingsTable.syndicateId);

      // Lot stats per syndicate (total, occupied, vacant)
      const lotStats = await db
        .select({
          syndicateId: buildingsTable.syndicateId,
          totalLots: count(),
          occupiedLots: sql<number>`COUNT(*) FILTER (WHERE ${lotsTable.status} = 'occupied')`,
          vacantLots: sql<number>`COUNT(*) FILTER (WHERE ${lotsTable.status} != 'occupied')`,
        })
        .from(lotsTable)
        .innerJoin(buildingsTable, eq(lotsTable.buildingId, buildingsTable.id))
        .groupBy(buildingsTable.syndicateId);

      // Owners (members) per syndicate
      const ownerCounts = await db
        .select({
          syndicateId: membersTable.syndicateId,
          total: count(),
        })
        .from(membersTable)
        .groupBy(membersTable.syndicateId);

      // Tenants per syndicate
      const tenantCounts = await db
        .select({
          syndicateId: tenantsTable.syndicateId,
          total: count(),
        })
        .from(tenantsTable)
        .where(eq(tenantsTable.status, "active"))
        .groupBy(tenantsTable.syndicateId);

      // Employees (users with role employee/staff scoped to syndicate)
      const employeeCounts = await db
        .select({
          syndicateId: usersTable.syndicateId,
          total: count(),
        })
        .from(usersTable)
        .where(
          sql`${usersTable.role} IN ('employee','staff','gardien','gestionnaire')`,
        )
        .groupBy(usersTable.syndicateId);

      // Sinistres (incidents) per syndicate via building join
      const sinistreStats = await db
        .select({
          syndicateId: buildingsTable.syndicateId,
          total: count(),
        })
        .from(sinistresTable)
        .innerJoin(
          buildingsTable,
          eq(sinistresTable.buildingId, buildingsTable.id),
        )
        .groupBy(buildingsTable.syndicateId);

      // Documents per syndicate
      const documentCounts = await db
        .select({
          syndicateId: documentsTable.syndicateId,
          total: count(),
        })
        .from(documentsTable)
        .groupBy(documentsTable.syndicateId);

      // Meetings (AG) per syndicate
      const meetingCounts = await db
        .select({
          syndicateId: meetingsTable.syndicateId,
          total: count(),
        })
        .from(meetingsTable)
        .groupBy(meetingsTable.syndicateId);

      // Appels de fonds (charges) stats per syndicate via building join
      // unpaid = pending + overdue; paid count; collection rate
      const chargeStats = await db
        .select({
          syndicateId: buildingsTable.syndicateId,
          totalCharges: count(),
          unpaidCharges: sql<number>`COUNT(*) FILTER (WHERE ${appelsDeFondsTable.status} IN ('pending','overdue','partially_paid','pending_validation','rejected'))`,
          paidCharges: sql<number>`COUNT(*) FILTER (WHERE ${appelsDeFondsTable.status} = 'paid')`,
          totalAmount: sql<number>`COALESCE(SUM(CAST(${appelsDeFondsTable.amount} AS numeric)) FILTER (WHERE ${appelsDeFondsTable.status} <> 'cancelled'), 0)`,
          paidAmount: sql<number>`COALESCE(SUM(${appelsDeFondsTable.amountPaid}), 0)`,
        })
        .from(appelsDeFondsTable)
        .innerJoin(
          buildingsTable,
          eq(appelsDeFondsTable.buildingId, buildingsTable.id),
        )
        .groupBy(buildingsTable.syndicateId);

      // Financial balance from the journal (per syndicate)
      const latestCaisse = await db
        .select({
          syndicateId: ledgerEntriesTable.syndicateId,
          // Treasury balance from the journal (sum of all accounts).
          balance: sql<string>`SUM(CASE WHEN ${ledgerEntriesTable.direction} = 'in' THEN ${ledgerEntriesTable.amount} ELSE -${ledgerEntriesTable.amount} END)`,
          amount: sql<string>`0`,
          createdAt: sql<Date>`MAX(${ledgerEntriesTable.createdAt})`,
        })
        .from(ledgerEntriesTable)
        .groupBy(ledgerEntriesTable.syndicateId);

      // Build lookup maps
      const byCounts = (
        rows: { syndicateId: string | null; total: number }[],
      ) => {
        const m = new Map<string, number>();
        for (const r of rows) {
          if (r.syndicateId) m.set(r.syndicateId, Number(r.total));
        }
        return m;
      };

      const buildingMap = byCounts(buildingCounts);
      const ownerMap = byCounts(ownerCounts);
      const tenantMap = byCounts(tenantCounts);
      const employeeMap = byCounts(employeeCounts);
      const sinistreMap = byCounts(sinistreStats);
      const documentMap = byCounts(documentCounts);
      const meetingMap = byCounts(meetingCounts);

      const lotMap = new Map<
        string,
        { totalLots: number; occupiedLots: number; vacantLots: number }
      >();
      for (const r of lotStats) {
        if (r.syndicateId) {
          lotMap.set(r.syndicateId, {
            totalLots: Number(r.totalLots),
            occupiedLots: Number(r.occupiedLots),
            vacantLots: Number(r.vacantLots),
          });
        }
      }

      const chargeMap = new Map<
        string,
        {
          unpaidCharges: number;
          paidCharges: number;
          totalCharges: number;
          collectionRate: number;
          financialBalance: number;
        }
      >();
      for (const r of chargeStats) {
        if (r.syndicateId) {
          const total = Number(r.totalCharges);
          const paid = Number(r.paidCharges);
          const unpaid = Number(r.unpaidCharges);
          const totalAmt = Number(r.totalAmount);
          const paidAmt = Number(r.paidAmount);
          const collectionRate =
            total > 0 ? Math.round((paid / total) * 100) : 0;
          chargeMap.set(r.syndicateId, {
            unpaidCharges: unpaid,
            paidCharges: paid,
            totalCharges: total,
            collectionRate,
            financialBalance: Math.round(paidAmt - totalAmt + paidAmt), // paidAmt - unpaidAmt
          });
        }
      }

      // Treasury balance per syndicate (journal)
      const caisseBalanceMap = new Map<string, number>();
      for (const entry of latestCaisse) {
        if (entry.syndicateId && !caisseBalanceMap.has(entry.syndicateId)) {
          const bal =
            entry.balance != null
              ? Number(entry.balance)
              : Number(entry.amount ?? 0);
          caisseBalanceMap.set(entry.syndicateId, bal);
        }
      }

      const result = syndicates.map((sy) => {
        const lots = lotMap.get(sy.id) ?? {
          totalLots: 0,
          occupiedLots: 0,
          vacantLots: 0,
        };
        const charges = chargeMap.get(sy.id) ?? {
          unpaidCharges: 0,
          paidCharges: 0,
          totalCharges: 0,
          collectionRate: 0,
          financialBalance: 0,
        };
        return {
          syndicateId: sy.id,
          syndicateName: sy.name,
          // Real estate
          buildings: buildingMap.get(sy.id) ?? 0,
          totalLots: lots.totalLots,
          occupiedLots: lots.occupiedLots,
          vacantLots: lots.vacantLots,
          // People
          owners: ownerMap.get(sy.id) ?? 0,
          tenants: tenantMap.get(sy.id) ?? 0,
          employees: employeeMap.get(sy.id) ?? 0,
          // Operations
          incidents: sinistreMap.get(sy.id) ?? 0,
          documents: documentMap.get(sy.id) ?? 0,
          meetings: meetingMap.get(sy.id) ?? 0,
          // Finance
          unpaidCharges: charges.unpaidCharges,
          paidCharges: charges.paidCharges,
          totalCharges: charges.totalCharges,
          collectionRate: charges.collectionRate,
          financialBalance: caisseBalanceMap.get(sy.id) ?? 0,
        };
      });

      res.json({ data: result });
    } catch (err) {
      respondWithStatisticsError(req, res, err);
    }
  },
);

// ─── Reports analytics (platform + syndicate + treasurer, period-scoped) ────
// GET /statistics/reports?period=month|quarter|year
router.get(
  "/statistics/reports",
  requireAuth,
  requireRole("super_admin", "syndicate_admin", "treasurer"),
  async (req, res) => {
    const period = (req.query.period as string) || "month";
    const memWhere = syndicateWhere(req, membersTable.syndicateId);

    try {
      const scopeId = statisticsScope(req);
      const currency = await syndicateCurrency(scopeId);
      const now = new Date();

      // ── Period window ──────────────────────────────────────────────────────
      let windowStart: Date;
      let buckets: { label: string; from: Date; to: Date }[];

      if (period === "year") {
        windowStart = new Date(now.getFullYear(), now.getMonth() - 11, 1);
        buckets = lastNMonths(12).map((m) => ({
          label: m.label,
          from: m.from,
          to: m.to,
        }));
      } else if (period === "quarter") {
        windowStart = new Date(now.getFullYear(), now.getMonth() - 2, 1);
        buckets = lastNMonths(3).map((m) => ({
          label: m.label,
          from: m.from,
          to: m.to,
        }));
      } else {
        // month → 4 weekly buckets within the current month
        const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
        windowStart = monthStart;
        const FR_WEEK = ["S1", "S2", "S3", "S4"];
        buckets = [0, 1, 2, 3].map((w) => {
          const from = new Date(now.getFullYear(), now.getMonth(), w * 7 + 1);
          const rawTo = new Date(
            now.getFullYear(),
            now.getMonth(),
            w * 7 + 7,
            23,
            59,
            59,
          );
          const monthEnd = new Date(
            now.getFullYear(),
            now.getMonth() + 1,
            0,
            23,
            59,
            59,
          );
          return {
            label: FR_WEEK[w],
            from,
            to: rawTo < monthEnd ? rawTo : monthEnd,
          };
        });
      }

      // ── Journal flows for the window (by entry date) ──────────────────────
      const daily = (await ledgerFlows({ syndicateId: scopeId }, { from: ymd(windowStart), byDay: true })).filter((f) => f.currency === currency);
      const inBucket = (b: { from: Date; to: Date }) => daily.filter((f) => f.day! >= ymd(b.from) && f.day! <= ymd(b.to));

      // ── New members for window ─────────────────────────────────────────────
      const allNewMembers = await db
        .select({ createdAt: membersTable.createdAt })
        .from(membersTable)
        .where(
          memWhere
            ? and(memWhere, gte(membersTable.createdAt, windowStart))
            : gte(membersTable.createdAt, windowStart),
        );

      // ── Collection rate of the calls due in the window ─────────────────────
      const rate = await collectionRate({ syndicateId: scopeId }, ymd(windowStart), ymd(now));
      // null: no call for funds falls due in the window (not "0 %").
      const cotisationRate = rate === null ? null : Math.round(rate);

      // ── Chart buckets ──────────────────────────────────────────────────────
      const revenueChart = buckets.map((b) => ({ label: b.label, value: flowsIn(inBucket(b), currency).income }));

      const membersChart = buckets.map((b) => ({
        label: b.label,
        value: allNewMembers.filter(
          (m) => m.createdAt && m.createdAt >= b.from && m.createdAt <= b.to,
        ).length,
      }));

      // ── Period KPIs ────────────────────────────────────────────────────────
      const { income: revenues, expenses } = flowsIn(daily, currency);
      const memberGrowth = allNewMembers.length;

      res.json({
        data: {
          revenueChart,
          membersChart,
          kpi: {
            revenues,
            expenses,
            memberGrowth,
            cotisationRate,
          },
          currency,
          window: { from: ymd(windowStart), to: ymd(now) },
          definitions: {
            revenues: METRIC_DEFINITIONS.income,
            expenses: METRIC_DEFINITIONS.expenses,
            cotisationRate: METRIC_DEFINITIONS.collectionRate,
          },
        },
      });
    } catch (err) {
      respondWithStatisticsError(req, res, err);
    }
  },
);

export default router;
