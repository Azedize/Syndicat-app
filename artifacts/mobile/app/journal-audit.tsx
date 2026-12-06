import { Feather } from "@/components/ui/Feather";
import * as Haptics from "expo-haptics";
import { router } from "expo-router";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Platform,
  RefreshControl,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import RoleGuard from "@/components/RoleGuard";
import { apiRequest } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { useData } from "@/context/DataContext";
import { useLanguage, type LangCode } from "@/context/LanguageContext";
import { useBreakpoints } from "@/hooks/useBreakpoints";
import { useColors } from "@/hooks/useColors";
import { ErrorState, LoadingState } from "@/components/DataState";

import { formatDay } from "@/lib/formatDay";
import { localizeAuditDetails } from "@/lib/auditDetails";
import { auditEntityLabel } from "@/lib/auditLabels";
interface AuditLog {
  id: string;
  userId: string;
  userName: string;
  syndicateId?: string;
  action: string;
  entity: string;
  entityId?: string;
  details?: string;
  createdAt: string;
}

const ACTION_CONFIG: Record<string, { color: string; icon: keyof typeof Feather.glyphMap }> = {
  vote: { color: "#C98511", icon: "check-square" },
  pay_cotisation: { color: "#13976C", icon: "credit-card" },
  approve_member: { color: "#13976C", icon: "user-check" },
  reject_member: { color: "#C8323C", icon: "user-x" },
  create_election: { color: "#5A4AD6", icon: "layers" },
  add_member: { color: "#5A4AD6", icon: "user-plus" },
  add_transaction: { color: "#13976C", icon: "dollar-sign" },
  validate_product: { color: "#13976C", icon: "package" },
  resolve_ticket: { color: "#5A4AD6", icon: "check-circle" },
  login: { color: "#5A4AD6", icon: "log-in" },
};

function getActionConfig(action: string) {
  return ACTION_CONFIG[action.toLowerCase()] ?? { color: "#6A6680", icon: "activity" as const };
}

const ACTION_LABELS: Record<string, Record<LangCode, string>> = {
  payment_submitted: { fr: "Paiement déclaré", en: "Payment declared", ar: "تم التصريح بأداء", es: "Pago declarado" },
  payment_approved: { fr: "Paiement validé", en: "Payment validated", ar: "تم التحقق من الأداء", es: "Pago validado" },
  payment_rejected: { fr: "Paiement rejeté", en: "Payment rejected", ar: "تم رفض الأداء", es: "Pago rechazado" },
  claim_created: { fr: "Réclamation déposée", en: "Complaint submitted", ar: "تم إيداع شكاية", es: "Reclamación presentada" },
  meeting_created: { fr: "Réunion créée", en: "Meeting created", ar: "تم إنشاء اجتماع", es: "Reunión creada" },
  document_uploaded: { fr: "Document ajouté", en: "Document added", ar: "تمت إضافة وثيقة", es: "Documento añadido" },
  member_updated: { fr: "Membre modifié", en: "Member updated", ar: "تم تعديل العضو", es: "Miembro modificado" },
  expense_approved: { fr: "Dépense approuvée", en: "Expense approved", ar: "تمت الموافقة على مصروف", es: "Gasto aprobado" },
  create: { fr: "Création", en: "Created", ar: "إنشاء", es: "Creación" },
  update: { fr: "Modification", en: "Updated", ar: "تعديل", es: "Modificación" },
  data_export: { fr: "Export de données", en: "Data export", ar: "تصدير البيانات", es: "Exportación de datos" },
  submit_candidacy: { fr: "Candidature déposée", en: "Candidacy submitted", ar: "تم إيداع ترشيح", es: "Candidatura presentada" },
  validate_candidacy: { fr: "Candidature validée", en: "Candidacy validated", ar: "تم التحقق من الترشيح", es: "Candidatura validada" },
  withdraw_candidacy: { fr: "Candidature retirée", en: "Candidacy withdrawn", ar: "تم سحب الترشيح", es: "Candidatura retirada" },
  transition_open_candidacy: { fr: "Candidatures ouvertes", en: "Candidacies opened", ar: "فتح باب الترشيح", es: "Candidaturas abiertas" },
  transition_start_campaign: { fr: "Campagne ouverte", en: "Campaign started", ar: "انطلاق الحملة", es: "Campaña iniciada" },
  transition_open_voting: { fr: "Vote ouvert", en: "Voting opened", ar: "فتح التصويت", es: "Votación abierta" },
  close_voting: { fr: "Vote clos", en: "Voting closed", ar: "إغلاق التصويت", es: "Votación cerrada" },
  publish_results: { fr: "Résultats publiés", en: "Results published", ar: "نشر النتائج", es: "Resultados publicados" },
  generate_appels: { fr: "Appels de fonds générés", en: "Calls for funds generated", ar: "إصدار طلبات المساهمة", es: "Derramas generadas" },
  lots_imported: { fr: "Lots importés", en: "Lots imported", ar: "استيراد الوحدات", es: "Lotes importados" },
  email_sent: { fr: "E-mail envoyé", en: "E-mail sent", ar: "تم إرسال بريد", es: "Correo enviado" },
  email_failed: { fr: "E-mail non envoyé", en: "E-mail not sent", ar: "تعذر إرسال البريد", es: "Correo no enviado" },
  condominium_status_changed: { fr: "Statut de la copropriété modifié", en: "Condominium status changed", ar: "تم تغيير وضعية الملكية المشتركة", es: "Estado de la comunidad modificado" },
  account_deleted: { fr: "Compte supprimé", en: "Account deleted", ar: "تم حذف الحساب", es: "Cuenta eliminada" },
  vote: { fr: "Vote enregistré", en: "Vote recorded", ar: "تم تسجيل التصويت", es: "Voto registrado" },
  pay_cotisation: { fr: "Cotisation payée", en: "Contribution paid", ar: "تم دفع الاشتراك", es: "Cuota pagada" },
  approve_member: { fr: "Membre approuvé", en: "Member approved", ar: "تمت الموافقة على العضو", es: "Miembro aprobado" },
  reject_member: { fr: "Membre rejeté", en: "Member rejected", ar: "تم رفض العضو", es: "Miembro rechazado" },
  create_election: { fr: "Élection créée", en: "Election created", ar: "تم إنشاء الانتخابات", es: "Elección creada" },
  add_member: { fr: "Membre ajouté", en: "Member added", ar: "تمت إضافة العضو", es: "Miembro añadido" },
  add_transaction: { fr: "Transaction ajoutée", en: "Transaction added", ar: "تمت إضافة المعاملة", es: "Transacción añadida" },
  validate_product: { fr: "Produit validé", en: "Product approved", ar: "تم اعتماد المنتج", es: "Producto validado" },
  resolve_ticket: { fr: "Ticket résolu", en: "Ticket resolved", ar: "تم حل التذكرة", es: "Ticket resuelto" },
  login: { fr: "Connexion", en: "Login", ar: "تسجيل الدخول", es: "Inicio de sesión" },
  update_status: { fr: "Statut du compte modifié", en: "Account status changed", ar: "تم تغيير حالة الحساب", es: "Estado de la cuenta modificado" },
  update_role: { fr: "Rôle modifié", en: "Role changed", ar: "تم تغيير الدور", es: "Rol modificado" },
  "acte.create": { fr: "Acte créé", en: "Act created", ar: "تم إنشاء عقد", es: "Acta creada" },
  "acte.update": { fr: "Acte modifié", en: "Act updated", ar: "تم تعديل العقد", es: "Acta modificada" },
  "acte.delete": { fr: "Acte supprimé", en: "Act deleted", ar: "تم حذف العقد", es: "Acta eliminada" },
  allocation_key_created: { fr: "Clé de répartition créée", en: "Allocation key created", ar: "تم إنشاء مفتاح التوزيع", es: "Clave de reparto creada" },
  allocation_key_version_created: { fr: "Clé de répartition révisée", en: "Allocation key revised", ar: "تمت مراجعة مفتاح التوزيع", es: "Clave de reparto revisada" },
  confirm_attendance: { fr: "Présence confirmée", en: "Attendance confirmed", ar: "تم تأكيد الحضور", es: "Asistencia confirmada" },
  document_generated: { fr: "Document généré", en: "Document generated", ar: "تم إنشاء وثيقة", es: "Documento generado" },
  email_changed: { fr: "E-mail modifié", en: "E-mail changed", ar: "تم تغيير البريد", es: "Correo modificado" },
  resign_mandate: { fr: "Démission d'un mandat", en: "Mandate resignation", ar: "استقالة من مهمة", es: "Dimisión de un mandato" },
  mandate_resignation: { fr: "Démission d'un mandat", en: "Mandate resignation", ar: "استقالة من مهمة", es: "Dimisión de un mandato" },
  bank_statement_imported: { fr: "Relevé bancaire importé", en: "Bank statement imported", ar: "تم استيراد كشف بنكي", es: "Extracto bancario importado" },
  expense_rejected: { fr: "Dépense refusée", en: "Expense rejected", ar: "تم رفض مصروف", es: "Gasto rechazado" },
  lot_created: { fr: "Lot créé", en: "Lot created", ar: "تم إنشاء وحدة", es: "Lote creado" },
  lot_tenancy_started: { fr: "Locataire installé", en: "Tenant moved in", ar: "تم تسجيل مكترٍ", es: "Inquilino instalado" },
  schedule_new_ballot: { fr: "Nouveau tour programmé", en: "New round scheduled", ar: "تمت برمجة دورة جديدة", es: "Nueva vuelta programada" },
  transition_reopen_round: { fr: "Tour rouvert", en: "Round reopened", ar: "تمت إعادة فتح الدورة", es: "Vuelta reabierta" },
  org_structure_created: { fr: "Organigramme créé", en: "Organisation chart created", ar: "تم إنشاء الهيكل التنظيمي", es: "Organigrama creado" },
  org_structure_activated: { fr: "Organigramme activé", en: "Organisation chart activated", ar: "تم تفعيل الهيكل التنظيمي", es: "Organigrama activado" },
  org_member_assigned: { fr: "Membre affecté", en: "Member assigned", ar: "تم تعيين عضو", es: "Miembro asignado" },
  org_member_replaced: { fr: "Membre remplacé", en: "Member replaced", ar: "تم تعويض عضو", es: "Miembro sustituido" },
  org_task_created: { fr: "Tâche créée", en: "Task created", ar: "تم إنشاء مهمة", es: "Tarea creada" },
  org_task_updated: { fr: "Tâche modifiée", en: "Task updated", ar: "تم تعديل مهمة", es: "Tarea modificada" },
  approve: { fr: "Approbation", en: "Approval", ar: "موافقة", es: "Aprobación" },
  validate: { fr: "Validation", en: "Validation", ar: "مصادقة", es: "Validación" },
  pay: { fr: "Paiement", en: "Payment", ar: "أداء", es: "Pago" },
  view: { fr: "Consultation", en: "Viewed", ar: "اطلاع", es: "Consulta" },
};

const ENTITY_LABELS: Record<string, Record<LangCode, string>> = {
  user: { fr: "compte", en: "account", ar: "حساب", es: "cuenta" },
  subscription: { fr: "abonnement", en: "subscription", ar: "اشتراك", es: "suscripción" },
  subscription_payment: { fr: "paiement d'abonnement", en: "subscription payment", ar: "دفع الاشتراك", es: "pago de suscripción" },
  member: { fr: "membre", en: "member", ar: "عضو", es: "miembro" },
  meeting: { fr: "réunion", en: "meeting", ar: "اجتماع", es: "reunión" },
  document: { fr: "document", en: "document", ar: "وثيقة", es: "documento" },
  expense: { fr: "dépense", en: "expense", ar: "مصروف", es: "gasto" },
  appel_de_fonds: { fr: "appel de fonds", en: "call for funds", ar: "طلب مساهمة", es: "derrama" },
  appels_de_fonds: { fr: "appel de fonds", en: "call for funds", ar: "طلب مساهمة", es: "derrama" },
  claim: { fr: "réclamation", en: "complaint", ar: "شكاية", es: "reclamación" },
  election: { fr: "élection", en: "election", ar: "انتخابات", es: "elección" },
  allocation_key: { fr: "clé de répartition", en: "allocation key", ar: "مفتاح التوزيع", es: "clave de reparto" },
  budget: { fr: "budget", en: "budget", ar: "ميزانية", es: "presupuesto" },
  building: { fr: "immeuble", en: "building", ar: "عمارة", es: "edificio" },
  lot: { fr: "lot", en: "lot", ar: "وحدة", es: "lote" },
  syndicate: { fr: "copropriété", en: "condominium", ar: "إقامة", es: "comunidad" },
  acte_administratif: { fr: "acte administratif", en: "administrative act", ar: "عقد إداري", es: "acta administrativa" },
  announcement: { fr: "annonce", en: "announcement", ar: "إعلان", es: "anuncio" },
  email: { fr: "e-mail", en: "e-mail", ar: "بريد", es: "correo" },
  travaux: { fr: "travaux", en: "works", ar: "أشغال", es: "obras" },
  conseil_syndical: { fr: "conseil syndical", en: "board", ar: "المجلس النقابي", es: "consejo" },
  mandate_resignation: { fr: "démission", en: "resignation", ar: "استقالة", es: "dimisión" },
  treasury_account: { fr: "compte de trésorerie", en: "treasury account", ar: "حساب الخزينة", es: "cuenta de tesorería" },
  bank_statement_line: { fr: "relevé bancaire", en: "bank statement", ar: "كشف بنكي", es: "extracto bancario" },
  delivery_note: { fr: "bon de livraison", en: "delivery note", ar: "وصل التسليم", es: "albarán" },
  product_moderation: { fr: "modération", en: "moderation", ar: "إشراف", es: "moderación" },
  products: { fr: "produit", en: "product", ar: "منتج", es: "producto" },
  expense_justification: { fr: "justificatif", en: "receipt", ar: "مبرر", es: "justificante" },
  expense_justification_vote: { fr: "vote sur justificatif", en: "receipt vote", ar: "تصويت على مبرر", es: "voto sobre justificante" },
};

// Values written as is in the details of a role or status change.
const VALUE_LABELS: Record<string, Record<LangCode, string>> = {
  super_admin: { fr: "Super admin", en: "Super admin", ar: "مشرف عام", es: "Superadministrador" },
  syndicate_admin: { fr: "Syndic", en: "Property manager", ar: "السانديك", es: "Administrador" },
  member: { fr: "Copropriétaire", en: "Co-owner", ar: "مالك مشترك", es: "Copropietario" },
  tenant: { fr: "Locataire", en: "Tenant", ar: "مكترٍ", es: "Inquilino" },
  active: { fr: "Actif", en: "Active", ar: "نشط", es: "Activo" },
  inactive: { fr: "Inactif", en: "Inactive", ar: "غير نشط", es: "Inactivo" },
  suspended: { fr: "Suspendu", en: "Suspended", ar: "موقوف", es: "Suspendido" },
  pending: { fr: "En attente", en: "Pending", ar: "قيد الانتظار", es: "Pendiente" },
  cancelled: { fr: "Résilié", en: "Cancelled", ar: "ملغى", es: "Cancelada" },
};

const humanize = (code: string) => {
  const t = code.replace(/[._]/g, " ").trim().toLowerCase();
  return t.charAt(0).toUpperCase() + t.slice(1);
};
// Entities missing here (org chart, bank lines…) showed « org structure »: fall back on the shared list.
const entityLabel = (entity: string, lang: LangCode) => ENTITY_LABELS[entity]?.[lang] ?? auditEntityLabel(entity, lang);

// Entity types as the API writes them in the log.
const ENTITY_FILTERS: Array<{ key: string; labelKey: string; entities: string[] }> = [
  { key: "all", labelKey: "auditEntityAll", entities: [] },
  { key: "election", labelKey: "auditEntityElection", entities: ["election", "conseil_syndical"] },
  { key: "member", labelKey: "auditEntityMember", entities: ["member", "user", "mandate_resignation"] },
  { key: "payment", labelKey: "auditEntityPayment", entities: ["appel_de_fonds", "appels_de_fonds", "expense", "expense_justification", "expense_justification_vote", "treasury_account", "bank_statement_line", "budget"] },
  { key: "meeting", labelKey: "auditEntityMeeting", entities: ["meeting"] },
  { key: "document", labelKey: "auditEntityDocument", entities: ["document", "acte_administratif"] },
  { key: "work", labelKey: "auditEntityWork", entities: ["travaux", "claim"] },
];

const AUDIT_TEXT: Record<string, Record<LangCode, string>> = {
  entries: { fr: "entrée(s)", en: "entry", ar: "سجل", es: "entrada(s)" },
  entriesPlural: { fr: "entrée(s)", en: "entries", ar: "سجلات", es: "entradas" },
  entryOne: { fr: "1 entrée", en: "1 entry", ar: "سجل واحد", es: "1 entrada" },
  entryMany: { fr: "{n} entrées", en: "{n} entries", ar: "{n} سجل", es: "{n} entradas" },
  loadingTitle: { fr: "Chargement du journal d’audit", en: "Loading audit log", ar: "جارٍ تحميل سجل التدقيق", es: "Cargando registro de auditoría" },
  loadingDescription: { fr: "Nous préparons l’historique des actions autorisées.", en: "We are preparing the history of authorized actions.", ar: "نحن نجهز سجل الإجراءات المصرح بها.", es: "Estamos preparando el historial de acciones autorizadas." },
  loadingError: { fr: "Impossible de charger le journal d’audit", en: "Unable to load the audit log", ar: "تعذر تحميل سجل التدقيق", es: "No se puede cargar el registro de auditoría" },
  errorDescription: { fr: "Le journal n’est pas disponible pour le moment. Vérifiez votre connexion puis réessayez.", en: "The audit log is unavailable right now. Check your connection and try again.", ar: "سجل التدقيق غير متاح حالياً. تحقق من الاتصال ثم أعد المحاولة.", es: "El registro de auditoría no está disponible. Compruebe su conexión e inténtelo de nuevo." },
  emptyTitle: { fr: "Aucune entrée", en: "No entries", ar: "لا توجد سجلات", es: "Sin entradas" },
  retry: { fr: "Réessayer", en: "Retry", ar: "إعادة المحاولة", es: "Reintentar" },
  syndicate: { fr: "Syndicat", en: "Syndicate", ar: "النقابة", es: "Sindicato" },
};

function formatDate(iso: string, lang: LangCode) {
  const d = new Date(iso);
  const locale = { fr: "fr-FR", en: "en-GB", ar: "ar-MA", es: "es-ES" }[lang];
  return d.toLocaleDateString(locale, { day: "2-digit", month: "short", year: "numeric" }) +
    " " + d.toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" });
}

function actionLabel(action: string, lang: LangCode) {
  return ACTION_LABELS[action.toLowerCase()]?.[lang] ?? humanize(action);
}

export default function JournalAuditScreen() {
  return (
    <RoleGuard allow={["super_admin", "syndicate_admin"]}>
      <JournalAuditScreenInner />
    </RoleGuard>
  );
}

function JournalAuditScreenInner() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const { lang, t } = useLanguage();
  const { isWide } = useBreakpoints();
  const topPad = isWide ? 0 : (Platform.OS === "web" ? 67 : insets.top);

  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [entityFilter, setEntityFilter] = useState("all");
  const [loadError, setLoadError] = useState(false);

  // 5 000+ entries on the platform, 50 per page: the list grows as it is scrolled, and a
  // filter asks the server rather than sorting the page already loaded.
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [loadingMore, setLoadingMore] = useState(false);
  const { syndicates } = useData();
  const syndicateName = useMemo(() => new Map(syndicates.map((sy) => [sy.id, sy.name])), [syndicates]);
  const pathFor = useCallback((p: number) => {
    const f = ENTITY_FILTERS.find((x) => x.key === entityFilter);
    return `/audit?page=${p}&limit=50${f && f.entities.length ? `&entity=${encodeURIComponent(f.entities.join(","))}` : ""}`;
  }, [entityFilter]);

  const fetchLogs = useCallback(async () => {
    try {
      setLoadError(false);
      const data = await apiRequest<{ data: AuditLog[]; total: number; pages: number }>(pathFor(1));
      setLogs(data.data ?? []);
      setTotal(Number(data.total) || 0);
      setPage(1);
      setPages(Number(data.pages) || 1);
    } catch {
      setLoadError(true);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [pathFor]);

  const fetchMore = useCallback(async () => {
    if (loadingMore || page >= pages) return;
    setLoadingMore(true);
    try {
      const data = await apiRequest<{ data: AuditLog[]; pages: number }>(pathFor(page + 1));
      setLogs((prev) => {
        const seen = new Set(prev.map((l) => l.id));
        return [...prev, ...(data.data ?? []).filter((l) => !seen.has(l.id))];
      });
      setPage((x) => x + 1);
      setPages(Number(data.pages) || 1);
    } catch {
      // The rows already shown stay; scrolling again retries.
    } finally {
      setLoadingMore(false);
    }
  }, [loadingMore, page, pages, pathFor]);

  useEffect(() => { fetchLogs(); }, [fetchLogs]);

  const onRefresh = () => { setRefreshing(true); fetchLogs(); };

  const filtered = logs;

  const isSuperAdmin = user?.role === "super_admin";
  const isSyndicateAdmin = user?.role === "syndicate_admin";

  if (!isSuperAdmin && !isSyndicateAdmin) {
    return (
      <View style={[styles.root, { backgroundColor: colors.background }]}>
        <View style={[styles.header, { paddingTop: topPad + 16, backgroundColor: colors.navy }]}>
          <TouchableOpacity accessibilityRole="button" accessibilityLabel={t("back")} onPress={() => router.back()}><Feather name="arrow-left" size={22} color="#fff" /></TouchableOpacity>
           <Text style={styles.headerTitle}>{t("journalAudit")}</Text>
          <View style={{ width: 22 }} />
        </View>
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center", gap: 12 }}>
          <Feather name="lock" size={40} color={colors.mutedForeground} />
          <Text style={{ color: colors.mutedForeground, fontFamily: "Inter_400Regular", fontSize: 14 }}>{t("accessRestricted")}</Text>
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      {/* Header */}
      <View style={[styles.header, { paddingTop: topPad + 16, backgroundColor: colors.navy }]}>
        <TouchableOpacity accessibilityRole="button" accessibilityLabel={t("back")} onPress={() => router.back()} style={styles.backBtn}>
          <Feather name="arrow-left" size={22} color="#fff" />
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
           <Text style={styles.headerTitle}>{t("journalAudit")}</Text>
           <Text style={styles.headerSub}>
             {total === 1 ? AUDIT_TEXT.entryOne[lang] : AUDIT_TEXT.entryMany[lang].replace("{n}", total.toLocaleString(lang === "ar" ? "ar-MA" : lang))} — {isSuperAdmin ? t("platformGlobal") : t("yourSyndicate")}
           </Text>
        </View>
        <TouchableOpacity
          onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); onRefresh(); }}
          style={styles.refreshBtn}
        >
          <Feather name="refresh-cw" size={18} color="#fff" />
        </TouchableOpacity>
      </View>

      {/* Entity filter pills */}
      <View style={[styles.filterRow, { backgroundColor: colors.card, borderBottomColor: colors.border }]}>
        <FlatList
          horizontal
           data={ENTITY_FILTERS}
           keyExtractor={(item) => item.key}
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: 8, paddingHorizontal: 16, paddingVertical: 10 }}
          renderItem={({ item }) => {
             const active = entityFilter === item.key;
            return (
              <TouchableOpacity
                style={[styles.filterChip, { backgroundColor: active ? colors.primary : colors.background, borderColor: active ? colors.primary : colors.border }]}
                 onPress={() => { if (item.key !== entityFilter) { setLoading(true); setEntityFilter(item.key); } Haptics.selectionAsync(); }}
              >
                 <Text style={[styles.filterLabel, { color: active ? "#fff" : colors.mutedForeground }]}>{t(item.labelKey)}</Text>
              </TouchableOpacity>
            );
          }}
        />
      </View>

      {/* Content */}
      {loading ? (
        <LoadingState title={AUDIT_TEXT.loadingTitle[lang]} description={AUDIT_TEXT.loadingDescription[lang]} accentColor={colors.primary} />
      ) : loadError ? (
        <ErrorState
          title={AUDIT_TEXT.loadingError[lang]}
          description={AUDIT_TEXT.errorDescription[lang]}
          retryLabel={AUDIT_TEXT.retry[lang]}
          onRetry={() => { setLoading(true); fetchLogs(); }}
          accentColor={colors.destructive}
        />
      ) : filtered.length === 0 ? (
        <View style={styles.center}>
          <Feather name="shield" size={44} color={colors.mutedForeground} />
          <Text style={[styles.emptyTitle, { color: colors.foreground }]}>{AUDIT_TEXT.emptyTitle[lang]}</Text>
          <Text style={[styles.emptyText, { color: colors.mutedForeground }]}>{t("noLogsMsg")}</Text>
        </View>
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={(l) => l.id}
          contentContainerStyle={{ padding: 16, gap: 10, paddingBottom: insets.bottom + 40 }}
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[colors.primary]} tintColor={colors.primary} />}
          onEndReached={fetchMore}
          onEndReachedThreshold={0.5}
          ListFooterComponent={loadingMore ? <ActivityIndicator style={{ marginVertical: 16 }} color={colors.primary} /> : undefined}
          renderItem={({ item: log }) => {
            const cfg = getActionConfig(log.action);
            return (
              <View style={[styles.logCard, { backgroundColor: colors.card, borderColor: colors.border, borderLeftColor: cfg.color }]}>
                <View style={[styles.logIcon, { backgroundColor: cfg.color + "18" }]}>
                  <Feather name={cfg.icon} size={16} color={cfg.color} />
                </View>
                <View style={{ flex: 1, gap: 3 }}>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                     <Text style={[styles.actionLabel, { color: colors.foreground }]}>{actionLabel(log.action, lang)}</Text>
                    <View style={[styles.entityBadge, { backgroundColor: cfg.color + "15" }]}>
                      <Text style={[styles.entityText, { color: cfg.color }]}>{entityLabel(log.entity, lang)}</Text>
                    </View>
                  </View>
                  <Text style={[styles.userName, { color: colors.mutedForeground }]}>
                    <Feather name="user" size={10} color={colors.mutedForeground} /> {log.userName}
                     {log.syndicateId ? ` • ${syndicateName.get(log.syndicateId) ?? `${AUDIT_TEXT.syndicate[lang]} ${log.syndicateId.slice(0, 8)}`}` : ""}
                  </Text>
                  {log.details ? (
                    <Text style={[styles.details, { color: colors.mutedForeground }]} numberOfLines={2}>{(["update_role", "update_status"].includes(log.action.toLowerCase()) && VALUE_LABELS[log.details.trim()]
                      ? VALUE_LABELS[log.details.trim()][lang]
                      : localizeAuditDetails(log.details, lang).replace(/\b(super_admin|syndicate_admin|member|tenant|active|inactive|suspended|pending|cancelled)\)/g, (_m, r: string) => `${VALUE_LABELS[r][lang]})`)
                    ).replace(/\b(\d{4}-\d{2}-\d{2})(?:T[\d:.]+Z?)?\b/g, (_m, d: string) => formatDay(lang, d))}</Text>
                  ) : null}
                </View>
                 <Text style={[styles.timestamp, { color: colors.mutedForeground }]}>{formatDate(log.createdAt, lang)}</Text>
              </View>
            );
          }}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingBottom: 16,
    gap: 12,
  },
  backBtn: { padding: 4 },
  headerTitle: { fontSize: 17, fontFamily: "Inter_700Bold", color: "#fff" },
  headerSub: { fontSize: 11, fontFamily: "Inter_400Regular", color: "rgba(255,255,255,0.75)", marginTop: 2 },
  refreshBtn: { padding: 6 },
  filterRow: { borderBottomWidth: 1 },
  filterChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    borderWidth: 1,
  },
  filterLabel: { fontSize: 12, fontFamily: "Inter_500Medium" },
  center: { flex: 1, alignItems: "center", justifyContent: "center", gap: 12, padding: 32 },
  loadingText: { fontSize: 13, fontFamily: "Inter_400Regular" },
  errorText: { fontSize: 13, fontFamily: "Inter_400Regular", textAlign: "center" },
  retryBtn: { paddingHorizontal: 20, paddingVertical: 10, borderRadius: 10, marginTop: 4 },
  retryBtnText: { color: "#fff", fontFamily: "Inter_600SemiBold", fontSize: 14 },
  emptyTitle: { fontSize: 16, fontFamily: "Inter_700Bold" },
  emptyText: { fontSize: 13, fontFamily: "Inter_400Regular", textAlign: "center" },
  logCard: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    padding: 14,
    borderRadius: 14,
    borderWidth: 1,
    borderLeftWidth: 4,
  },
  logIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 2,
  },
  actionLabel: { fontSize: 13, fontFamily: "Inter_600SemiBold" },
  entityBadge: { paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6 },
  entityText: { fontSize: 10, fontFamily: "Inter_700Bold" },
  userName: { fontSize: 11, fontFamily: "Inter_400Regular" },
  details: { fontSize: 11, fontFamily: "Inter_400Regular", lineHeight: 16 },
  timestamp: { fontSize: 10, fontFamily: "Inter_400Regular", marginTop: 2, textAlign: "right", minWidth: 70 },
});
