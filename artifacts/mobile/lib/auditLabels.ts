/**
 * Readable labels for the audit trail. The server stores technical codes
 * (« PAYMENT_SUBMITTED », « payment_approved », « appel_de_fonds »), which the
 * activity screen displayed as is in every language (found on 6 December 2026).
 * Known codes are translated; an unknown code is still made readable
 * (« ORG_TASK_UPDATED » → « Org task updated ») instead of shown raw.
 */
type Lang = "fr" | "en" | "ar" | "es";
type Label = [fr: string, en: string, ar: string, es: string];
const IDX: Record<Lang, number> = { fr: 0, en: 1, ar: 2, es: 3 };

const ACTIONS: Record<string, Label> = {
  vote: ["Vote enregistré", "Vote cast", "تسجيل تصويت", "Voto emitido"],
  create: ["Création", "Created", "إنشاء", "Creación"],
  "acte.create": ["Acte créé", "Record created", "إنشاء محرر", "Acta creada"],
  update: ["Modification", "Updated", "تعديل", "Modificación"],
  update_status: ["Changement de statut", "Status changed", "تغيير الحالة", "Cambio de estado"],
  delete: ["Suppression", "Deleted", "حذف", "Eliminación"],
  login: ["Connexion", "Sign-in", "تسجيل الدخول", "Inicio de sesión"],
  payment_submitted: ["Paiement déclaré", "Payment declared", "التصريح بأداء", "Pago declarado"],
  payment_approved: ["Paiement validé", "Payment approved", "المصادقة على أداء", "Pago validado"],
  payment_rejected: ["Paiement refusé", "Payment rejected", "رفض أداء", "Pago rechazado"],
  document_uploaded: ["Document ajouté", "Document uploaded", "إضافة وثيقة", "Documento subido"],
  document_deleted: ["Document supprimé", "Document deleted", "حذف وثيقة", "Documento eliminado"],
  document_generated: ["Document généré", "Document generated", "إنشاء وثيقة", "Documento generado"],
  expense_submitted: ["Dépense soumise", "Expense submitted", "تقديم مصروف", "Gasto enviado"],
  expense_approved: ["Dépense approuvée", "Expense approved", "الموافقة على مصروف", "Gasto aprobado"],
  meeting_created: ["Réunion créée", "Meeting created", "إنشاء اجتماع", "Reunión creada"],
  confirm_attendance: ["Présence confirmée", "Attendance confirmed", "تأكيد الحضور", "Asistencia confirmada"],
  claim_created: ["Réclamation créée", "Claim created", "إنشاء شكاية", "Reclamación creada"],
  member_updated: ["Copropriétaire modifié", "Co-owner updated", "تعديل مالك مشترك", "Copropietario modificado"],
  submit_candidacy: ["Candidature déposée", "Candidacy submitted", "تقديم ترشيح", "Candidatura presentada"],
  validate_candidacy: ["Candidature validée", "Candidacy validated", "المصادقة على ترشيح", "Candidatura validada"],
  withdraw_candidacy: ["Candidature retirée", "Candidacy withdrawn", "سحب ترشيح", "Candidatura retirada"],
  transition_open_candidacy: ["Candidatures ouvertes", "Candidacies opened", "فتح الترشيحات", "Candidaturas abiertas"],
  transition_start_campaign: ["Campagne lancée", "Campaign started", "انطلاق الحملة", "Campaña iniciada"],
  transition_open_voting: ["Vote ouvert", "Voting opened", "فتح التصويت", "Votación abierta"],
  close_voting: ["Vote clôturé", "Voting closed", "إغلاق التصويت", "Votación cerrada"],
  publish_results: ["Résultats publiés", "Results published", "نشر النتائج", "Resultados publicados"],
  data_export: ["Export de données", "Data export", "تصدير البيانات", "Exportación de datos"],
  generate_appels: ["Appels de fonds générés", "Calls for funds generated", "إنشاء طلبات المساهمة", "Llamadas a fondos generadas"],
  appel_cancelled: ["Appel de fonds annulé", "Call for funds cancelled", "إلغاء طلب مساهمة", "Llamada a fondos anulada"],
  bank_statement_imported: ["Relevé bancaire importé", "Bank statement imported", "استيراد كشف بنكي", "Extracto bancario importado"],
  statement_line_flagged: ["Ligne de relevé signalée", "Statement line flagged", "الإشارة إلى سطر كشف", "Línea de extracto señalada"],
  reconciliation_matched: ["Rapprochement effectué", "Reconciliation matched", "إجراء مطابقة", "Conciliación realizada"],
  reconciliation_unmatched: ["Rapprochement annulé", "Reconciliation undone", "إلغاء مطابقة", "Conciliación anulada"],
  allocation_key_created: ["Clé de répartition créée", "Allocation key created", "إنشاء مفتاح توزيع", "Clave de reparto creada"],
  lots_imported: ["Lots importés", "Lots imported", "استيراد الحصص", "Lotes importados"],
  email_sent: ["E-mail envoyé", "Email sent", "إرسال بريد إلكتروني", "Correo enviado"],
  email_failed: ["Échec d'envoi d'e-mail", "Email failed", "فشل إرسال بريد إلكتروني", "Error de envío de correo"],
  email_changed: ["E-mail modifié", "Email changed", "تغيير البريد الإلكتروني", "Correo modificado"],
  condominium_status_changed: ["Statut de la copropriété modifié", "Condominium status changed", "تغيير حالة الملكية المشتركة", "Estado de la comunidad modificado"],
  org_structure_created: ["Organigramme créé", "Org chart created", "إنشاء الهيكل التنظيمي", "Organigrama creado"],
  org_structure_activated: ["Organigramme activé", "Org chart activated", "تفعيل الهيكل التنظيمي", "Organigrama activado"],
  org_member_assigned: ["Membre affecté", "Member assigned", "تعيين عضو", "Miembro asignado"],
  mandate_resignation: ["Démission d'un mandat", "Mandate resignation", "استقالة من مهمة", "Renuncia a un mandato"],
  resign_mandate: ["Démission d'un mandat", "Mandate resignation", "استقالة من مهمة", "Renuncia a un mandato"],
};

const ENTITIES: Record<string, Label> = {
  election: ["Élection", "Election", "انتخاب", "Elección"],
  user: ["Compte", "Account", "حساب", "Cuenta"],
  document: ["Document", "Document", "وثيقة", "Documento"],
  appel_de_fonds: ["Appel de fonds", "Call for funds", "طلب المساهمة", "Llamada a fondos"],
  appels_de_fonds: ["Appel de fonds", "Call for funds", "طلب المساهمة", "Llamada a fondos"],
  meeting: ["Réunion", "Meeting", "اجتماع", "Reunión"],
  expense: ["Dépense", "Expense", "مصروف", "Gasto"],
  expense_justification: ["Justificatif de dépense", "Expense proof", "مبرر مصروف", "Justificante de gasto"],
  expense_justification_vote: ["Avis sur une dépense", "Expense opinion", "رأي في مصروف", "Opinión sobre un gasto"],
  claim: ["Réclamation", "Claim", "شكاية", "Reclamación"],
  member: ["Copropriétaire", "Co-owner", "مالك مشترك", "Copropietario"],
  budget: ["Budget", "Budget", "ميزانية", "Presupuesto"],
  mandate_resignation: ["Démission", "Resignation", "استقالة", "Renuncia"],
  org_structure: ["Organigramme", "Org chart", "الهيكل التنظيمي", "Organigrama"],
  org_component: ["Organe", "Body", "هيئة", "Órgano"],
  org_assignment: ["Affectation", "Assignment", "تعيين", "Asignación"],
  org_task: ["Tâche", "Task", "مهمة", "Tarea"],
  org_position: ["Poste", "Position", "منصب", "Puesto"],
  bank_statement_line: ["Ligne de relevé", "Statement line", "سطر كشف", "Línea de extracto"],
  treasury_account: ["Compte de trésorerie", "Treasury account", "حساب الخزينة", "Cuenta de tesorería"],
  building: ["Immeuble", "Building", "عمارة", "Edificio"],
  syndicate: ["Copropriété", "Condominium", "ملكية مشتركة", "Comunidad"],
  allocation_key: ["Clé de répartition", "Allocation key", "مفتاح التوزيع", "Clave de reparto"],
  allocation: ["Répartition", "Allocation", "توزيع", "Reparto"],
  email: ["E-mail", "Email", "بريد إلكتروني", "Correo"],
  acte_administratif: ["Acte", "Record", "محرر", "Acta"],
  product_moderation: ["Modération", "Moderation", "إشراف", "Moderación"],
  products: ["Annonce", "Listing", "إعلان", "Anuncio"],
  conseil_syndical: ["Conseil syndical", "Board", "مجلس الاتحاد", "Junta"],
  delivery_note: ["Bon de livraison", "Delivery note", "وصل التسليم", "Albarán"],
  subscription: ["Abonnement", "Subscription", "اشتراك", "Suscripción"],
  announcement: ["Annonce", "Announcement", "إعلان", "Anuncio"],
  prestataire: ["Prestataire", "Contractor", "مقدم خدمة", "Proveedor"],
  invoice: ["Facture", "Invoice", "فاتورة", "Factura"],
  lot: ["Lot", "Unit", "حصة", "Lote"],
  travaux: ["Travaux", "Works", "أشغال", "Obras"],
};

const SYSTEM: Label = ["Système", "System", "النظام", "Sistema"];

const pick = (label: Label, lang: string) => label[IDX[(lang as Lang)] ?? 0] ?? label[0];

/** « ORG_TASK_UPDATED » → « Org task updated » for codes without a translation. */
export const humanizeCode = (code: string): string => {
  const words = code.replace(/[._-]+/g, " ").trim().toLowerCase();
  return words ? words[0].toUpperCase() + words.slice(1) : code;
};

export const auditActionLabel = (code: string, lang: string): string => {
  const known = ACTIONS[(code ?? "").toLowerCase()];
  return known ? pick(known, lang) : humanizeCode(code ?? "");
};

export const auditEntityLabel = (code: string, lang: string): string => {
  const known = ENTITIES[(code ?? "").toLowerCase()];
  return known ? pick(known, lang) : humanizeCode(code ?? "");
};

export const systemActorLabel = (lang: string): string => pick(SYSTEM, lang);
