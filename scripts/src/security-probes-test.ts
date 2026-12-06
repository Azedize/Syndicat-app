/**
 * Security probes against the isolated test API (written 2026-11-22):
 *   pnpm --filter @workspace/scripts run security-probes:test
 *
 * No token / forged token, cross-condominium access by id (read and write),
 * SQL injection in search, role change through the profile, secrets in API
 * answers, path traversal on files, oversized and malformed bodies.
 * Read-only: the only writes attempted are refused ones (verified unchanged).
 * Login rate limiting is not probed here: the test API runs the « test »
 * profile on purpose (see rate-limit-profile-test).
 */
import { pool } from "@workspace/db";

const BASE = (process.env.API_BASE_URL ?? "http://localhost:5056/api").replace(/\/$/, "");
if (!/syndycat_test/.test(process.env.DATABASE_URL ?? "")) throw new Error("security-probes: run it against the isolated test base.");
const checks: boolean[] = [];
const check = (name: string, ok: boolean, detail?: string) => {
  checks.push(ok);
  console.log(`${ok ? "PASS" : "FAIL"} ${name}${detail ? ` — ${detail}` : ""}`);
};
async function call(token: string | null, method: string, p: string, body?: unknown) {
  const r = await fetch(`${BASE}${p}`, {
    method,
    headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(body !== undefined ? { "Content-Type": "application/json" } : {}) },
    body: body === undefined ? undefined : typeof body === "string" ? body : JSON.stringify(body),
  });
  return { status: r.status, body: (await r.json().catch(() => null)) as any };
}
async function tokenOf(email: string) {
  const r = await call(null, "POST", "/auth/login", { email, password: "MizanTest#2026" });
  const t = r.body?.data?.token as string | undefined;
  if (!t) throw new Error(`login ${r.status}`);
  return t;
}
const one = async (sql: string, params: unknown[] = []) => ((await pool.unsafe(sql, params as any[])) as any[])[0];

async function main() {
  const member = await one(`SELECT email, syndicate_id FROM users WHERE role = 'member' AND status = 'active' AND email LIKE '%.seedgen.mizan.test' ORDER BY email LIMIT 1`);
  const sid = member.syndicate_id as string;
  const tok = await tokenOf(member.email);

  // 1. No token, forged tokens
  for (const p of ["/appels-de-fonds", "/members", "/claims", "/documents", "/users", "/audit", "/expenses"]) {
    const r = await call(null, "GET", p);
    check(`no token → 401 on ${p}`, r.status === 401, String(r.status));
  }
  const [h, pl, sig] = tok.split(".");
  const payload = JSON.parse(Buffer.from(pl, "base64url").toString());
  const elevated = Buffer.from(JSON.stringify({ ...payload, role: "super_admin" })).toString("base64url");
  check("payload changed to super_admin (signature kept) → 401", (await call([h, elevated, sig].join("."), "GET", "/users")).status === 401);
  const none = Buffer.from(JSON.stringify({ alg: "none", typ: "JWT" })).toString("base64url");
  check("alg=none token → 401", (await call([none, elevated, ""].join("."), "GET", "/users")).status === 401);

  // 2. Objects of another condominium, by id
  const other = {
    claim: (await one(`SELECT id FROM claims WHERE syndicate_id <> $1 LIMIT 1`, [sid]))?.id,
    document: (await one(`SELECT id FROM documents WHERE syndicate_id <> $1 LIMIT 1`, [sid]))?.id,
    election: (await one(`SELECT id FROM elections WHERE syndicate_id <> $1 LIMIT 1`, [sid]))?.id,
    expense: (await one(`SELECT id FROM expenses WHERE syndicate_id <> $1 LIMIT 1`, [sid]))?.id,
    building: (await one(`SELECT id FROM buildings WHERE syndicate_id <> $1 LIMIT 1`, [sid]))?.id,
    lot: (await one(`SELECT l.id FROM lots l JOIN buildings b ON b.id = l.building_id WHERE b.syndicate_id <> $1 LIMIT 1`, [sid]))?.id,
    appel: (await one(`SELECT a.id FROM appels_de_fonds a JOIN buildings b ON b.id = a.building_id WHERE b.syndicate_id <> $1 AND a.status NOT IN ('paid', 'cancelled') LIMIT 1`, [sid]))?.id,
  };
  const reads: [keyof typeof other, string, string?][] = [["claim", "/claims/"], ["document", "/documents/"], ["election", "/elections/"], ["expense", "/expenses/"], ["building", "/buildings/"], ["lot", "/lots/"], ["appel", "/appels-de-fonds/", "/receipt"]];
  for (const [k, base, suffix = ""] of reads) {
    if (!other[k]) { check(`another condominium's ${k} exists`, false); continue; }
    const r = await call(tok, "GET", base + other[k] + suffix);
    check(`another condominium's ${k} → refused`, [403, 404].includes(r.status), String(r.status));
  }
  if (other.claim) {
    const before = (await one(`SELECT count(*)::int AS n FROM claim_events WHERE claim_id = $1`, [other.claim])).n;
    const r = await call(tok, "POST", `/claims/${other.claim}/messages`, { body: "probe" });
    const after = (await one(`SELECT count(*)::int AS n FROM claim_events WHERE claim_id = $1`, [other.claim])).n;
    check("message on another condominium's claim → refused, nothing written", [403, 404].includes(r.status) && before === after, `${r.status} ${before}→${after}`);
  }
  if (other.appel) {
    const r = await call(tok, "PUT", `/appels-de-fonds/${other.appel}/pay`, { paymentMethod: "virement", amount: "1.00" });
    check("paying another condominium's call → refused", [402, 403, 404].includes(r.status), String(r.status));
  }

  // 3. Injection in search parameters
  const sa = await one(`SELECT email FROM users WHERE role = 'super_admin' AND status = 'active' AND email LIKE '%.seedgen.mizan.test' ORDER BY email LIMIT 1`);
  const saTok = await tokenOf(sa.email);
  const usersBefore = (await one(`SELECT count(*)::int AS n FROM users`)).n;
  for (const s of ["' OR 1=1--", "\"; DROP TABLE users;--", "%' UNION SELECT password_hash FROM users--"]) {
    const r = await call(saTok, "GET", `/users?limit=5&search=${encodeURIComponent(s)}`);
    const text = JSON.stringify(r.body ?? {});
    check(`search injection « ${s.slice(0, 16)} » → no error, no match, no hash`, r.status === 200 && r.body?.total === 0 && !/\$2[aby]\$/.test(text), `${r.status} ${r.body?.total}`);
  }
  check("users table unchanged after injection attempts", (await one(`SELECT count(*)::int AS n FROM users`)).n === usersBefore);

  // 4. Role / condominium through the profile
  const snap = async () => (await one(`SELECT role, syndicate_id, status FROM users WHERE email = $1`, [member.email]));
  const s0 = await snap();
  await call(tok, "PUT", "/profile", { role: "super_admin", syndicateId: null, status: "active" });
  const s1 = await snap();
  check("PUT /profile cannot change role, condominium or status", s0.role === s1.role && s0.syndicate_id === s1.syndicate_id && s0.status === s1.status, `${s0.role}→${s1.role}`);

  // 5. Secrets in answers
  const me = await call(tok, "GET", "/auth/me");
  check("/auth/me returns no password hash nor refresh token", me.status === 200 && !/passwordHash|password_hash|\$2[aby]\$|refreshToken/.test(JSON.stringify(me.body)));
  const list = await call(saTok, "GET", "/users?limit=50");
  check("/users returns no password hash", list.status === 200 && !/passwordHash|\$2[aby]\$/.test(JSON.stringify(list.body)));

  // 6. Path traversal on files
  for (const p of ["/storage/objects/..%2f..%2f.env", "/objects/..%2F..%2F.env", "/storage/objects/uploads/..%2f..%2f..%2fpackage.json"]) {
    const r = await fetch(`${BASE}${p}`, { headers: { Authorization: `Bearer ${tok}` } });
    const text = await r.text();
    check(`path traversal ${p} → no file`, r.status >= 400 && !/DATABASE_URL|"dependencies"/.test(text), String(r.status));
  }

  // 7. Oversized and malformed bodies are the client's error
  const big = await call(tok, "PUT", "/profile", JSON.stringify({ name: "x".repeat(3_000_000) }));
  check("3 MB body → 413", big.status === 413 && big.body?.code === "PAYLOAD_TOO_LARGE", String(big.status));
  const bad = await call(tok, "PUT", "/profile", "{bad json");
  check("malformed JSON → 400", bad.status === 400 && bad.body?.code === "INVALID_JSON", String(bad.status));

  const failed = checks.filter((c) => !c).length;
  console.log(`\n${checks.length - failed}/${checks.length} security probes passed`);
  await pool.end();
  process.exit(failed ? 1 : 0);
}
main().catch(async (e) => { console.error(e); await pool.end().catch(() => {}); process.exit(1); });
