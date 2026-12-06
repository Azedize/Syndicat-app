/**
 * The server writes the details of an audit entry as French text
 * (« Candidature de Sara Tazi », « Vote clôturé, résultats calculés »). Both
 * audit screens showed it as is in every language (found on 6 December 2026).
 * The most frequent forms are rewritten for display in the reader's language;
 * names, titles and numbers inside are kept. Any other text is shown as stored,
 * and the stored value is never changed.
 */
type Lang = "fr" | "en" | "ar" | "es";
type Four = [fr: string, en: string, ar: string, es: string];
const IDX: Record<Lang, number> = { fr: 0, en: 1, ar: 2, es: 3 };

const STATUS: Record<string, Four> = {
  approved: ["approuvée", "approved", "مقبول", "aprobada"],
  rejected: ["refusée", "rejected", "مرفوض", "rechazada"],
  pending: ["en attente", "pending", "قيد الانتظار", "pendiente"],
  withdrawn: ["retirée", "withdrawn", "مسحوب", "retirada"],
};
const OPINION: Record<string, Four> = {
  for: ["pour", "for", "مع", "a favor"],
  against: ["contre", "against", "ضد", "en contra"],
  abstain: ["abstention", "abstain", "امتناع", "abstención"],
};

// Size of the org-chart template chosen at creation (org.routes.ts).
const ORG_TEMPLATE: Record<string, Four> = {
  small: ["petit", "small", "صغير", "pequeño"],
  medium: ["moyen", "medium", "متوسط", "mediano"],
  large: ["grand", "large", "كبير", "grande"],
  custom: ["personnalisé", "custom", "مخصص", "personalizado"],
};

type Rule = { re: RegExp; out: (m: RegExpExecArray, l: number) => string };
const word = (map: Record<string, Four>, key: string, l: number) => map[key]?.[l] ?? key;

const RULES: Rule[] = [
  { re: /^Généré par seedgen$/, out: (_m, l) => (["Généré par seedgen", "Generated demo data", "بيانات تجريبية مولدة", "Datos de demostración generados"] as Four)[l] },
  { re: /^Vote enregistré \(bulletin anonyme\)$/, out: (_m, l) => (["Vote enregistré (bulletin anonyme)", "Vote recorded (secret ballot)", "تم تسجيل التصويت (اقتراع سري)", "Voto registrado (voto secreto)"] as Four)[l] },
  { re: /^Vote clôturé, résultats calculés$/, out: (_m, l) => (["Vote clôturé, résultats calculés", "Voting closed, results computed", "أُغلق التصويت وحُسبت النتائج", "Votación cerrada, resultados calculados"] as Four)[l] },
  { re: /^Export des données personnelles \(droit d'accès, loi (\S+)\)$/, out: (m, l) => [`Export des données personnelles (droit d'accès, loi ${m[1]})`, `Personal data export (right of access, law ${m[1]})`, `تصدير البيانات الشخصية (حق الاطلاع، القانون ${m[1]})`, `Exportación de datos personales (derecho de acceso, ley ${m[1]})`][l] },
  { re: /^(\d+) ligne\(s\) importée\(s\), (\d+) doublon\(s\) ignoré\(s\)$/, out: (m, l) => [`${m[1]} ligne(s) importée(s), ${m[2]} doublon(s) ignoré(s)`, `${m[1]} line(s) imported, ${m[2]} duplicate(s) skipped`, `استيراد ${m[1]} سطر، تجاهل ${m[2]} مكرر`, `${m[1]} línea(s) importada(s), ${m[2]} duplicado(s) omitido(s)`][l] },
  { re: /^Modèle (small|medium|large|custom) — organes légaux seulement$/, out: (m, l) => [`Modèle ${word(ORG_TEMPLATE, m[1], l)} — organes légaux seulement`, `${word(ORG_TEMPLATE, m[1], l)} template — legal bodies only`, `نموذج ${word(ORG_TEMPLATE, m[1], l)} — الهيئات القانونية فقط`, `Plantilla ${word(ORG_TEMPLATE, m[1], l)} — solo órganos legales`][l] },
  { re: /^Candidature de (.+)$/, out: (m, l) => [`Candidature de ${m[1]}`, `Candidacy of ${m[1]}`, `ترشيح ${m[1]}`, `Candidatura de ${m[1]}`][l] },
  { re: /^(.+) → (approved|rejected|pending|withdrawn)$/, out: (m, l) => `${m[1]} → ${word(STATUS, m[2], l)}` },
  { re: /^Budget (\d{4}) créé pour immeuble (\S+)$/, out: (m, l) => [`Budget ${m[1]} créé pour immeuble ${m[2]}`, `Budget ${m[1]} created for building ${m[2]}`, `إنشاء ميزانية ${m[1]} للعمارة ${m[2]}`, `Presupuesto ${m[1]} creado para el edificio ${m[2]}`][l] },
  { re: /^Budget mis à jour: (.+)$/, out: (m, l) => [`Budget mis à jour: ${m[1]}`, `Budget updated: ${m[1]}`, `تحديث الميزانية: ${m[1]}`, `Presupuesto actualizado: ${m[1]}`][l] },
  { re: /^(\d+) appels générés pour période (\S+)$/, out: (m, l) => [`${m[1]} appels générés pour période ${m[2]}`, `${m[1]} calls for funds generated for ${m[2]}`, `إنشاء ${m[1]} طلب مساهمة للفترة ${m[2]}`, `${m[1]} llamadas a fondos generadas para ${m[2]}`][l] },
  { re: /^Résultats publiés \(élu\(s\)\), (\d+) mandat\(s\) créé\(s\)$/, out: (m, l) => [`Résultats publiés (élu(s)), ${m[1]} mandat(s) créé(s)`, `Results published (elected), ${m[1]} mandate(s) created`, `نُشرت النتائج (منتخَب)، إنشاء ${m[1]} مهمة`, `Resultados publicados (electos), ${m[1]} mandato(s) creado(s)`][l] },
  { re: /^Immeuble créé: (.+)$/, out: (m, l) => [`Immeuble créé: ${m[1]}`, `Building created: ${m[1]}`, `إنشاء عمارة: ${m[1]}`, `Edificio creado: ${m[1]}`][l] },
  { re: /^Élection créée: (.+)$/, out: (m, l) => [`Élection créée: ${m[1]}`, `Election created: ${m[1]}`, `إنشاء انتخاب: ${m[1]}`, `Elección creada: ${m[1]}`][l] },
  { re: /^Créé: (.+)$/, out: (m, l) => [`Créé: ${m[1]}`, `Created: ${m[1]}`, `تم الإنشاء: ${m[1]}`, `Creado: ${m[1]}`][l] },
  { re: /^Avis : (for|against|abstain)$/, out: (m, l) => [`Avis : ${word(OPINION, m[1], l)}`, `Opinion: ${word(OPINION, m[1], l)}`, `الرأي: ${word(OPINION, m[1], l)}`, `Opinión: ${word(OPINION, m[1], l)}`][l] },
  { re: /^Avis modifié : (for|against|abstain) → (for|against|abstain)$/, out: (m, l) => [`Avis modifié : ${word(OPINION, m[1], l)} → ${word(OPINION, m[2], l)}`, `Opinion changed: ${word(OPINION, m[1], l)} → ${word(OPINION, m[2], l)}`, `تغيير الرأي: ${word(OPINION, m[1], l)} ← ${word(OPINION, m[2], l)}`, `Opinión modificada: ${word(OPINION, m[1], l)} → ${word(OPINION, m[2], l)}`][l] },
  { re: /^Titre: (.+), Catégorie: (\S+) — suppression logique$/, out: (m, l) => [`Titre: ${m[1]}, Catégorie: ${m[2]} — suppression logique`, `Title: ${m[1]}, category: ${m[2]} — moved to the bin`, `العنوان: ${m[1]}، الفئة: ${m[2]} — نُقل إلى سلة المحذوفات`, `Título: ${m[1]}, categoría: ${m[2]} — movido a la papelera`][l] },
  { re: /^Titre: (.+) — restauré depuis la corbeille$/, out: (m, l) => [`Titre: ${m[1]} — restauré depuis la corbeille`, `Title: ${m[1]} — restored from the bin`, `العنوان: ${m[1]} — استُعيد من سلة المحذوفات`, `Título: ${m[1]} — restaurado de la papelera`][l] },
  { re: /^Titre: (.+) — suppression permanente \(purge\)$/, out: (m, l) => [`Titre: ${m[1]} — suppression permanente (purge)`, `Title: ${m[1]} — permanently deleted`, `العنوان: ${m[1]} — حُذف نهائيًا`, `Título: ${m[1]} — eliminado definitivamente`][l] },
  { re: /^Titre: (.+), Modèle: (\S+), Réf: (\S+), Catégorie: (\S+), Langue: (\S+)$/, out: (m, l) => [`Titre: ${m[1]}, Modèle: ${m[2]}, Réf: ${m[3]}, Catégorie: ${m[4]}, Langue: ${m[5]}`, `Title: ${m[1]}, template: ${m[2]}, ref: ${m[3]}, category: ${m[4]}, language: ${m[5]}`, `العنوان: ${m[1]}، النموذج: ${m[2]}، المرجع: ${m[3]}، الفئة: ${m[4]}، اللغة: ${m[5]}`, `Título: ${m[1]}, plantilla: ${m[2]}, ref.: ${m[3]}, categoría: ${m[4]}, idioma: ${m[5]}`][l] },
];

export function localizeAuditDetails(text: string | null | undefined, lang: string): string {
  const value = (text ?? "").trim();
  const l = IDX[lang as Lang];
  if (!value || l === undefined || l === 0) return text ?? "";
  for (const rule of RULES) {
    const m = rule.re.exec(value);
    if (m) return rule.out(m, l);
  }
  return text ?? "";
}
