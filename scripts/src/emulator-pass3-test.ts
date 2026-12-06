/**
 * Defects found on the Android emulator on 2026-11-14 — isolated test base only:
 *   pnpm --filter @workspace/scripts run emulator-pass3:test
 *
 * API
 * - Creating or editing a building is the syndic's job: the treasurer, the
 *   president, the secretary and council members were let through.
 * - A new building's figures are validated (floors, units, year).
 * Screens (source checks)
 * - « Union actions » survived neither the demo types (campagne, reunion,
 *   evenement) nor the status in_progress; its dates were raw.
 * - The transparency error state crashed (missing « retry » label) and blamed
 *   the connection when a super admin is simply outside supervision mode.
 * - Agenda: « ago 515 days »; elections: « 1 Scrutins ouverts »,
 *   « 3 Liste des candidats »; org chart alerts in French in every language.
 * - The buildings screen had no way to add a building (its « Add » opened the
 *   new-condominium wizard, whose « Add a building » led back to it).
 * - Six unit types were shown as raw codes; « Mon lot » called a duplex « Logement ».
 * - Adding a member without a profession stored the French text « Non spécifié ».
 * The building created here is removed at the end.
 */
import fs, { readFileSync } from "node:fs";
import path from "node:path";
import { pool } from "@workspace/db";
import { writableSubscriptionSql } from "./test-domain.js";

const BASE = (process.env.API_BASE_URL ?? "http://localhost:5056/api").replace(/\/$/, "");
if (!/syndycat_test/.test(process.env.DATABASE_URL ?? "")) throw new Error("emulator-pass3: run it against the isolated test base.");
const ROOT = path.resolve("..");
const read = (p: string) => readFileSync(path.join(ROOT, p), "utf8");
const checks: boolean[] = [];
const check = (name: string, ok: boolean, detail?: string) => {
  checks.push(ok);
  console.log(`${ok ? "PASS" : "FAIL"} ${name}${detail ? ` — ${detail}` : ""}`);
};
async function call(token: string | null, method: string, p: string, body?: unknown) {
  const r = await fetch(`${BASE}${p}`, {
    method,
    headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(body !== undefined ? { "Content-Type": "application/json" } : {}) },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  return { status: r.status, body: (await r.json().catch(() => null)) as any };
}
async function tokenOf(email: string) {
  const r = await call(null, "POST", "/auth/login", { email, password: "MizanTest#2026" });
  const t = r.body?.data?.token as string | undefined;
  if (!t) throw new Error(`login ${r.status}`);
  return t;
}

async function main() {
  const [admin] = await pool.unsafe(`
    SELECT u.email, u.syndicate_id FROM users u JOIN syndicates s ON s.id = u.syndicate_id AND s.status = 'active'
     WHERE u.role = 'syndicate_admin' AND u.status = 'active' AND u.email LIKE '%.seedgen.mizan.test'
       AND ${writableSubscriptionSql("s")}
       AND NOT EXISTS (SELECT 1 FROM organizations o WHERE o.id = s.organization_id AND o.status = 'suspended')
     ORDER BY u.email LIMIT 1`);
  const [treasurer] = await pool.unsafe(
    `SELECT email FROM users WHERE role = 'treasurer' AND status = 'active' AND syndicate_id = $1 LIMIT 1`, [admin.syndicate_id]);
  const syndic = await tokenOf(admin.email);
  const created: string[] = [];
  const valid = { name: "EP3 immeuble de test", address: "1 Rue du Test", totalFloors: 4, totalLots: 12, constructionYear: 2015 };

  try {
    if (treasurer) {
      const tres = await tokenOf(treasurer.email);
      const r = await call(tres, "POST", "/buildings", valid);
      check("a treasurer cannot create a building", r.status === 403 && r.body?.code === "BUILDING_MANAGER_ONLY", `${r.status} ${r.body?.code}`);
      const [anyBuilding] = await pool`SELECT id FROM buildings WHERE syndicate_id = ${admin.syndicate_id} LIMIT 1`;
      const u = await call(tres, "PUT", `/buildings/${anyBuilding.id}`, { name: "x" });
      check("a treasurer cannot edit a building", u.status === 403 && u.body?.code === "BUILDING_MANAGER_ONLY", `${u.status} ${u.body?.code}`);
    } else check("a treasurer exists in the syndic's condominium", false);

    for (const [label, body] of [
      ["negative floors", { ...valid, totalFloors: -1 }],
      ["300 floors", { ...valid, totalFloors: 300 }],
      ["year 1700", { ...valid, constructionYear: 1700 }],
      ["floors as text", { ...valid, totalFloors: "beaucoup" }],
    ] as const) {
      const r = await call(syndic, "POST", "/buildings", body);
      check(`a building with ${label} is refused`, r.status === 400 && r.body?.code === "INVALID_BUILDING", `${r.status} ${r.body?.code}`);
    }
    const ok = await call(syndic, "POST", "/buildings", valid);
    if (ok.body?.id) created.push(ok.body.id);
    check("the syndic adds a valid building", ok.status === 201 && ok.body?.totalFloors === 4 && ok.body?.constructionYear === 2015, String(ok.status));
    check("it belongs to the syndic's condominium", ok.body?.syndicateId === admin.syndicate_id);
  } finally {
    if (created.length) await pool`DELETE FROM buildings WHERE id IN ${pool(created)} AND name = ${valid.name}`;
  }

  // Administrative acts: a reference number names one act; values are checked.
  const [secretary] = await pool.unsafe(
    `SELECT email FROM users WHERE role = 'secretary' AND status = 'active' AND syndicate_id = $1 LIMIT 1`, [admin.syndicate_id]);
  const acte = { type: "decision", numero: `EP3-${Date.now()}`, titre: "EP3 acte de test", objet: "Test", date: "2026-11-15", auteur: "EP3" };
  const acteIds: string[] = [];
  try {
    if (secretary) {
      const sec = await tokenOf(secretary.email);
      const first = await call(sec, "POST", "/actes", acte);
      if (first.body?.id) acteIds.push(first.body.id);
      check("the secretary creates an administrative act", first.status === 201, String(first.status));
      const dup = await call(sec, "POST", "/actes", { ...acte, numero: ` ${acte.numero.toLowerCase()} ` });
      if (dup.body?.id) acteIds.push(dup.body.id);
      check("an act reusing a reference number is refused", dup.status === 409 && dup.body?.code === "ACTE_NUMBER_TAKEN", `${dup.status} ${dup.body?.code}`);
      for (const [label, body] of [
        ["a date that does not exist", { ...acte, numero: `${acte.numero}-b`, date: "2026-02-30" }],
        ["an unknown type", { ...acte, numero: `${acte.numero}-c`, type: "lettre" }],
        ["an unknown status", { ...acte, numero: `${acte.numero}-d`, statut: "signe" }],
      ] as const) {
        const r = await call(sec, "POST", "/actes", body);
        if (r.body?.id) acteIds.push(r.body.id);
        check(`an act with ${label} is refused`, r.status === 400 && r.body?.code === "INVALID_ACTE", `${r.status} ${r.body?.code}`);
      }
    } else check("a secretary exists in the syndic's condominium", false);
  } finally {
    if (acteIds.length) await pool`DELETE FROM actes_administratifs WHERE id IN ${pool(acteIds)} AND titre = ${acte.titre}`;
  }

  const actions = read("artifacts/mobile/app/actions.tsx");
  check("actions: unknown types and statuses fall back", actions.includes("const typeOf =") && actions.includes("const statusOf =") && !/TYPE_CONFIG\[a\.type\]/.test(actions));
  check("actions: dates are localized", actions.includes("formatDay(lang, a.date)"));
  const transp = read("artifacts/mobile/app/transparency.tsx");
  check("transparency: the error state has its retry label", /^\s*retry: \{/m.test(transp));
  check("transparency: supervision mode is named", transp.includes("SUPERVISION_REQUIRED"));
  const agenda = read("artifacts/mobile/app/agenda.tsx");
  check("agenda: relative days are whole sentences", agenda.includes('t("agendaDaysAgoN")') && !agenda.includes('t("agendaDaysAgo")}'));
  const elections = read("artifacts/mobile/app/elections.tsx");
  check("elections: singular and plural counts", elections.includes('"openElectionOne"') && elections.includes('"candidateOne"'));
  const org = read("artifacts/mobile/app/organigramme.tsx");
  check("org chart: alerts built in the reader's language", org.includes("function governanceAlerts") && !org.includes("stats.alerts.map"));
  const buildings = read("artifacts/mobile/app/buildings.tsx");
  check("buildings: the syndic can add a building", buildings.includes('apiRequest("/buildings", "POST"'));
  const lotType = read("artifacts/mobile/lib/lotType.ts");
  check("unit types: every API type has a label", ["duplex", "studio", "villa", "box", "terrain", "autre", "cave", "local"].every((k) => new RegExp(`\\b${k}:`).test(lotType)));
  check("Mon lot no longer calls every unknown type « Logement »", !read("artifacts/mobile/app/mon-lot.tsx").includes('?? "lotTypeHousing"'));
  const tr = read("artifacts/mobile/i18n/translations.ts");
  for (const k of ["actTypeCampaign", "agendaDaysAgoN", "openElectionOne", "orgAlertExpiring", "bldAddTitle", "lotTypeDuplex"]) {
    check(`translation key ${k} exists in 4 languages`, new RegExp(`\\n  ${k}: \\{ fr: "[^"]+", en: "[^"]+", ar: "[^"]+", es: "[^"]+" \\}`).test(tr));
  }
  const lotDetail = read("artifacts/mobile/app/lot-detail.tsx");
  check("lot detail: the owner change names the missing reason", lotDetail.includes('tr("ownersReasonRequired")'));
  check("lot detail: tenant move-in names the wrong field", lotDetail.includes('tr("tenantRentInvalid")') && lotDetail.includes('tr("tenantDateInvalid")'));
  check("lot detail: ownership and lease dates are localized", lotDetail.includes("formatDay(lang, o.startDate)") && lotDetail.includes("formatDay(lang, data.tenant.leaseStart)"));
  const charges = read("artifacts/mobile/app/charges.tsx");
  check("charges: the fund-call list is virtualized", charges.includes("<FlatList") && !charges.includes("filtered.map((appel)"));
  const treasury = read("artifacts/mobile/app/tresorerie.tsx");
  check("treasury: payment methods are translated", treasury.includes('tr("methodTransfer")') && !treasury.includes('label: "Virement"'));
  check("treasury: rejecting an expense asks for a rejection reason", treasury.includes('placeholder={tr("rejectReason")}') && treasury.includes('tr("rejectReasonRequired")'));
  check("treasury: journal and statement dates are localized", treasury.includes("formatDay(lang, l.valueDate)") && treasury.includes("formatDay(lang, c.entry_date)"));
  const financeHub = read("artifacts/mobile/app/(tabs)/finance.tsx");
  check("finance: task shortcuts open the right treasury tab", financeHub.includes('"/tresorerie?tab=expenses"') && financeHub.includes('"/tresorerie?tab=reconciliation"'));
  const mail = read("artifacts/api-server/src/lib/email/templates.ts");
  check("meeting and AG e-mails write the date in words", (mail.match(/escapeHtml\(frenchDay\(date\)\)/g) ?? []).length === 2);
  check("no es-MA locale left (unknown to the phone's JavaScript engine)", !["bon-livraison", "fiches-paie", "my-shop", "orders", "prestataire-detail", "template-editor", "travaux-privatifs"].some((f) => read(`artifacts/mobile/app/${f}.tsx`).includes('"es-MA"')));
  check("members: no French placeholder is stored as profession", !read("artifacts/mobile/app/(tabs)/members.tsx").includes("Non spécifié"));

  // 2026-11-15, secretary pass.
  const meetings = read("artifacts/mobile/app/meetings.tsx");
  check("meetings: the next meeting is the soonest one", /const upcoming = meetings\s*\.filter\(\(m\) => m\.status === "scheduled"[^\n]*\)\s*\.sort\(/.test(meetings));
  const pv = read("artifacts/mobile/app/pv.tsx");
  check("minutes: written through /meetings, which takes board and committee meetings", /apiRequest\("\/meetings", "POST"/.test(pv) && !/apiRequest\("\/ag-meetings", "POST"/.test(pv));
  check("minutes: typed resolutions are shown, not called « adopted »", pv.includes("resolutionsVoted") && pv.includes('t("pvResolutionsFieldLabel").toUpperCase()'));
  check("minutes: only the syndic generates the PDF (the API refuses the others)", pv.includes('if (!id && user?.role === "syndicate_admin")'));
  check("minutes: « 1 présence » in the singular", pv.includes('t("pvPresenceOne")'));
  const actes = read("artifacts/mobile/app/actes-administratifs.tsx");
  check("acts: status change and delete offered to the syndic only", (actes.match(/\{canManage && \(/g) ?? []).length === 2);
  check("acts: filter rows no longer stretch down the screen", (actes.match(/style=\{\{ flexGrow: 0, flexShrink: 0 \}\}/g) ?? []).length === 2);
  check("acts: the error toast gives the server's reason", actes.includes('message: e?.message || t("actsCreateError")'));
  check(`translation key pvPresenceOne exists in 4 languages`, /\n  pvPresenceOne: \{ fr: "[^"]+", en: "[^"]+", ar: "[^"]+", es: "[^"]+" \}/.test(tr));

  // 2026-11-15, super admin pass: with Android "remove animations" on, delayed entering
  // animations left the login form and the home screen blank.
  for (const f of ["app/(tabs)/index.tsx", "app/login.tsx", "app/welcome.tsx", "app/intro.tsx", "app/get-started.tsx"]) {
    const src = read(`artifacts/mobile/${f}`);
    const all = src.match(/entering=\{[^}]*\}/g) ?? [];
    check(`${f}: entering animations are skipped when motion is reduced`, all.length > 0 && all.every((e) => e.startsWith("entering={reduced ? undefined :")) && src.includes("const reduced = useReducedMotion();"));
  }
  const usersScreen = read("artifacts/mobile/app/utilisateurs.tsx");
  check("users: list, search and counters come from the server (1 000+ accounts, 50 per page)", usersScreen.includes("onEndReached={fetchMore}") && usersScreen.includes("search=${encodeURIComponent(debouncedSearch)}") && usersScreen.includes('total("&status=suspended")'));
  check("users: super admin changes are sent in supervision of the account's condominium", usersScreen.includes("?supervision=true&syndicateId=${encodeURIComponent(sid)}") && usersScreen.includes("`/users/${uid}/status${scopeOf(sid)}`") && usersScreen.includes("`/users/${u.id}/role${scopeOf(u.syndicateId)}`") && usersScreen.includes("`/users/${uid}${scopeOf(sid)}`"));
  check("users: role change and suspension are confirmed first", usersScreen.includes("STRINGS.roleChangeConfirm[lang]") && usersScreen.includes("STRINGS.suspendConfirm[lang]"));
  check("users: no invented « Jamais » last login, no false « e-mail envoyé »", !usersScreen.includes("STRINGS.never[lang]") && !usersScreen.includes("} catch {} showToast"));
  check("users: a super admin picks the condominium of a new account", usersScreen.includes("STRINGS.residenceRequired[lang]") && usersScreen.includes("...(needsResidence ? { syndicateId: newSyndicateId } : {})"));
  {
    // Android's back button does nothing on a Modal without onRequestClose.
    const missing: string[] = [];
    const walk = (dir: string) => {
      for (const f of fs.readdirSync(path.join(ROOT, dir))) {
        const rel = `${dir}/${f}`;
        if (fs.statSync(path.join(ROOT, rel)).isDirectory()) walk(rel);
        else if (f.endsWith(".tsx")) for (const m of read(rel).matchAll(/<(Modal|AppModal)\b([\s\S]*?)>/g)) if (!/onRequestClose/.test(m[2]) && !rel.endsWith("AppModal.tsx")) missing.push(rel);
      }
    };
    walk("artifacts/mobile/app");
    check("every modal closes with Android's back button", missing.length === 0, missing.join(", "));
  }
  const auditScreen = read("artifacts/mobile/app/journal-audit.tsx");
  check("audit: filters ask the server, list grows on scroll, header gives the real total", auditScreen.includes("&entity=${encodeURIComponent(f.entities.join(\",\"))}") && auditScreen.includes("onEndReached={fetchMore}") && auditScreen.includes("AUDIT_TEXT.entryMany[lang]"));
  check("audit: actions, entities and condominium names are labelled", auditScreen.includes('update_role: { fr: "Rôle modifié"') && auditScreen.includes("entityLabel(log.entity, lang)") && auditScreen.includes("syndicateName.get(log.syndicateId)"));
  const auditApi = read("artifacts/api-server/src/modules/audit/audit.routes.ts");
  check("audit API: entity filter", auditApi.includes("inArray(auditLogsTable.entity, entities)"));
  {
    const [sa] = await pool.unsafe(`SELECT email FROM users WHERE role = 'super_admin' AND status = 'active' AND email LIKE '%.seedgen.mizan.test' ORDER BY email LIMIT 1`);
    const tok = await tokenOf(sa.email);
    const all = await call(tok, "GET", "/audit?limit=1");
    const meet = await call(tok, "GET", "/audit?limit=5&entity=meeting");
    check("audit API: ?entity=meeting returns only meetings, fewer than the whole log", meet.status === 200 && meet.body.total < all.body.total && (meet.body.data ?? []).every((l: any) => l.entity === "meeting"), `${meet.body.total}/${all.body.total}`);
  }
  check("users API: role and status changes name the account in the log", (read("artifacts/api-server/src/modules/users/users.routes.ts").match(/details: `\$\{(updated|target)\.email\} \(\$\{result\.data\.(status|role)\}\)`/g) ?? []).length === 2);
  const usersApi = read("artifacts/api-server/src/modules/users/users.routes.ts");
  check("users API: search also matches the condominium name", usersApi.includes("ilike(syndicatesTable.name, `%${search}%`)"));
  {
    const [sa] = await pool.unsafe(`SELECT email FROM users WHERE role = 'super_admin' AND status = 'active' AND email LIKE '%.seedgen.mizan.test' ORDER BY email LIMIT 1`);
    const saTok = await tokenOf(sa.email);
    const r = await call(saTok, "GET", "/users?limit=1&search=Riad");
    check("users API: search « Riad » finds accounts by condominium", r.status === 200 && r.body.total > 0 && /Riad/.test(r.body.data?.[0]?.syndicate ?? ""), `${r.status} ${r.body.total}`);
  }

  // 2026-11-15, super admin pass (2): subscriptions, national dashboard, moderation, templates.
  const subs = read("artifacts/mobile/app/abonnements.tsx");
  check("subscriptions: tiles split the total (active + trial + inactive)", subs.includes('allSubs.filter((s) => s.effectiveStatus === "active").length') && subs.includes("allSubs.length - activeCount - trialCount"));
  check("subscriptions: the super admin changes a plan in place (PUT planId), not through a payment", subs.includes("handleUpdateSub(manageModal.id, { planId: selectedPlanId })") && !subs.includes("handleSubscribe("));
  check("subscriptions: a syndic chooses a plan through the payment screen", subs.includes('router.push("/payment" as any)') && subs.includes('"@mizan_pending_plan"'));
  check("subscriptions: no yearly switch nor « −15% » without a yearly price", subs.includes("plans.some((p) => Number(p.yearlyPrice ?? 0) > 0)") && !tr.includes('"Annuel (−15%)"') && !read("artifacts/mobile/app/plans.tsx").includes("-20%"));
  check("subscriptions: invoice confirmation asks first and is sent in supervision", subs.includes('t("subscriptionMarkPaidConfirm")') && subs.includes("/subscriptions/invoices/${invoiceId}/pay${scope}"));
  const subsApi = read("artifacts/api-server/src/modules/subscriptions/subscriptions.routes.ts");
  check("subscriptions API: status/plan changes are logged", subsApi.includes('entity: "subscription",') && subsApi.includes('action: status !== undefined ? "UPDATE_STATUS" : "UPDATE"'));
  const statsApi = read("artifacts/api-server/src/modules/statistics/statistics.routes.ts");
  check("national dashboard API: collection rate from the calls for funds, buildings and registration number", statsApi.includes("rateBySyndicate.get(sy.id) ?? null") && statsApi.includes("buildingsCount: buildingsBySyndicate.get(sy.id) ?? 0") && statsApi.includes("registrationNumber: sy.registrationNumber ?? null"));
  check("resignation alert names the council role in the reader's language", read("artifacts/api-server/src/lib/notification-texts.ts").includes('"mandate.resigned:role"'));
  {
    const pay = read("artifacts/mobile/app/payment.tsx");
    check("payment: no « active today » claim, yearly only with a yearly price, a plan change goes back", !tr.includes("Abonnement actif dès aujourd'hui") && pay.includes("{yearlyPrice !== null && (") && pay.includes('plan.source === "change" ? router.back()') && subs.includes('source: "change"'));
  }
  // 2026-11-21, simple owner and first sign-in.
  check("owner home: a call still due after its due date is late, whatever its status", read("artifacts/mobile/hooks/useMyCharges.ts").includes('a.dueDate.slice(0, 10) < today'));
  {
    const chargesScreen = read("artifacts/mobile/app/charges.tsx");
    check("charges: an owner reads « Réglé », not the syndic's collection rate", chargesScreen.includes('subtitle={isAdmin ? `${t("chargesCollectionRate")}: ${rate}%` : undefined}') && (chargesScreen.match(/paidLabel=\{isAdmin \? t\("recovered"\) : t\("uiSettled"\)\}/g) ?? []).length === 2);
    check("charges: an invalid amount is said as soon as it is typed", chargesScreen.includes('{bad ? t("invalidPaymentAmount") : t("declaredAmountHint")}'));
    const pw = read("artifacts/mobile/app/change-password.tsx");
    check("first sign-in: password rules said under the fields, server reason shown", pw.includes('t("passwordMustDiffer")') && pw.includes('newPwd !== oldPwd') && pw.includes('message: e?.message || t("profilePasswordChangeError")'));
    const [jamal] = await pool.unsafe(`SELECT u.email FROM users u JOIN members m ON lower(m.email) = lower(u.email) AND m.syndicate_id = u.syndicate_id JOIN appels_de_fonds a ON a.owner_id = m.id WHERE u.role = 'member' AND u.status = 'active' AND u.email LIKE '%.seedgen.mizan.test' AND a.status IN ('partially_paid', 'pending_validation') AND a.due_date < to_char(current_date, 'YYYY-MM-DD') ORDER BY u.email LIMIT 1`);
    if (jamal) {
      const r = await call(await tokenOf(jamal.email), "GET", "/appels-de-fonds");
      const today = new Date().toISOString().slice(0, 10);
      const late = (r.body.data ?? []).filter((a: any) => !["paid", "cancelled"].includes(a.status) && a.dueDate && a.dueDate.slice(0, 10) < today).reduce((s: number, a: any) => s + Number(a.amount) - Number(a.amountPaid ?? 0), 0);
      check("charges API: the late amount includes partly paid calls past their due date", r.status === 200 && Math.abs(Number(r.body.stats?.overdue) - late) < 0.01, `${r.body.stats?.overdue} vs ${late.toFixed(2)}`);
    } else check("charges API: an owner with a partly paid late call exists", false);
  }
  // 2026-11-21, president.
  check("payment alert names who validates (not « votre validation » for the president)", read("artifacts/api-server/src/lib/notification-texts.ts").includes("attend la validation du syndic ou du trésorier"));
  {
    const access = read("artifacts/api-server/src/modules/budget/budget.access.ts");
    const appelsApi = read("artifacts/api-server/src/modules/budget/budget.appels.routes.ts");
    check("council roles read and pay their own calls", access.includes('PERSONAL_CHARGE_ROLES = ["member", "president", "secretary", "committee_member"]') && (appelsApi.match(/isPersonalChargeRole\(user\.role\)/g) ?? []).length >= 5 && read("artifacts/mobile/app/charges.tsx").includes('"member", "president", "secretary", "committee_member"]'));
    const [pres] = await pool.unsafe(`SELECT u.email, (SELECT count(DISTINCT a.id) FROM members m JOIN appels_de_fonds a ON a.owner_id = m.id WHERE lower(m.email) = lower(u.email) AND m.syndicate_id = u.syndicate_id AND a.status <> 'cancelled')::int AS n FROM users u WHERE u.role = 'president' AND u.status = 'active' AND u.email LIKE '%.seedgen.mizan.test' AND EXISTS (SELECT 1 FROM members m JOIN appels_de_fonds a ON a.owner_id = m.id WHERE lower(m.email) = lower(u.email) AND m.syndicate_id = u.syndicate_id) ORDER BY u.email LIMIT 1`);
    const presTok = await tokenOf(pres.email);
    const own = await call(presTok, "GET", "/appels-de-fonds");
    check("a president sees his own calls, no other owner's name", own.status === 200 && own.body.data.length >= 1 && own.body.data.length <= pres.n && own.body.data.every((a: any) => a.ownerName == null), `${own.status} ${own.body.data?.length}/${pres.n}`);
    const [other] = await pool.unsafe(`SELECT a.id FROM appels_de_fonds a JOIN buildings b ON b.id = a.building_id JOIN users u ON u.syndicate_id = b.syndicate_id AND u.email = $1 WHERE a.status NOT IN ('paid', 'cancelled') AND NOT EXISTS (SELECT 1 FROM members m WHERE m.id = a.owner_id AND lower(m.email) = lower(u.email)) LIMIT 1`, [pres.email]);
    const pay = await call(presTok, "PUT", `/appels-de-fonds/${other.id}/pay`, { paymentMethod: "virement", amount: "1.00" });
    check("a president cannot pay another owner's call", pay.status === 403, String(pay.status));
  }
  check("home: council debtors see their own balance", read("artifacts/mobile/app/(tabs)/index.tsx").includes("const showOwnBalance = isMember || (ownsCharges && !!charges && charges.status !== \"none\")"));
  check("home: « Mon statut » falls back to the account status", read("artifacts/mobile/app/(tabs)/index.tsx").includes("myMember?.status ?? ((user as any).status as string | undefined)"));
  {
    // Payment certificate: every call the person owes (all lots), not only the first lot's.
    const [multi] = await pool.unsafe(`SELECT u.email, count(*)::int AS n FROM users u JOIN members m ON lower(m.email) = lower(u.email) AND m.syndicate_id = u.syndicate_id JOIN appels_de_fonds a ON a.owner_id = m.id AND a.status NOT IN ('paid', 'cancelled') WHERE u.role = 'member' AND u.status = 'active' AND u.email LIKE '%.seedgen.mizan.test' GROUP BY u.email HAVING count(DISTINCT a.lot_id) >= 2 ORDER BY u.email LIMIT 1`);
    if (multi) {
      const r = await call(await tokenOf(multi.email), "POST", "/documents/payment-certificate/check", {});
      check("payment certificate counts the calls of every lot owned", r.status === 200 && r.body.data.overdueCount === multi.n && !r.body.data.eligible && /\d,\d{2} MAD\.$/.test(r.body.data.blockedReason ?? ""), `${r.body.data?.overdueCount}/${multi.n} ${r.body.data?.blockedReason}`);
    } else check("an owner of 2 lots with unpaid calls exists", false);
  }
  {
    // 2026-11-22: body-parser refusals are client errors, not 500.
    const anyMember = (await pool.unsafe(`SELECT email FROM users WHERE role = 'member' AND status = 'active' AND email LIKE '%.seedgen.mizan.test' ORDER BY email LIMIT 1`))[0];
    const mTok = await tokenOf(anyMember.email);
    const bad = await fetch(`${BASE}/profile`, { method: "PUT", headers: { "Content-Type": "application/json", Authorization: `Bearer ${mTok}` }, body: "{bad json" });
    check("malformed JSON → 400 INVALID_JSON", bad.status === 400 && ((await bad.json()) as any).code === "INVALID_JSON", String(bad.status));
    const big = await fetch(`${BASE}/profile`, { method: "PUT", headers: { "Content-Type": "application/json", Authorization: `Bearer ${mTok}` }, body: JSON.stringify({ name: "x".repeat(3_000_000) }) });
    check("3 MB JSON body → 413 PAYLOAD_TOO_LARGE", big.status === 413 && ((await big.json()) as any).code === "PAYLOAD_TOO_LARGE", String(big.status));
    check("expired subscription: a co-owner is told only the syndic renews", read("artifacts/api-server/src/middleware/subscription.ts").includes("seul le syndic peut le renouveler"));
  }
  {
    // 2026-11-22: « Mon lot » for a council member who owns a lot.
    const [cm] = await pool.unsafe(`SELECT u.email, l.number FROM users u JOIN members m ON lower(m.email) = lower(u.email) AND m.syndicate_id = u.syndicate_id JOIN lot_ownerships o ON o.member_id = m.id AND o.end_date IS NULL JOIN lots l ON l.id = o.lot_id WHERE u.role = 'committee_member' AND u.status = 'active' AND u.email LIKE '%.seedgen.mizan.test' ORDER BY u.email, l.number LIMIT 1`);
    const r = await call(await tokenOf(cm.email), "GET", "/lots/my-lot");
    check("a council member who owns a lot sees it in « Mon lot »", r.status === 200 && Array.isArray(r.body?.data?.lotIds) && r.body.data.lotIds.length >= 1, `${r.status} ${r.body?.data?.number ?? r.body?.error}`);
  }
  check("treasury: expense categories labelled", read("artifacts/mobile/app/tresorerie.tsx").includes("categoryLabel(x.category, L)"));
  check("workflow: no counters next to « accès réservé »", /\{isAdmin && \(\s*<View style=\{\[styles\.statsRow/.test(read("artifacts/mobile/app/workflow.tsx")));
  {
    const meetingsScreen = read("artifacts/mobile/app/meetings.tsx");
    check("meetings: a past « scheduled » meeting is not upcoming; a past date is confirmed", meetingsScreen.includes('(m.date ?? "").slice(0, 10) >= todayYmd') && meetingsScreen.includes('t("meetingPastDateMessage")'));
  }
  check("moderation: real total and next pages on scroll", read("artifacts/mobile/app/admin/marketplace.tsx").includes("onEndReached={() => void fetchMoreProducts()}"));
  const studio = read("artifacts/mobile/app/template-studio.tsx");
  check("template requests: the decision sheet no longer collapses, rejection needs a reason", studio.includes("style={{ flexGrow: 0, flexShrink: 1 }}") && studio.includes('t("tsRejectionReasonRequired")'));
  {
    const [sa] = await pool.unsafe(`SELECT email FROM users WHERE role = 'super_admin' AND status = 'active' AND email LIKE '%.seedgen.mizan.test' ORDER BY email LIMIT 1`);
    const saTok = await tokenOf(sa.email);
    const inv = await call(saTok, "GET", "/subscriptions/invoices/all?limit=5");
    const [{ n }] = await pool.unsafe(`SELECT count(*)::int AS n FROM billing_invoices`);
    check("subscriptions API: the super admin lists every invoice, open ones first", inv.status === 200 && inv.body.total === n && (inv.body.byStatus?.open ? inv.body.data?.[0]?.status === "open" : true), `${inv.status} ${inv.body.total}/${n}`);
    const [syndic] = await pool.unsafe(`SELECT email FROM users WHERE role = 'syndicate_admin' AND status = 'active' AND email LIKE '%.seedgen.mizan.test' ORDER BY email LIMIT 1`);
    const denied = await call(await tokenOf(syndic.email), "GET", "/subscriptions/invoices/all");
    check("subscriptions API: a syndic cannot list the platform's invoices", denied.status === 403, String(denied.status));
    const nat = await call(saTok, "GET", "/statistics/syndicates");
    const one = (nat.body.data ?? []).find((s: any) => s.cotisationRate != null);
    const [row] = one ? await pool.unsafe(`SELECT round(100 * sum(a.amount_paid) / sum(a.amount))::int AS rate, (SELECT count(*)::int FROM buildings WHERE syndicate_id = $1) AS b FROM appels_de_fonds a JOIN buildings b ON b.id = a.building_id WHERE b.syndicate_id = $1 AND a.status <> 'cancelled'`, [one.id]) : [{} as any];
    check("national dashboard API: rate and buildings match the database", !!one && one.cotisationRate === row.rate && one.buildingsCount === row.b, one ? `${one.cotisationRate}/${row.rate} ${one.buildingsCount}/${row.b}` : "none");
  }

  // 2026-11-22 — general assembly: votes are measured against the lots' real
  // total, never beyond it; status follows the screen's steps.
  {
    const [syn] = await pool.unsafe(`SELECT u.email, u.syndicate_id, (SELECT coalesce(sum(l.tantiemes), 0)::int FROM lots l JOIN buildings b ON b.id = l.building_id WHERE b.syndicate_id = u.syndicate_id) AS total
      FROM users u JOIN syndicate_subscriptions ss ON ss.syndicate_id = u.syndicate_id
      WHERE u.role = 'syndicate_admin' AND u.status = 'active' AND u.email LIKE '%.seedgen.mizan.test' AND ss.status = 'active' AND ss.current_period_end > now()
      ORDER BY u.email LIMIT 1`);
    const tok = await tokenOf(syn.email);
    const ag = await call(tok, "POST", "/ag-meetings", { title: "pass3 AG check", date: "2099-01-15" });
    const mid = ag.body?.data?.id as string;
    try {
      const res = await call(tok, "POST", `/ag-meetings/${mid}/resolutions`, { title: "pass3 absolute", requiredMajority: "absolute" });
      const rid = res.body?.data?.id as string;
      const detail = await call(tok, "GET", `/ag-meetings/${mid}`);
      check("AG API: the detail gives the lots' real total of shares", detail.body?.data?.totalTantiemes === syn.total, `${detail.body?.data?.totalTantiemes}/${syn.total}`);
      const third = Math.floor(syn.total / 3);
      const v1 = await call(tok, "PUT", `/ag-meetings/${mid}/resolutions/${rid}/vote`, { tantiemesFor: third, tantiemesAgainst: 0, totalTantiemes: third + 1 });
      check("AG API: an absolute majority is measured against the real total (a third is rejected, typed total ignored)", v1.status === 200 && v1.body?.data?.result === "rejected", `${v1.status} ${v1.body?.data?.result}`);
      const v2 = await call(tok, "PUT", `/ag-meetings/${mid}/resolutions/${rid}/vote`, { tantiemesFor: syn.total + 1, tantiemesAgainst: 0 });
      check("AG API: votes beyond the total are refused", v2.status === 400 && v2.body?.code === "AG_VOTES_EXCEED_TOTAL", String(v2.status));
      const skip = await call(tok, "PUT", `/ag-meetings/${mid}/status`, { status: "completed" });
      check("AG API: a scheduled assembly cannot jump to completed", skip.status === 409, String(skip.status));
      await call(tok, "PUT", `/ag-meetings/${mid}/status`, { status: "cancelled" });
      const back = await call(tok, "PUT", `/ag-meetings/${mid}/status`, { status: "completed" });
      const v3 = await call(tok, "PUT", `/ag-meetings/${mid}/resolutions/${rid}/vote`, { tantiemesFor: 1, tantiemesAgainst: 0 });
      check("AG API: a cancelled assembly stays cancelled and takes no vote", back.status === 409 && v3.status === 409, `${back.status} ${v3.status}`);
    } finally {
      // Only the rows this check created.
      if (mid) {
        await pool.unsafe(`DELETE FROM ag_resolutions WHERE meeting_id = $1`, [mid]);
        await pool.unsafe(`DELETE FROM meetings WHERE id = $1 AND title = 'pass3 AG check'`, [mid]);
      }
    }
  }

  // 2026-11-22 — calls for funds: a month or a year overlapping quarters
  // already issued on the same budget is refused (the same months twice).
  {
    const [row] = await pool.unsafe(`SELECT s.source_id, s.period, a.syndicate_id, bu.id AS budget_id,
        (SELECT u.email FROM users u WHERE u.syndicate_id = a.syndicate_id AND u.role = 'syndicate_admin' AND u.status = 'active' AND u.email LIKE '%.seedgen.mizan.test' ORDER BY u.email LIMIT 1) AS email
      FROM allocation_sources s JOIN allocations a ON a.id = s.allocation_id JOIN budgets bu ON s.source_id LIKE bu.id || '%'
      JOIN syndicate_subscriptions ss ON ss.syndicate_id = a.syndicate_id
      WHERE s.active AND s.period LIKE '____-Q1' AND s.charge_type = 'charges_courantes' AND bu.status = 'approved' AND ss.status = 'active' AND ss.current_period_end > now()
      ORDER BY s.period DESC LIMIT 1`);
    if (!row?.email) check("calls for funds: fixture (a budget with an issued quarter)", false);
    else {
      const tok = await tokenOf(row.email);
      const month = `${String(row.period).slice(0, 4)}-02`;
      const r = await call(tok, "POST", `/budgets/${row.budget_id}/generate-appels`, { period: month });
      check("calls for funds: a month inside an issued quarter is refused (PERIOD_OVERLAP)", r.status === 409 && r.body?.code === "PERIOD_OVERLAP", `${r.status} ${r.body?.code}`);
      if (r.status === 201 && r.body?.allocationId) await call(tok, "POST", `/allocations/${r.body.allocationId}/reverse`, { reason: "pass3: overlapping period issued by the check" });
    }
  }

  // 2026-11-28 — budgets: a second budget of the same building cannot call
  // months already called, approval needs a held general assembly, a voted
  // budget never goes back to draft. Expenses: the same invoice twice is
  // refused. Claims: no intervention planned in the past.
  {
    const [row] = await pool.unsafe(`SELECT s.period, a.syndicate_id, bu.building_id,
        (SELECT u.email FROM users u WHERE u.syndicate_id = a.syndicate_id AND u.role = 'syndicate_admin' AND u.status = 'active' AND u.email LIKE '%.seedgen.mizan.test' ORDER BY u.email LIMIT 1) AS email
      FROM allocation_sources s JOIN allocations a ON a.id = s.allocation_id JOIN budgets bu ON s.source_id LIKE bu.id || '%'
      JOIN syndicate_subscriptions ss ON ss.syndicate_id = a.syndicate_id
      WHERE s.active AND s.period LIKE '____-Q1' AND s.charge_type = 'charges_courantes' AND bu.status = 'approved' AND ss.status = 'active' AND ss.current_period_end > now()
      ORDER BY s.period DESC LIMIT 1`);
    if (!row?.email) check("budgets: fixture (a building with an issued quarter)", false);
    else {
      const tok = await tokenOf(row.email);
      const year = Number(String(row.period).slice(0, 4));
      const meeting = async (where: string) => (await pool.unsafe(`SELECT id FROM meetings WHERE syndicate_id = $1 AND ${where} LIMIT 1`, [row.syndicate_id]))[0]?.id as string | undefined;
      const created = await call(tok, "POST", "/budgets", { year, buildingId: row.building_id, chargesAmount: "1000", fondsReserve: "0", notes: "pass3 budget check" });
      const bid = created.body?.id as string | undefined;
      try {
        check("budgets: fixture budget created as draft", created.status === 201 && !!bid, String(created.status));
        const board = await meeting(`type = 'board'`);
        const cancelled = await meeting(`(type LIKE 'ag%' OR type = 'general') AND status = 'cancelled'`);
        const held = await meeting(`(type LIKE 'ag%' OR type = 'general') AND status = 'completed'`);
        for (const [label, mid] of [["a council meeting", board], ["a cancelled assembly", cancelled]] as const) {
          if (!mid) continue;
          const r = await call(tok, "PUT", `/budgets/${bid}`, { status: "approved", meetingId: mid });
          check(`budgets: approval by ${label} is refused`, r.status === 400 && r.body?.code === "BUDGET_APPROVAL_MEETING_INVALID", `${r.status} ${r.body?.code}`);
        }
        const ok = held ? await call(tok, "PUT", `/budgets/${bid}`, { status: "approved", meetingId: held }) : { status: 0, body: null as any };
        check("budgets: approval by a held general assembly", ok.status === 200 && ok.body?.status === "approved", String(ok.status));
        const gen = await call(tok, "POST", `/budgets/${bid}/generate-appels`, { period: String(year) });
        check("budgets: a second budget cannot call the months another budget already called (PERIOD_OVERLAP)", gen.status === 409 && gen.body?.code === "PERIOD_OVERLAP", `${gen.status} ${gen.body?.code}`);
        if (gen.status === 201 && gen.body?.allocationId) await call(tok, "POST", `/allocations/${gen.body.allocationId}/reverse`, { reason: "pass3: second budget issued by the check" });
        const back = await call(tok, "PUT", `/budgets/${bid}`, { status: "draft" });
        check("budgets: an approved budget does not go back to draft", back.status === 409 && back.body?.code === "BUDGET_STATUS_TRANSITION", String(back.status));
        const quarters = await call(tok, "POST", "/budgets", { year: 2099, buildingId: row.building_id, fondsReserve: "0", lines: [{ category: "nettoyage", label: "pass3", amountAnnual: "1000", amountQ1: "900", amountQ2: "900", amountQ3: "900", amountQ4: "900" }] });
        check("budgets: quarters that do not add up to the annual amount are refused", quarters.status === 400, String(quarters.status));
        if (quarters.status === 201 && quarters.body?.id) {
          await pool.unsafe(`DELETE FROM budget_lines WHERE budget_id = $1`, [quarters.body.id]);
          await pool.unsafe(`DELETE FROM budgets WHERE id = $1`, [quarters.body.id]);
        }
      } finally {
        // Only the budget this check created, and only if no call points to it.
        if (bid) await pool.unsafe(`DELETE FROM budgets WHERE id = $1 AND notes = 'pass3 budget check' AND NOT EXISTS (SELECT 1 FROM appels_de_fonds WHERE budget_id = $1)`, [bid]);
      }

      const [exp] = await pool.unsafe(`SELECT invoice_number, supplier_name, category, amount, proof_url FROM expenses WHERE syndicate_id = $1 AND status NOT IN ('cancelled', 'rejected') AND coalesce(invoice_number, '') <> '' AND supplier_name IS NOT NULL ORDER BY created_at LIMIT 1`, [row.syndicate_id]);
      if (exp) {
        const dup = await call(tok, "POST", "/expenses", { label: "pass3 duplicate invoice", category: exp.category, amount: String(exp.amount), supplierName: ` ${String(exp.supplier_name).toUpperCase()} `, invoiceNumber: String(exp.invoice_number).toLowerCase(), proofUrl: exp.proof_url });
        check("expenses: the same supplier invoice cannot be recorded twice", dup.status === 409 && dup.body?.code === "EXPENSE_DUPLICATE_INVOICE", `${dup.status} ${dup.body?.code}`);
        if (dup.status === 201 && dup.body?.data?.id) await call(tok, "POST", `/expenses/${dup.body.data.id}/cancel`, { reason: "pass3: duplicate created by the check" });
      }
      const [claim] = await pool.unsafe(`SELECT id, version FROM claims WHERE syndicate_id = $1 AND status IN ('assigned', 'in_progress') LIMIT 1`, [row.syndicate_id]);
      if (claim) {
        const past = await call(tok, "POST", `/claims/${claim.id}/schedule`, { expectedVersion: claim.version, scheduledFor: "2020-03-01T09:00:00+01:00" });
        check("claims: an intervention cannot be planned in the past", past.status === 400 && past.body?.code === "SCHEDULE_IN_PAST", `${past.status} ${past.body?.code}`);
      }
    }
  }

  // 2026-11-28 — treasury: a match can be undone (matches listed with the
  // candidates), a line put back to « to match » loses its anomaly note, and a
  // reminder that would reach nobody is refused.
  {
    const [row] = await pool.unsafe(`SELECT l.id, l.syndicate_id,
        (SELECT u.email FROM users u WHERE u.syndicate_id = l.syndicate_id AND u.role = 'treasurer' AND u.status = 'active' AND u.email LIKE '%.seedgen.mizan.test' ORDER BY u.email LIMIT 1) AS email
      FROM bank_statement_lines l JOIN syndicates s ON s.id = l.syndicate_id LEFT JOIN organizations o ON o.id = s.organization_id
      JOIN syndicate_subscriptions ss ON ss.syndicate_id = l.syndicate_id
      WHERE l.status = 'matched' AND NOT EXISTS (SELECT 1 FROM bank_statements st WHERE st.id = l.statement_id AND st.status = 'closed') AND s.status = 'active' AND coalesce(o.status, 'active') = 'active' AND ss.status = 'active' AND ss.current_period_end > now()
        AND EXISTS (SELECT 1 FROM users u WHERE u.syndicate_id = l.syndicate_id AND u.role = 'treasurer' AND u.status = 'active' AND u.email LIKE '%.seedgen.mizan.test')
      ORDER BY l.value_date DESC LIMIT 1`);
    if (!row?.email) check("treasury: fixture (a matched statement line)", false);
    else {
      const tok = await tokenOf(row.email);
      const cand = await call(tok, "GET", `/treasury/statement-lines/${row.id}/candidates`);
      const m = cand.body?.matches?.[0];
      check("treasury: the candidates answer lists the line's recorded matches", cand.status === 200 && !!m?.id && !!m?.entryNumber, `${cand.status} ${cand.body?.matches?.length}`);
      if (m) {
        // Undo, then put back exactly as it was (same entry, same amount).
        const [orig] = await pool.unsafe(`SELECT ledger_entry_id, amount FROM reconciliation_matches WHERE id = $1`, [m.id]);
        const del = await call(tok, "DELETE", `/treasury/reconciliation/matches/${m.id}`);
        const [after] = await pool.unsafe(`SELECT status FROM bank_statement_lines WHERE id = $1`, [row.id]);
        check("treasury: a match can be undone (line back to unmatched)", del.status === 200 && after.status === "unmatched", `${del.status} ${after.status}`);
        const flag = await call(tok, "POST", `/treasury/statement-lines/${row.id}/status`, { status: "anomaly", note: "pass3 anomaly" });
        const reset = await call(tok, "POST", `/treasury/statement-lines/${row.id}/status`, { status: "unmatched" });
        check("treasury: a line put back to unmatched loses its anomaly note", flag.status === 200 && reset.status === 200 && reset.body?.data?.note == null, `${flag.status} ${reset.status} ${reset.body?.data?.note}`);
        const redo = await call(tok, "POST", "/treasury/reconciliation/matches", { statementLineId: row.id, ledgerEntryId: orig.ledger_entry_id, amount: String(orig.amount) });
        check("treasury: the line is matched again as before", redo.status === 201, String(redo.status));
      }
      const [lonely] = await pool.unsafe(`SELECT a.id FROM appels_de_fonds a JOIN buildings b ON b.id = a.building_id
        WHERE b.syndicate_id = $1 AND a.status NOT IN ('paid', 'cancelled', 'pending_validation') AND a.due_date < current_date::text AND a.amount_paid < a.amount
          AND NOT EXISTS (SELECT 1 FROM members m JOIN users u ON lower(u.email) = lower(m.email) AND u.syndicate_id = b.syndicate_id AND u.status = 'active' WHERE m.id = ANY(a.debtor_member_ids) OR m.id = a.owner_id)
        LIMIT 1`, [row.syndicate_id]);
      if (lonely) {
        const rem = await call(tok, "POST", `/appels-de-fonds/${lonely.id}/remind`, {});
        check("reminders: a reminder that would reach nobody is refused", rem.status === 409 && /compte MIZAN/.test(rem.body?.error ?? ""), `${rem.status} ${rem.body?.error}`);
      }
    }
  }

  // 2026-11-28 — minutes and certificates: the minutes speak the reader's
  // language (no stored keys), a certificate states the lot's share over the
  // real total, and a signature SVG cannot carry a script.
  {
    const [m] = await pool.unsafe(`SELECT m.id, m.syndicate_id,
        (SELECT u.email FROM users u WHERE u.syndicate_id = m.syndicate_id AND u.role = 'syndicate_admin' AND u.status = 'active' AND u.email LIKE '%.seedgen.mizan.test' ORDER BY u.email LIMIT 1) AS email
      FROM meetings m JOIN ag_resolutions r ON r.meeting_id = m.id JOIN syndicates s ON s.id = m.syndicate_id
      WHERE (m.type LIKE 'ag%' OR m.type = 'general') AND s.status = 'active'
        AND EXISTS (SELECT 1 FROM users u WHERE u.syndicate_id = m.syndicate_id AND u.role = 'syndicate_admin' AND u.status = 'active' AND u.email LIKE '%.seedgen.mizan.test') LIMIT 1`);
    if (!m?.email) check("minutes: fixture (an assembly with a resolution)", false);
    else {
      const tok = await tokenOf(m.email);
      const pv = await call(tok, "GET", `/ag-meetings/${m.id}/pv`);
      const text = String(pv.body?.data?.pvText ?? "");
      check("minutes: no stored key (status, majority) and accented « tantièmes »", pv.status === 200 && !/Statut : (scheduled|in_progress|completed|cancelled)|Majorité requise : (simple|absolute|qualified|unanimite)\b|tantiemes/.test(text) && /Total des tantièmes/.test(text), `${pv.status}`);
      const [lot] = await pool.unsafe(`SELECT l.owner_id, l.tantiemes, (SELECT sum(l2.tantiemes)::int FROM lots l2 JOIN buildings b2 ON b2.id = l2.building_id WHERE b2.syndicate_id = b.syndicate_id) AS total
        FROM lots l JOIN buildings b ON b.id = l.building_id WHERE b.syndicate_id = $1 AND l.owner_id IS NOT NULL AND l.tantiemes > 0 LIMIT 1`, [m.syndicate_id]);
      if (lot) {
        const doc = await call(tok, "POST", "/documents", { title: "pass3 share check", category: "attestation", templateId: "attestation_propriete", memberId: lot.owner_id, language: "fr" });
        const id = doc.body?.data?.id as string | undefined;
        try {
          const file = String(doc.body?.data?.fileUrl ?? "").replace(/^\/local-docs\//, "");
          const pdf = file ? await fetch(`${BASE}/documents/local-docs/${file}`, { headers: { Authorization: `Bearer ${tok}` } }) : null;
          check("certificates: the ownership certificate is generated as a PDF", doc.status === 201 && !!pdf && pdf.status === 200, `${doc.status} ${pdf?.status}`);
          const src = read("artifacts/api-server/src/modules/documents/documents.service.ts");
          check("certificates: the share is written over the real total, never a fixed 10 000", !src.includes("/ 10 000") && src.includes("shareOfLot"), `${lot.tantiemes}/${lot.total}`);
          if (id) {
            const bad = await call(tok, "POST", `/documents/${id}/sign`, { signatureData: '<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>' });
            check("signatures: an SVG carrying a script is refused", bad.status === 422, String(bad.status));
          }
        } finally {
          if (id) await call(tok, "DELETE", `/documents/${id}`);
        }
      }
    }
  }

  // 2026-11-28 — read-only banner: /auth/me gives the effective lifecycle (a
  // condominium whose syndic company is suspended is read-only too).
  {
    const [u] = await pool.unsafe(`SELECT u.email FROM users u JOIN syndicates s ON s.id = u.syndicate_id JOIN organizations o ON o.id = s.organization_id
      WHERE s.status = 'active' AND o.status = 'suspended' AND u.status = 'active' AND u.role <> 'super_admin' AND u.email LIKE '%.seedgen.mizan.test' LIMIT 1`);
    const [a] = await pool.unsafe(`SELECT u.email FROM users u JOIN syndicates s ON s.id = u.syndicate_id LEFT JOIN organizations o ON o.id = s.organization_id
      WHERE s.status = 'active' AND coalesce(o.status, 'active') = 'active' AND u.status = 'active' AND u.role <> 'super_admin' AND u.email LIKE '%.seedgen.mizan.test' LIMIT 1`);
    if (u) {
      const me = await call(await tokenOf(u.email), "GET", "/auth/me");
      check("read-only: a condominium of a suspended syndic company is reported suspended", me.body?.data?.syndicateStatus === "suspended", String(me.body?.data?.syndicateStatus));
    }
    if (a) {
      const me = await call(await tokenOf(a.email), "GET", "/auth/me");
      check("read-only: an active condominium is reported active", me.body?.data?.syndicateStatus === "active", String(me.body?.data?.syndicateStatus));
    }
    check("read-only: the banner is mounted for every signed-in user", read("artifacts/mobile/app/_layout.tsx").includes("<ReadOnlyBanner />"));
    check("home: revenue comes from the journal, not the old register", read("artifacts/mobile/app/(tabs)/index.tsx").includes("ledgerIncome ??"));
  }

  // 2026-11-28 — Arabic co-owner screens: the claim form explains its rule in
  // every language and preselects a single lot; the charges summary says « not
  // yet due » (a declared payment on a past-due call stays late until validated).
  {
    const claimsSrc = read("artifacts/mobile/app/reclamations.tsx");
    check("claims form: the required-fields message gives the rule in Arabic too", claimsSrc.includes("العنوان والوصف (10 أحرف على الأقل)"));
    check("claims form: a single lot is preselected", claimsSrc.includes("list.length === 1"));
    const tr = read("artifacts/mobile/i18n/translations.ts");
    check("charges summary: « not yet due » label, distinct from « pending »", /notYetDue:\s*\{[^}]*ar: "غير مستحق بعد"/.test(tr) && read("artifacts/mobile/app/charges.tsx").includes('t("notYetDue")'));
  }

  // 2026-11-28 — super admin: strict subscription changes, no false « reactivated »
  // on a finished period, translated condominium transitions, the read-only
  // banner for every role and subscription dates in the reader's language.
  {
    const [sa] = await pool.unsafe(`SELECT email FROM users WHERE role = 'super_admin' AND status = 'active' AND email LIKE '%.seedgen.mizan.test' LIMIT 1`);
    const [sub] = await pool.unsafe(`SELECT id, syndicate_id FROM syndicate_subscriptions WHERE status = 'active' AND current_period_end > now() + interval '30 days' LIMIT 1`);
    const [over] = await pool.unsafe(`SELECT id, syndicate_id FROM syndicate_subscriptions WHERE status = 'active' AND current_period_end < now() AND grace_period_end IS NULL LIMIT 1`);
    if (sa && sub) {
      const tok = await tokenOf(sa.email);
      const bad = await call(tok, "PUT", `/subscriptions/${sub.id}?supervision=true&syndicateId=${sub.syndicate_id}`, { autoRenew: "oui", notes: { a: 1 } });
      check("subscriptions: a non-boolean renewal or a non-text note is refused", bad.status === 400 && bad.body?.code === "INVALID_SUBSCRIPTION_UPDATE", String(bad.status));
      if (over) {
        const re = await call(tok, "PUT", `/subscriptions/${over.id}?supervision=true&syndicateId=${over.syndicate_id}`, { status: "active" });
        check("subscriptions: reactivating a finished period is refused, not reported as done", re.status === 409 && re.body?.code === "SUBSCRIPTION_PERIOD_OVER", String(re.status));
      }
      const same = await call(tok, "POST", `/condominiums/${sub.syndicate_id}/status`, { status: "active" });
      check("condominiums: a refused transition has no raw status in its message", same.status === 409 && !/\b(active|suspended|archived|draft)\b/.test(String(same.body?.error ?? "")), String(same.body?.error));
    }
    const banner = read("artifacts/mobile/features/subscriptions/components/SubscriptionBanner.tsx");
    check("subscription banner: every role learns the read-only state, renewal stays for the syndic", banner.includes('user.role !== "super_admin"') && banner.includes('"sbReadOnlyMember"'));
    check("subscriptions screen: dates follow the reader's language", read("artifacts/mobile/app/abonnements.tsx").includes("getLastLanguage()"));
    { const nt = read("artifacts/api-server/src/lib/notification-texts.ts"); check("notifications: the generated document category is shown in the reader's language", nt.includes('"document.generated:category": {') && nt.includes('attestation: { fr: "attestation", en: "certificate", ar: "شهادة"')); }
  }

  // 2026-11-29 — syndic company administrator: portfolio counts read « label : n »
  // (« 1 immeubles », « 1 المباني »), and the Arabic/Spanish texts say what the French says.
  {
    const pf = read("artifacts/mobile/app/portefeuille.tsx");
    check("portfolio: counts are written « label : number » in every language", pf.includes('{tr("buildings")} : {c.buildings}') && !pf.includes('{c.buildings} {tr("buildings").toLowerCase()}'));
    check("portfolio: the reason label says it is optional to reactivate, in Arabic too", pf.includes("السبب (إلزامي إلا عند إعادة التفعيل)"));
    check("portfolio: revoking says open sessions end too, in Arabic too", pf.includes("بما في ذلك الجلسات المفتوحة"));
  }

  // 2026-11-29 — providers and contracts: edits follow the creation rules, the
  // contract form picks a building, picked files upload on Android, labels say
  // what they count.
  {
    const [sy] = await pool.unsafe(`SELECT u.email, p.id AS pid, c.id AS cid FROM users u
      JOIN prestataires p ON p.syndicate_id = u.syndicate_id
      JOIN contrats_prestataires c ON c.prestataire_id = p.id
      WHERE u.role = 'syndicate_admin' AND u.status = 'active' AND u.email LIKE '%.seedgen.mizan.test' LIMIT 1`);
    if (sy) {
      const tok = await tokenOf(sy.email);
      const p = await call(tok, "PUT", `/prestataires/${sy.pid}`, { name: "", status: "banni" });
      check("providers: an empty name or unknown status is refused on edit", p.status === 400, String(p.status));
      const c = await call(tok, "PUT", `/contrats/${sy.cid}`, { endDate: "1990-01-01" });
      check("contracts: an end before the start is refused on edit", c.status === 400 && c.body?.code === "CONTRACT_DATES", String(c.status));
      const r = await call(tok, "POST", `/contrats/${sy.cid}/renew`, { endDate: "bientôt" });
      check("contracts: a renewal needs a real date", r.status === 400, String(r.status));
    }
    const detail = read("artifacts/mobile/app/prestataire-detail.tsx");
    check("contract form: the building is picked, not typed as an id", detail.includes("<ChoiceChips value={ctForm.buildingId}") && !detail.includes("pdBuildingIdPlaceholder"));
    check("contract form: a failed PDF upload is caught and explained", detail.includes("await pickAndUploadPdf();") && /try \{\s*const result = await pickAndUploadPdf\(\)/.test(detail));
    check("uploads: Android keeps the picker URI (the cache copy was refused in Expo Go)", read("artifacts/mobile/lib/upload.ts").includes('const COPY_PICKED_FILE = Platform.OS !== "android"'));
    check("provider detail: carpentry and security types have their label", detail.includes('menuiserie: "pdTypeCarpentry"') && detail.includes('securite: "pdTypeSecurityFirm"'));
    check("providers list: the count says active contracts", read("artifacts/mobile/app/prestataires.tsx").includes('ar: "عقود نشطة"'));
  }

  // 2026-11-29 — file uploads on the other screens: treasury, invoices, chat, library, payment proof.
  {
    const treso = read("artifacts/mobile/app/tresorerie.tsx");
    check("treasury: an expense entered by mistake can be cancelled with a reason", treso.includes("/expenses/${cancelTarget.id}/cancel") && treso.includes("cancelReasonRequired"));
    check("treasury: the « securite » category has a label", treso.includes('securite: { fr: "Sécurité"'));
    const inv = read("artifacts/mobile/app/invoices.tsx");
    check("invoices: the proof is stored as an object path, not this device's API URL", inv.includes("const realProofUrl = proofUpload.objectPath;") && !inv.includes("proofUrlFromResult"));
    check("invoices: a PDF proof opens with a ticket instead of an empty image", inv.includes("ticketedUrl(`/storage${path}`)") && inv.includes("resolveMediaUrl(path, fileTicket)"));
    check("invoices: legacy « pending » invoices count in the pending total", inv.includes("UNPAID_STATUSES.includes(i.status)"));
    check("invoices: a draft can be cancelled from its sheet", inv.includes("invCancelDraft") && inv.includes('selectedInvoice.status === "draft" && ('));
    check("invoices: the proof hint states the real limit (50 MB) and PDF", read("artifacts/mobile/i18n/translations.ts").includes('ar: "بحد أقصى 50 ميغابايت"'));
    check("chat: the document bubble shows its name (no zero-width flex column)", read("artifacts/mobile/app/chat-thread.tsx").includes("<View style={{ flexShrink: 1 }}>"));
    check("library: sizes use the reader's units", read("artifacts/mobile/app/bibliotheque.tsx").includes('ar: ["ك.ب", "م.ب"]'));
    const ch = read("artifacts/mobile/app/charges.tsx");
    check("payment proof: a PDF is read from the picker URI on Android", ch.includes("copyToCacheDirectory: COPY_PICKED_FILE") && !ch.includes("copyToCacheDirectory: true"));
    check("payment proof: device file errors are not shown raw", ch.includes("/FileSystem|permission|rejected|Network request failed/i"));
    check("bottom sheets: the keyboard-aware scroll view uses layout mode (no top-pinned sheet)", read("artifacts/mobile/components/KeyboardAwareScrollViewCompat.tsx").includes('mode = "layout"'));
  }

  // 2026-11-29 — profile and short Arabic labels.
  {
    check("i18n: short Arabic labels stay on one line on Android (no-break spaces)", read("artifacts/mobile/context/LanguageContext.tsx").includes("keepShortArabicOnOneLine(entry[lang]"));
    const prof = read("artifacts/mobile/app/profile.tsx");
    check("profile: « member since » is a localised date", prof.includes("formatDay(lang, user.memberSince)"));
    check("profile: the photo can be removed", prof.includes("updateProfile({ avatar: null })"));
    const [m] = await pool.unsafe(`SELECT email FROM users WHERE email LIKE 'tarik.saidi.1476@%' AND avatar IS NULL LIMIT 1`);
    if (m) {
      const tok = await tokenOf(m.email);
      const r = await call(tok, "PUT", "/profile", { avatar: null });
      check("profile API: avatar null is accepted (removes the photo)", r.status === 200, String(r.status));
      const bad = await call(tok, "PUT", "/profile", { avatar: "file:///sdcard/x.png" });
      check("profile API: a device URI is still refused as avatar", bad.status === 400, String(bad.status));
    }
  }

  // 2026-11-29 — works documents, ended contracts, private images, currency unit.
  {
    const tv = read("artifacts/mobile/app/travaux.tsx");
    check("works: the report, photos and invoice can be opened before validating", tv.includes("const openDoc = async (path: string)") && tv.includes("photoList(tr.photoUrls)"));
    check("money: Arabic amounts use « د.م. » like the rest of the app", read("artifacts/mobile/hooks/useFormat.ts").includes('code === "MAD" && lang === "ar" ? "د.م."') && read("artifacts/mobile/hooks/useFormat.ts").includes('(opts.currency ?? "MAD").toUpperCase()'));
    check("elections: candidate photos go through a download ticket", read("artifacts/mobile/app/elections.tsx").includes("resolveMediaUrl(c.photo, ticket)"));
    check("syndicate setup: the created logo goes through a download ticket", read("artifacts/mobile/app/syndicate-setup.tsx").includes("resolveMediaUrl(created.logoUrl, fileTicket)"));
    const pd = read("artifacts/mobile/app/prestataire-detail.tsx");
    check("contracts: an expired contract no longer offers « terminate »", pd.includes('c.status !== "terminated" && c.status !== "expired"'));
    check("contracts: the card shows the end date, not a due date", pd.includes('{t("pdEndDate")}: {formatDay(lang, c.endDate)}'));
    const [ex] = await pool.unsafe(`SELECT c.id, u.email FROM contrats_prestataires c JOIN prestataires p ON p.id = c.prestataire_id JOIN users u ON u.syndicate_id = p.syndicate_id AND u.role = 'syndicate_admin' AND u.status = 'active' WHERE c.status = 'expired' AND u.email LIKE 'asmae.ziani.1464@%' LIMIT 1`);
    if (ex) {
      const tok = await tokenOf(ex.email);
      const r = await call(tok, "POST", `/contrats/${ex.id}/resilier`, { reason: "Test QA" });
      check("contracts API: an expired contract cannot be terminated (409)", r.status === 409 && r.body?.code === "CONTRACT_ALREADY_ENDED", String(r.status));
      const [after] = await pool.unsafe(`SELECT status FROM contrats_prestataires WHERE id = $1`, [ex.id]);
      check("contracts API: the refused termination left the contract expired", after?.status === "expired", String(after?.status));
    }
  }

  // 2026-11-29 — general meeting header and countdown, transparency card.
  {
    const ag = read("artifacts/mobile/app/assemblee-generale.tsx");
    check("general meeting: the countdown is translated (no « J- » in Arabic)", ag.includes('t("agDaysLeft").replace("{n}"') && !ag.includes("` — J-${"));
    check("general meeting: the detail title is not squeezed by flex: 1", !/modalTitle: \{[^}]*flex: 1,/.test(ag));
    const tp = read("artifacts/mobile/app/transparency.tsx");
    check("transparency: only co-owners see the vote and challenge buttons", tp.includes('const isOwner = user?.role === "member";') && tp.includes("{isOwner && <TouchableOpacity"));
    check("transparency: the opinion note no longer runs under the buttons", tp.includes('voteInfo: { flexDirection: "row", flexWrap: "wrap"'));
  }

  // 2026-12-05 — incidents, ideas, reserve fund, transparency vote, marketplace, lease, receipts.
  {
    const [m] = await pool.unsafe(`SELECT email FROM users WHERE email LIKE 'tarik.saidi.1476@%' LIMIT 1`);
    const [b] = await pool.unsafe(`SELECT id FROM buildings WHERE id = '71dc5d4d-74b7-4e03-afbd-0c495ac0431a'`);
    if (m && b) {
      const tok = await tokenOf(m.email);
      const base = { buildingId: b.id, type: "autre", description: "QA pass3", date: "2026-01-01" };
      const r1 = await call(tok, "POST", "/sinistres", { ...base, type: "meteorite" });
      check("incidents API: an unknown type is refused", r1.status === 400 && r1.body?.code === "INVALID_SINISTRE", String(r1.status));
      const r2 = await call(tok, "POST", "/sinistres", { ...base, date: "2999-01-01" });
      check("incidents API: a date in the future is refused", r2.status === 400, String(r2.status));
      const r3 = await call(tok, "POST", "/sinistres", { ...base, estimatedAmount: -5 });
      check("incidents API: a negative estimate is refused", r3.status === 400, String(r3.status));
      const r4 = await call(tok, "POST", "/sinistres", { ...base, imageUrls: ["file:///x.jpg"] });
      check("incidents API: a device URI as photo is refused", r4.status === 400, String(r4.status));
      const i1 = await call(tok, "POST", "/ideas", { title: "QA", description: "QA", category: "astrologie" });
      check("ideas API: an unknown category is refused", i1.status === 400 && i1.body?.code === "INVALID_IDEA", String(i1.status));
      const i2 = await call(tok, "POST", "/ideas", { title: 123, description: "x" });
      check("ideas API: a non-text title is a 400, not a server error", i2.status === 400, String(i2.status));
    }
    const [adm] = await pool.unsafe(`SELECT email FROM users WHERE email LIKE 'asmae.ziani.1464@%' LIMIT 1`);
    if (adm) {
      const tok = await tokenOf(adm.email);
      const r = await call(tok, "POST", "/budgets/check-reserve-fund", { thresholdMonths: 999999 });
      check("reserve fund API: the threshold is bounded (1–24 months)", r.status === 400 && r.body?.code === "INVALID_THRESHOLD", String(r.status));
    }
    const tp = read("artifacts/mobile/app/transparency.tsx");
    check("transparency: the opinion already given is marked and its button disabled", tp.includes('item.myVote === "for"') && tp.includes("yourOpinion"));
    check("transparency: a refused vote shows the server reason", tp.includes("message: e?.message || STRINGS.genericError[lang]"));
    check("currency: Arabic marketplace screens use « د.م. »", read("artifacts/mobile/app/product-detail.tsx").includes("currencyUnit(lang)") && read("artifacts/mobile/app/cart.tsx").includes("{currencyUnit(lang)}"));
    check("receipts open in the in-app PDF viewer", read("artifacts/mobile/app/paiements.tsx").includes('pathname: "/pdf-viewer"'));
    check("incidents: a refused declaration shows the server reason", read("artifacts/mobile/app/sinistres.tsx").includes('message: e?.message || t("sinistreCreateError")'));
    const bail = read("artifacts/mobile/app/mon-bail.tsx");
    check("lease: the unit type is translated and the title has no « & »", bail.includes("lotTypeLabel(t, lease.lotType)") && !bail.includes("&amp;"));
    const tr = read("artifacts/mobile/i18n/translations.ts");
    check("Arabic: orders and support requests have different titles", tr.includes('ar: "مشترياتي"') && tr.includes('ar: "طلبات الدعم"') && !tr.includes('ar: "طلباتي"'));
  }

  // 2026-12-05 (afternoon) — remaining « MAD », reserve fund alert, incident form.
  {
    const files = ["app/(tabs)/index.tsx", "app/bon-livraison.tsx", "app/fiches-paie.tsx", "app/plans.tsx", "app/releves.tsx", "app/statistiques.tsx", "app/lot-detail.tsx", "app/member-detail.tsx", "app/abonnements.tsx", "app/escalation.tsx", "app/calendar.tsx"];
    const stillHard = files.filter((p) => /\} MAD`|\{[a-zA-Z.()]+\} MAD<|"MAD\/(an|mois)"/.test(read(`artifacts/mobile/${p}`)));
    check("currency: no screen writes a hard-coded « MAD » after an amount", stillHard.length === 0, stillHard.join(", "));
    check("statements: amounts follow the reader's locale, not always French", !read("artifacts/mobile/app/releves.tsx").includes('toLocaleString("fr-FR"'));
    check("calendar: the due line is translated, not « Échéance: »", !read("artifacts/mobile/app/calendar.tsx").includes("`Échéance: "));
    const debts = read("artifacts/api-server/src/modules/budget/budget.debts.routes.ts");
    check("reserve fund: the alert is a translated template (reserve.low), still without push", debts.includes('key: "reserve.low"') && debts.includes("keyedAlertFields("));
    check("reserve fund: only the budget in force of each building is checked", debts.includes('b.status !== "approved" || Number(b.year) > currentYear'));
    const sin = read("artifacts/mobile/app/sinistres.tsx");
    check("incident form: a future date is refused before sending", sin.includes('t("sinistreDateFuture")'));
    const [adm] = await pool.unsafe(`SELECT email FROM users WHERE email LIKE 'asmae.ziani.1464@%' LIMIT 1`);
    if (adm) {
      const tok = await tokenOf(adm.email);
      const [{ started }] = await pool.unsafe(`SELECT now() AS started`);
      const r = await call(tok, "POST", "/budgets/check-reserve-fund", { thresholdMonths: 24 });
      check("reserve fund API: one alert per residence, not one per budget", r.status === 200 && Number(r.body?.alerts) <= 1, String(r.body?.alerts));
      // The check creates a real alert each run: 16 identical alerts had piled up in the test base. Remove the one just created.
      await pool.unsafe(`DELETE FROM alerts WHERE key = 'reserve.low' AND created_at >= $1 AND syndicate_id = (SELECT syndicate_id FROM users WHERE email = $2)`, [started, adm.email]);
    }
  }

  // 2026-12-06 — readiness probe, partner status (migration 0022), partner created with the server id.
  {
    const ctx = read("artifacts/mobile/context/DataContext.tsx");
    check("partners: the app keeps the id the server gave to a new partner", ctx.includes("const saved = res?.data as Partial<Partner>"));
    check("partners: the migration adding the status column exists", fs.existsSync(path.join(ROOT, "lib/db/drizzle/0022_partner_status.sql")));
    const [adm] = await pool.unsafe(`SELECT email FROM users WHERE email LIKE 'asmae.ziani.1464@%' LIMIT 1`);
    const [mem] = await pool.unsafe(`SELECT email FROM users WHERE email LIKE 'tarik.saidi.1476@%' LIMIT 1`);
    if (adm && mem) {
      const tok = await tokenOf(adm.email);
      const ready = await call(tok, "GET", "/readyz");
      check("readiness: /readyz checks the database and answers ok", ready.status === 200 && ready.body?.database === "ok", String(ready.status));
      const [p] = await pool.unsafe(`SELECT p.id FROM partners p JOIN users u ON u.syndicate_id = p.syndicate_id WHERE u.email = $1 ORDER BY p.created_at LIMIT 1`, [adm.email]);
      if (p) {
        const before = await pool.unsafe(`SELECT status FROM partners WHERE id = $1`, [p.id]);
        const r = await call(tok, "PUT", `/partners/${p.id}/status`, { status: before[0].status });
        check("partners: a status change no longer answers 500", r.status === 200 && r.body?.data?.status === before[0].status, String(r.status));
        const m = await call(await tokenOf(mem.email), "PUT", `/partners/${p.id}/status`, { status: "expired" });
        check("partners: a co-owner cannot change a partner's status", m.status === 403, String(m.status));
      }
    }
  }

  // 2026-12-06 (afternoon) — financial dashboard label, dark-mode window, JWT verified once.
  {
    check("financial dashboard: the pending item label is composed in the reader's language", read("artifacts/mobile/app/tableau-bord-financier.tsx").includes("STRINGS.callForFundsItem[lang]") && read("artifacts/api-server/src/modules/statistics/statistics.routes.ts").includes("type: a.type ?? null"));
    check("dark mode: the native window takes the theme background (no white band under the status bar)", read("artifacts/mobile/app/_layout.tsx").includes("SystemUI.setBackgroundColorAsync(colors.background)"));
    const auth = read("artifacts/api-server/src/middleware/auth.ts");
    check("auth: the token is verified once per request and the HMAC key built once", auth.includes("holder[VERIFIED]") && auth.includes("createSecretKey(Buffer.from(secret))") && auth.includes("algorithms: [JWT_ALGORITHM]"));
  }

  // 2026-12-06 (evening) — activity log in the reader's language, Metro file map.
  {
    const act = read("artifacts/mobile/app/activity.tsx");
    check("activity log: action codes are shown as translated labels, not raw codes", act.includes("auditActionLabel(l.actionCode ?? l.action, lang)") && act.includes("auditEntityLabel(l.entityCode, lang)"));
    check("activity log: relative time without Intl.RelativeTimeFormat (missing from Hermes)", !act.includes("new Intl.RelativeTimeFormat") && act.includes("activityMinutesAgoN"));
    check("activity log: calls for funds and expenses are filed under finance", /appel: "finance", expense: "finance"/.test(act));
    const labels = read("artifacts/mobile/lib/auditLabels.ts");
    check("audit labels: payment codes translated in the 4 languages", labels.includes("payment_approved: [\"Paiement validé\", \"Payment approved\", \"المصادقة على أداء\", \"Pago validado\"]"));
    check("reserve-fund alert: its amounts are written in the reader's format", read("artifacts/api-server/src/lib/notification-texts.ts").includes("balance|reserve|threshold)$/"));
    check("documents: an empty list says uploads are in the library and links to it", read("artifacts/mobile/app/documents.tsx").includes("t(\"noGeneratedDocumentsDescription\")") && read("artifacts/mobile/app/documents.tsx").includes("router.push(\"/bibliotheque\" as any)"));
    check("budget and marketplace moderation: no hard-coded « MAD » after an amount", !read("artifacts/mobile/app/budget-previsionnel.tsx").includes("+ \" MAD\"") && !read("artifacts/mobile/app/admin/marketplace.tsx").includes("locale)} MAD<"));
    const card = read("artifacts/mobile/features/statistics/components/SyndicateCard.tsx");
    check("national dashboard: condominium cards are translated (status, buildings, members, reg. no.)", card.includes("t(hc.labelKey)") && card.includes("t(\"buildingsLabel\")") && !card.includes("label: \"Immeubles\""));
    check("marketplace moderation: the category is translated, not the stored French value", read("artifacts/mobile/app/admin/marketplace.tsx").includes("label={t(categoryLabelKey(p.category))}"));
    check("terms: the read-to-accept hint is translated (the terms stay in French)", read("artifacts/mobile/app/cgu.tsx").includes("t(\"cguReadToAccept\")"));
    check("template editor: no French « en » in the placeholder", !read("artifacts/mobile/app/template-editor.tsx").includes("${label} en ${"));
    check("money format: an explicit « MAD » currency reads « د.م. » in Arabic (portfolio)", read("artifacts/mobile/hooks/useFormat.ts").includes("code === \"MAD\" && lang === \"ar\""));
    check("payments register: the server's French label is shown in the reader's language", read("artifacts/mobile/app/paiements.tsx").includes("localizeLedgerLabel(tx.label, lang)") && read("artifacts/mobile/lib/ledgerLabels.ts").includes("Appel de fonds (\\S+) — Reçu (\\S+)"));
    check("home: the revenue label no longer repeats the unit of its value", !read("artifacts/mobile/i18n/translations.ts").includes('en: "Revenue (MAD)"'));
    check("audit log: the restricted-access message is translated", !read("artifacts/mobile/app/journal-audit.tsx").includes(">Accès réservé aux administrateurs<") && read("artifacts/mobile/app/journal-audit.tsx").includes("t(\"accessRestricted\")"));
    const metro = read("artifacts/mobile/metro.config.js");
    check("metro: the API and scripts folders are left out of the file map, without regexp flags", metro.includes("EXCLUDED = [\"artifacts/api-server\", \"scripts\"]") && !/new RegExp([^)]*, "[gimsuy]+")/.test(metro));
  }

  // 2026-12-06 (night) — behaviour of the display-time translations (the functions are called, not searched for).
  {
    const det = await import("../../artifacts/mobile/lib/auditDetails.ts");
    const loc = (det.localizeAuditDetails ?? (det as any).default?.localizeAuditDetails) as (t: string, l: string) => string;
    check("audit details (behaviour): a candidacy reads in Arabic, names kept", loc("Candidature de Sara Tazi", "ar") === "ترشيح Sara Tazi");
    check("audit details (behaviour): a status code after the arrow is translated", loc("Sara Tazi → approved", "en") === "Sara Tazi → approved" && loc("Sara Tazi → approved", "ar") === "Sara Tazi → مقبول");
    check("audit details (behaviour): French and unknown text are left as stored", loc("Vote clôturé, résultats calculés", "fr") === "Vote clôturé, résultats calculés" && loc("texte libre", "ar") === "texte libre");
    check("audit details (behaviour): bank import and org-chart template in Arabic", loc("1 ligne(s) importée(s), 0 doublon(s) ignoré(s)", "ar") === "استيراد 1 سطر، تجاهل 0 مكرر" && loc("Modèle small — organes légaux seulement", "ar") === "نموذج صغير — الهيئات القانونية فقط");
    const led = await import("../../artifacts/mobile/lib/ledgerLabels.ts");
    const ll = (led.localizeLedgerLabel ?? (led as any).default?.localizeLedgerLabel) as (t: string, l: string) => string;
    check("ledger label (behaviour): call-for-funds receipt label in Spanish", ll("Appel de fonds 2025-Q4 — Reçu REC-2026-000074", "es") === "Llamada a fondos 2025-Q4 — Recibo REC-2026-000074");
    const lab = await import("../../artifacts/mobile/lib/auditLabels.ts");
    const al = (lab.auditActionLabel ?? (lab as any).default?.auditActionLabel) as (c: string, l: string) => string;
    check("audit action labels (behaviour): known code translated, unknown made readable", al("PAYMENT_SUBMITTED", "ar") === "التصريح بأداء" && al("ORG_TASK_UPDATED", "en") === "Org task updated");
  }

  const failed = checks.filter((c) => !c).length;
  console.log(`\n${checks.length - failed}/${checks.length} checks passed`);
  await pool.end();
  process.exit(failed ? 1 : 0);
}
main().catch(async (e) => { console.error(e); await pool.end().catch(() => {}); process.exit(1); });
