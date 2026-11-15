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
  check("meetings: the next meeting is the soonest one", /const upcoming = meetings\s*\.filter\(\(m\) => m\.status === "scheduled"\)\s*\.sort\(/.test(meetings));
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

  const failed = checks.filter((c) => !c).length;
  console.log(`\n${checks.length - failed}/${checks.length} checks passed`);
  await pool.end();
  process.exit(failed ? 1 : 0);
}
main().catch(async (e) => { console.error(e); await pool.end().catch(() => {}); process.exit(1); });
