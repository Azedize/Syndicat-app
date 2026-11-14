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
import { readFileSync } from "node:fs";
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
  check("members: no French placeholder is stored as profession", !read("artifacts/mobile/app/(tabs)/members.tsx").includes("Non spécifié"));

  const failed = checks.filter((c) => !c).length;
  console.log(`\n${checks.length - failed}/${checks.length} checks passed`);
  await pool.end();
  process.exit(failed ? 1 : 0);
}
main().catch(async (e) => { console.error(e); await pool.end().catch(() => {}); process.exit(1); });
