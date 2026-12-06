import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { router } from "expo-router";
import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { KeyboardAwareScrollViewCompat } from "@/components/KeyboardAwareScrollViewCompat";
import Modal from "@/components/ui/AppModal";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAuth } from "@/context/AuthContext";
import { useData } from "@/context/DataContext";
import { useLanguage } from "@/context/LanguageContext";
import { useBreakpoints } from "@/hooks/useBreakpoints";
import { useColors } from "@/hooks/useColors";
import { apiRequest } from "@/lib/api";
import EmptyState from "@/components/EmptyState";
import { ErrorState, LoadingState } from "@/components/DataState";

const STRINGS = {
  statusPending: { fr: "En attente", en: "Pending", ar: "في الانتظار", es: "Pendiente" },
  statusInProgress: { fr: "En cours", en: "In progress", ar: "قيد التنفيذ", es: "En curso" },
  statusApproved: { fr: "Approuvé", en: "Approved", ar: "تمت الموافقة", es: "Aprobado" },
  statusRejected: { fr: "Rejeté", en: "Rejected", ar: "مرفوض", es: "Rechazado" },
  statusCancelled: { fr: "Annulé", en: "Cancelled", ar: "ملغى", es: "Cancelado" },
  priorityLow: { fr: "Faible", en: "Low", ar: "منخفضة", es: "Baja" },
  priorityMedium: { fr: "Moyenne", en: "Medium", ar: "متوسطة", es: "Media" },
  priorityHigh: { fr: "Haute", en: "High", ar: "عالية", es: "Alta" },
  priorityUrgent: { fr: "Urgent", en: "Urgent", ar: "عاجل", es: "Urgente" },
  catStatuts: { fr: "Statuts", en: "Bylaws", ar: "القوانين الأساسية", es: "Estatutos" },
  catReglement: { fr: "Règlement Intérieur", en: "Internal Rules", ar: "النظام الداخلي", es: "Reglamento Interno" },
  catFinance: { fr: "Finance", en: "Finance", ar: "المالية", es: "Finanzas" },
  catJuridique: { fr: "Juridique", en: "Legal", ar: "قانوني", es: "Legal" },
  catElection: { fr: "Election", en: "Election", ar: "انتخابات", es: "Elección" },
  catPublication: { fr: "Publication", en: "Publication", ar: "نشر", es: "Publicación" },
  catGouvernance: { fr: "Gouvernance", en: "Governance", ar: "الحكامة", es: "Gobernanza" },
  stepApproveTitle: { fr: "Étape approuvée", en: "Step approved", ar: "تمت الموافقة على المرحلة", es: "Etapa aprobada" },
  stepApproveMsg: { fr: "L'étape a été validée. La prochaine étape a été notifiée.", en: "The step has been validated. The next step has been notified.", ar: "تم التحقق من المرحلة. تم إخطار المرحلة التالية.", es: "La etapa ha sido validada. La siguiente etapa ha sido notificada." },
  stepRejectTitle: { fr: "Étape rejetée", en: "Step rejected", ar: "تم رفض المرحلة", es: "Etapa rechazada" },
  stepRejectMsg: { fr: "L'étape a été rejetée. L'initiateur sera informé.", en: "The step has been rejected. The initiator will be informed.", ar: "تم رفض المرحلة. سيتم إخطار المبادر.", es: "La etapa ha sido rechazada. El iniciador será informado." },
  titleRequired: { fr: "Titre requis", en: "Title required", ar: "العنوان مطلوب", es: "Título requerido" },
  wfCreated: { fr: "Workflow créé", en: "Workflow created", ar: "تم إنشاء سير العمل", es: "Workflow creado" },
  wfCreatedMsg: { fr: "Le workflow a été initié et les responsables ont été notifiés.", en: "The workflow has been initiated and those responsible have been notified.", ar: "تم بدء سير العمل وتم إخطار المسؤولين.", es: "Se ha iniciado el flujo de trabajo y se ha notificado a los responsables." },
  errorTitle: { fr: "Erreur", en: "Error", ar: "خطأ", es: "Error" },
  headerTitle: { fr: "Workflows d'Approbation", en: "Approval Workflows", ar: "سير عمل الموافقات", es: "Flujos de Trabajo de Aprobación" },
  headerSub: { fr: "Gestion des processus multi-niveaux", en: "Multi-level process management", ar: "إدارة العمليات متعددة المستويات", es: "Gestión de procesos multinivel" },
  statTotal: { fr: "Total", en: "Total", ar: "المجموع", es: "Total" },
  statInProgress: { fr: "En cours", en: "In progress", ar: "قيد التنفيذ", es: "En curso" },
  statRequired: { fr: "Approbation requise", en: "Approval required", ar: "موافقة مطلوبة", es: "Aprobación requerida" },
  statApproved: { fr: "Approuvés", en: "Approved", ar: "المقبولة", es: "Aprobados" },
  tabAll: { fr: "Tous", en: "All", ar: "الكل", es: "Todos" },
  tabInProgress: { fr: "En cours", en: "In progress", ar: "قيد التنفيذ", es: "En curso" },
  tabPending: { fr: "En attente", en: "Pending", ar: "في الانتظار", es: "Pendiente" },
  tabApproved: { fr: "Approuvés", en: "Approved", ar: "المقبولة", es: "Aprobados" },
  tabRejected: { fr: "Rejetés", en: "Rejected", ar: "المرفوضة", es: "Rechazados" },
  emptyMsg: { fr: "Aucun workflow trouvé", en: "No workflow found", ar: "لم يتم العثور على سير عمل", es: "No se encontró ningún flujo de trabajo" },
  daysLeft: { fr: "j restants", en: "days left", ar: "أيام متبقية", es: "días restantes" },
  overdue: { fr: "Délai dépassé", en: "Overdue", ar: "تجاوز المهلة", es: "Plazo vencido" },
  stepPrefix: { fr: "Étape", en: "Step", ar: "المرحلة", es: "Etapa" },
  waitingOn: { fr: "En attente:", en: "Waiting for:", ar: "في انتظار:", es: "Esperando a:" },
  workflowSteps: { fr: "Étapes du workflow", en: "Workflow steps", ar: "خطوات سير العمل", es: "Pasos del flujo de trabajo" },
  openDoc: { fr: "Ouverture du document", en: "Opening document", ar: "فتح الوثيقة", es: "Abriendo documento" },
  actionRequired: { fr: "Action requise", en: "Action required", ar: "إجراء مطلوب", es: "Acción requerida" },
  waitingForValidation: { fr: "En attente de validation par:", en: "Waiting for validation by:", ar: "في انتظار التحقق من قبل:", es: "Esperando validación por:" },
  approve: { fr: "Approuver", en: "Approve", ar: "موافقة", es: "Aprobar" },
  reject: { fr: "Rejeter", en: "Reject", ar: "رفض", es: "Rechazar" },
  approveStep: { fr: "✓ Approuver l'étape", en: "✓ Approve step", ar: "✓ الموافقة على المرحلة", es: "✓ Aprobar etapa" },
  rejectStep: { fr: "✗ Rejeter l'étape", en: "✗ Reject step", ar: "✗ رفض المرحلة", es: "✗ Rechazar etapa" },
  commentOptional: { fr: "Commentaire (optionnel)", en: "Comment (optional)", ar: "تعليق (اختياري)", es: "Comentario (opcional)" },
  commentPlaceholder: { fr: "Ajoutez un commentaire à votre décision...", en: "Add a comment to your decision...", ar: "أضف تعليقاً على قرارك...", es: "Añada un comentario a su decisión..." },
  cancel: { fr: "Annuler", en: "Cancel", ar: "إلغاء", es: "Cancelar" },
  confirm: { fr: "Confirmer", en: "Confirm", ar: "تأكيد", es: "Confirmar" },
  newWorkflow: { fr: "Nouveau Workflow", en: "New Workflow", ar: "سير عمل جديد", es: "Nuevo Flujo de Trabajo" },
  create: { fr: "Créer", en: "Create", ar: "إنشاء", es: "Crear" },
  titleLabel: { fr: "Titre *", en: "Title *", ar: "العنوان *", es: "Título *" },
  titlePlaceholder: { fr: "Ex: Révision du Règlement Intérieur", en: "Ex: Internal Rules Revision", ar: "مثال: مراجعة النظام الداخلي", es: "Ej: Revisión del Reglamento Interno" },
  categoryLabel: { fr: "Catégorie", en: "Category", ar: "الفئة", es: "Categoría" },
  priorityLabel: { fr: "Priorité", en: "Priority", ar: "الأولوية", es: "Prioridad" },
  descriptionLabel: { fr: "Description", en: "Description", ar: "الوصف", es: "Descripción" },
  descriptionPlaceholder: { fr: "Décrivez l'objet et le contexte de ce workflow...", en: "Describe the purpose and context of this workflow...", ar: "صف الغرض وسياق سير العمل هذا...", es: "Describa el objeto y el contexto de este flujo de trabajo..." },
  initiator: { fr: "Initiateur", en: "Initiator", ar: "المبادر", es: "Iniciador" },
  admin: { fr: "Admin", en: "Admin", ar: "مدير", es: "Admin" },
  direction: { fr: "Direction", en: "Management", ar: "الإدارة", es: "Dirección" },
  initialValidation: { fr: "Validation initiale", en: "Initial validation", ar: "التحقق الأولي", es: "Validación inicial" },
  directionApproval: { fr: "Approbation direction", en: "Management approval", ar: "موافقة الإدارة", es: "Aprobación dirección" },
  publication: { fr: "Publication", en: "Publication", ar: "نشر", es: "Publicación" },
  loadError: { fr: "Impossible de charger les workflows.", en: "Unable to load workflows.", ar: "تعذر تحميل مسارات العمل.", es: "No se pueden cargar los flujos de trabajo." },
  retry: { fr: "Réessayer", en: "Retry", ar: "إعادة المحاولة", es: "Reintentar" },
  saveDecisionError: { fr: "Impossible d'enregistrer la décision.", en: "Unable to save the decision.", ar: "تعذر حفظ القرار.", es: "No se puede guardar la decisión." },
  createWorkflowError: { fr: "Impossible de créer le workflow.", en: "Unable to create the workflow.", ar: "تعذر إنشاء مسار العمل.", es: "No se puede crear el flujo de trabajo." },
  documentNotFound: { fr: "Document non trouvé", en: "Document not found", ar: "لم يتم العثور على الوثيقة", es: "Documento no encontrado" },
  documentNotFoundMsg: {
    fr: "Ce document n'a pas encore été numérisé dans l'espace Documents. Contactez votre syndic pour l'obtenir.",
    en: "This document has not been digitized in Documents yet. Contact your property manager to obtain it.",
    ar: "لم تتم رقمنة هذه الوثيقة في مساحة الوثائق بعد. تواصل مع مدير الملكية للحصول عليها.",
    es: "Este documento aún no se ha digitalizado en Documentos. Contacte con su administrador para obtenerlo.",
  },
  progressStep: { fr: "Étape", en: "Step", ar: "المرحلة", es: "Etapa" },
  loadingTitle: { fr: "Chargement des workflows", en: "Loading workflows", ar: "جارٍ تحميل مسارات العمل", es: "Cargando flujos de trabajo" },
  loadingDescription: { fr: "Nous préparons vos processus d’approbation.", en: "We are preparing your approval processes.", ar: "نحن نجهز مسارات الموافقة الخاصة بك.", es: "Estamos preparando sus procesos de aprobación." },
  errorDescription: { fr: "Les workflows ne sont pas disponibles pour le moment. Vérifiez votre connexion puis réessayez.", en: "Workflows are unavailable right now. Check your connection and try again.", ar: "مسارات العمل غير متاحة حالياً. تحقق من الاتصال ثم أعد المحاولة.", es: "Los flujos de trabajo no están disponibles ahora. Compruebe su conexión e inténtelo de nuevo." },
  emptyTitle: { fr: "Aucun workflow à traiter", en: "No workflows to process", ar: "لا توجد مسارات عمل لمعالجتها", es: "No hay flujos de trabajo que procesar" },
  emptyDescription: { fr: "Les demandes d’approbation apparaîtront ici dès qu’un processus sera créé.", en: "Approval requests will appear here once a process is created.", ar: "ستظهر طلبات الموافقة هنا عند إنشاء مسار عمل.", es: "Las solicitudes de aprobación aparecerán aquí cuando se cree un proceso." },
  createAction: { fr: "Créer un workflow", en: "Create a workflow", ar: "إنشاء مسار عمل", es: "Crear un flujo de trabajo" },
};

type StringKey = keyof typeof STRINGS;
type WfStatus = "pending" | "in_progress" | "approved" | "rejected" | "cancelled";
type WfPriority = "low" | "medium" | "high" | "urgent";
type StepStatus = "done" | "current" | "waiting" | "rejected";

interface WorkflowStep {
  id: string;
  title: string;
  assignee: string;
  role: string;
  status: StepStatus;
  comment?: string;
  date?: string;
}

interface Workflow {
  id: string;
  title: string;
  category: string;
  description: string;
  status: WfStatus;
  priority: WfPriority;
  initiatorName: string;
  startDate: string;
  deadline: string;
  steps: WorkflowStep[];
  currentStep: number;
  document?: string;
}

const STATUS_CONFIG: Record<WfStatus, { label: StringKey; color: string; icon: keyof typeof Feather.glyphMap }> = {
  pending: { label: "statusPending", color: "#C98511", icon: "clock" },
  in_progress: { label: "statusInProgress", color: "#5A4AD6", icon: "loader" },
  approved: { label: "statusApproved", color: "#13976C", icon: "check-circle" },
  rejected: { label: "statusRejected", color: "#C8323C", icon: "x-circle" },
  cancelled: { label: "statusCancelled", color: "#6A6680", icon: "slash" },
};

const PRIORITY_CONFIG: Record<WfPriority, { label: StringKey; color: string }> = {
  low: { label: "priorityLow", color: "#6A6680" },
  medium: { label: "priorityMedium", color: "#5A4AD6" },
  high: { label: "priorityHigh", color: "#C98511" },
  urgent: { label: "priorityUrgent", color: "#C8323C" },
};

const CAT_COLORS: Record<string, string> = {
  statuts: "#5A4AD6",
  reglement: "#5A4AD6",
  finance: "#13976C",
  juridique: "#C8323C",
  election: "#C98511",
  publication: "#C8642A",
  gouvernance: "#1F8A9A",
};

const CAT_LABEL_KEYS: Record<string, keyof typeof STRINGS> = {
  statuts: "catStatuts",
  reglement: "catReglement",
  finance: "catFinance",
  juridique: "catJuridique",
  election: "catElection",
  publication: "catPublication",
  gouvernance: "catGouvernance",
};

type TabFilter = "all" | WfStatus;

function formatWorkflowDate(value: string | undefined, lang: "fr" | "en" | "ar" | "es") {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  const locale = lang === "ar" ? "ar-MA" : lang === "es" ? "es-ES" : lang === "en" ? "en-GB" : "fr-MA";
  return new Intl.DateTimeFormat(locale, { day: "2-digit", month: "short", year: "numeric" }).format(date);
}

export default function WorkflowScreen() {
  const colors = useColors();
  const { t: tr, lang, isRTL } = useLanguage();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const { documents } = useData();
  const { isWide, isMobile } = useBreakpoints();
  const topPad = isWide ? 0 : (Platform.OS === "web" ? 67 : insets.top);
  const rowDirection = "row";

  // The /workflows API is reserved to the platform super admin (requireSuperAdmin).
  const isAdmin = user?.role === "super_admin";

  const [workflows, setWorkflows] = useState<Workflow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [tab, setTab] = useState<TabFilter>("all");
  const [selected, setSelected] = useState<Workflow | null>(null);
  const [showApprove, setShowApprove] = useState(false);
  const [approveComment, setApproveComment] = useState("");
  const [approveAction, setApproveAction] = useState<"approve" | "reject">("approve");
  const [submittingDecision, setSubmittingDecision] = useState(false);
  const [showCreate, setShowCreate] = useState(false);
  const [creating, setCreating] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newCat, setNewCat] = useState("reglement");
  const [newDesc, setNewDesc] = useState("");
  const [newPriority, setNewPriority] = useState<WfPriority>("medium");

  const loadWorkflows = () => {
    setLoading(true);
    setError(false);
    apiRequest<{ data: Workflow[] }>("/workflows")
      .then(({ data }) => setWorkflows(data ?? []))
      .catch(() => setError(true))
      .finally(() => setLoading(false));
  };

  useEffect(() => { if (isAdmin) loadWorkflows(); else setLoading(false); }, [isAdmin]);

  const filtered = tab === "all" ? workflows : workflows.filter((w) => w.status === tab);

  const counts = {
    all: workflows.length,
    pending: workflows.filter((w) => w.status === "pending").length,
    in_progress: workflows.filter((w) => w.status === "in_progress").length,
    approved: workflows.filter((w) => w.status === "approved").length,
    rejected: workflows.filter((w) => w.status === "rejected").length,
    cancelled: workflows.filter((w) => w.status === "cancelled").length,
  };

  const myPending = workflows.filter((w) => w.status === "in_progress").length;

  const handleApprove = async () => {
    if (!selected || submittingDecision) return;
    const isApprove = approveAction === "approve";
    setSubmittingDecision(true);
    try {
      const { data } = await apiRequest<{ data: Workflow }>(`/workflows/${selected.id}/decision`, "POST", {
        action: approveAction,
        comment: approveComment.trim() || undefined,
      });
      Haptics.notificationAsync(isApprove ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Error);
      setWorkflows((prev) => prev.map((w) => (w.id === data.id ? data : w)));
      setSelected(data);
      setShowApprove(false);
      setApproveComment("");
      Alert.alert(
        isApprove ? STRINGS.stepApproveTitle[lang] : STRINGS.stepRejectTitle[lang],
        isApprove ? STRINGS.stepApproveMsg[lang] : STRINGS.stepRejectMsg[lang]
      );
      } catch (err) {
      Alert.alert(STRINGS.errorTitle[lang], STRINGS.saveDecisionError[lang]);
    } finally {
      setSubmittingDecision(false);
    }
  };

  const handleCreate = async () => {
    if (!newTitle.trim()) { Alert.alert(STRINGS.titleRequired[lang]); return; }
    if (creating) return;
    setCreating(true);
    try {
      const { data } = await apiRequest<{ data: Workflow }>("/workflows", "POST", {
        title: newTitle.trim(),
        category: newCat,
        description: newDesc.trim(),
        priority: newPriority,
      });
      setWorkflows((prev) => [data, ...prev]);
      setShowCreate(false);
      setNewTitle(""); setNewDesc(""); setNewCat("reglement"); setNewPriority("medium");
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      Alert.alert(STRINGS.wfCreated[lang], STRINGS.wfCreatedMsg[lang]);
    } catch (err) {
      Alert.alert(STRINGS.errorTitle[lang], STRINGS.createWorkflowError[lang]);
    } finally {
      setCreating(false);
    }
  };

  const TABS: { key: TabFilter | "all"; label: string; count: number }[] = [
    { key: "all", label: STRINGS.tabAll[lang], count: counts.all },
    { key: "in_progress", label: STRINGS.tabInProgress[lang], count: counts.in_progress },
    { key: "pending", label: STRINGS.tabPending[lang], count: counts.pending },
    { key: "approved", label: STRINGS.tabApproved[lang], count: counts.approved },
    { key: "rejected", label: STRINGS.tabRejected[lang], count: counts.rejected },
  ];

  return (
    <View style={[styles.root, { backgroundColor: colors.background, direction: isRTL ? "rtl" : "ltr" }]}>
      {/* Header */}
      <View style={[styles.header, { paddingTop: topPad + 16, backgroundColor: colors.navy }]}>
        <View style={[styles.headerRow, { flexDirection: rowDirection }]}>
          <TouchableOpacity accessibilityRole="button" accessibilityLabel={tr("back")} onPress={() => router.back()}>
            <Feather name={isRTL ? "arrow-right" : "arrow-left"} size={22} color="#fff" />
          </TouchableOpacity>
          <View style={{ flex: 1, alignItems: "flex-start" }}>
            <Text style={[styles.headerTitle, { textAlign: "auto" }]}>{STRINGS.headerTitle[lang]}</Text>
            <Text style={[styles.headerSub, { textAlign: "auto" }]}>{STRINGS.headerSub[lang]}</Text>
          </View>
          {isAdmin && (
            <TouchableOpacity
              style={styles.addBtn}
              onPress={() => { setShowCreate(true); Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium); }}
            >
              <Feather name="plus" size={20} color="#fff" />
            </TouchableOpacity>
          )}
        </View>

        {/* Without access, counters and filters at 0 next to « accès réservé » contradicted each other. */}
        {isAdmin && (
        <View style={[styles.statsRow, isMobile && styles.statsRowCompact]}>
          {[
            { label: STRINGS.statTotal[lang], value: counts.all, color: "#fff" },
            { label: STRINGS.statInProgress[lang], value: counts.in_progress, color: "#C9BEFF" },
            { label: STRINGS.statRequired[lang], value: myPending, color: "#F8D08A" },
            { label: STRINGS.statApproved[lang], value: counts.approved, color: "#7FE3B8" },
          ].map((s) => (
            <View
              key={s.label}
              style={[
                styles.statBox,
                isMobile ? styles.statBoxCompact : undefined,
              ]}
            >
              <Text style={[styles.statVal, { color: s.color }]}>{s.value}</Text>
              <Text style={styles.statLab}>{s.label}</Text>
            </View>
          ))}
        </View>
        )}
      </View>

      {/* Tabs */}
      {isAdmin && (
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={[styles.tabBar, { backgroundColor: colors.card, borderBottomColor: colors.border }]}
        contentContainerStyle={[styles.tabContent, { flexDirection: rowDirection }]}
      >
        {TABS.map((t) => (
          <TouchableOpacity
            key={t.key}
            style={[styles.tabBtn, { backgroundColor: tab === t.key ? colors.primary : colors.muted }]}
            onPress={() => { setTab(t.key); Haptics.selectionAsync(); }}
          >
            <Text style={[styles.tabText, { color: tab === t.key ? "#fff" : colors.mutedForeground }]}>{t.label}</Text>
            {t.count > 0 && (
              <View style={[styles.tabBadge, { backgroundColor: tab === t.key ? "rgba(255,255,255,0.25)" : colors.border }]}>
                <Text style={[styles.tabBadgeText, { color: tab === t.key ? "#fff" : colors.mutedForeground }]}>{t.count}</Text>
              </View>
            )}
          </TouchableOpacity>
        ))}
      </ScrollView>
      )}

      {!isAdmin ? (
        <EmptyState icon="lock" title={STRINGS.headerTitle[lang]} description={tr("accessRestricted")} />
      ) : loading ? (
        <LoadingState title={STRINGS.loadingTitle[lang]} description={STRINGS.loadingDescription[lang]} accentColor={colors.primary} />
      ) : error ? (
        <ErrorState
          title={STRINGS.errorTitle[lang]}
          description={STRINGS.errorDescription[lang]}
          retryLabel={STRINGS.retry[lang]}
          onRetry={loadWorkflows}
         
        />
      ) : (
      <FlatList
        data={filtered}
        keyExtractor={(w) => w.id}
        contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: insets.bottom + 40, flexGrow: filtered.length === 0 ? 1 : undefined }}
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={
          <EmptyState
            icon="layers"
            title={STRINGS.emptyTitle[lang]}
            description={STRINGS.emptyDescription[lang]}
            actionLabel={isAdmin ? STRINGS.createAction[lang] : undefined}
            onAction={isAdmin ? () => setShowCreate(true) : undefined}
            accentColor={colors.primary}
          />
        }
        renderItem={({ item: w }) => {
          const statusCfg = STATUS_CONFIG[w.status];
          const priorityCfg = PRIORITY_CONFIG[w.priority];
          const catColor = CAT_COLORS[w.category] ?? colors.primary;
          const progress = w.steps.filter((s) => s.status === "done").length;
          const progressPct = w.steps.length > 0 ? Math.round((progress / w.steps.length) * 100) : 0;
          const daysLeft = w.deadline ? Math.ceil((new Date(w.deadline).getTime() - Date.now()) / 86400000) : null;

          return (
            <TouchableOpacity
              style={[styles.wfCard, { backgroundColor: colors.card, borderColor: colors.border }]}
              onPress={() => { setSelected(w); Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); }}
              activeOpacity={0.8}
            >
              {/* Top */}
              <View style={[styles.cardTop, { flexDirection: rowDirection }]}>
                <View style={[styles.catDot, { backgroundColor: catColor + "20" }]}>
                  <Feather name="layers" size={18} color={catColor} />
                </View>
                <View style={{ flex: 1, gap: 3 }}>
                  <View style={[styles.badgeRow, { flexDirection: rowDirection }]}>
                    <View style={[styles.catBadge, { backgroundColor: catColor + "15" }]}>
                      <Text style={[styles.catText, { color: catColor }]}>{CAT_LABEL_KEYS[w.category] ? STRINGS[CAT_LABEL_KEYS[w.category]][lang] : w.category}</Text>
                    </View>
                    <View style={[styles.statusBadge, { backgroundColor: statusCfg.color + "15" }]}>
                      <Feather name={statusCfg.icon} size={10} color={statusCfg.color} />
                      <Text style={[styles.statusText, { color: statusCfg.color }]}>{STRINGS[statusCfg.label][lang]}</Text>
                    </View>
                    <View style={[styles.priorityBadge, { borderColor: priorityCfg.color + "40" }]}>
                      <Text style={[styles.priorityText, { color: priorityCfg.color }]}>{STRINGS[priorityCfg.label][lang]}</Text>
                    </View>
                  </View>
                  <Text style={[styles.wfTitle, { color: colors.foreground, textAlign: "auto" }]}>{w.title}</Text>
                </View>
              </View>

              {/* Meta */}
              <View style={[styles.metaRow, { flexDirection: rowDirection }]}>
                <View style={styles.metaItem}>
                  <Feather name="user" size={11} color={colors.mutedForeground} />
                  <Text style={[styles.metaText, { color: colors.mutedForeground }]}>{w.initiatorName}</Text>
                </View>
                <View style={styles.metaItem}>
                  <Feather name="calendar" size={11} color={colors.mutedForeground} />
                    <Text style={[styles.metaText, { color: colors.mutedForeground }]}>{formatWorkflowDate(w.startDate, lang)}</Text>
                </View>
                {daysLeft !== null && (
                  <View style={styles.metaItem}>
                    <Feather name="clock" size={11} color={daysLeft < 7 ? colors.danger : colors.mutedForeground} />
                    <Text style={[styles.metaText, { color: daysLeft < 7 ? colors.danger : colors.mutedForeground }]}>
                      {daysLeft > 0 ? `${daysLeft}${STRINGS.daysLeft[lang]}` : STRINGS.overdue[lang]}
                    </Text>
                  </View>
                )}
              </View>

              {/* Progress */}
              <View style={{ gap: 6 }}>
                <View style={[styles.progressRow, { flexDirection: rowDirection }]}>
                    <Text style={[styles.progressLabel, { color: colors.mutedForeground }]}>
                    {STRINGS.progressStep[lang]} {Math.min(progress + 1, w.steps.length)}/{w.steps.length} — {progressPct}%
                  </Text>
                    <Text style={[styles.progressLabel, { color: statusCfg.color }]}>{STRINGS[statusCfg.label][lang]}</Text>
                </View>
                <View style={[styles.progressBar, { backgroundColor: colors.muted }]}>
                  <View style={[styles.progressFill, { width: `${progressPct}%` as any, backgroundColor: statusCfg.color }]} />
                </View>
              </View>

              {/* Steps mini */}
              <View style={[styles.stepsRow, { flexDirection: rowDirection }]}>
                {w.steps.map((step, i) => (
                  <View
                    key={step.id}
                    style={[
                      styles.stepDot,
                      {
                        backgroundColor: step.status === "done" ? colors.success : step.status === "current" ? colors.primary : step.status === "rejected" ? colors.danger : colors.muted,
                        width: step.status === "current" ? 20 : 12,
                      },
                    ]}
                  >
                    {step.status === "done" && <Feather name="check" size={8} color="#fff" />}
                    {step.status === "rejected" && <Feather name="x" size={8} color="#fff" />}
                    {step.status === "current" && <Text style={styles.stepNum}>{i + 1}</Text>}
                  </View>
                ))}
              </View>

              {w.status === "in_progress" && (
                <View style={[styles.currentStepBox, { flexDirection: rowDirection, backgroundColor: colors.primary + "10", borderColor: colors.primary + "30" }]}>
                  <Feather name={isRTL ? "arrow-left" : "arrow-right"} size={12} color={colors.primary} />
                      <Text style={[styles.currentStepText, { color: colors.tint, textAlign: "auto" }]} numberOfLines={1}>
                     {STRINGS.waitingOn[lang]} {w.steps[w.currentStep]?.assignee}
                  </Text>
                </View>
              )}
            </TouchableOpacity>
          );
        }}
      />
      )}

      {/* Detail modal */}
      <Modal onRequestClose={() => setSelected(null)} visible={!!selected} animationType="slide" presentationStyle="pageSheet">
        {selected && (() => {
          const w = selected;
          const statusCfg = STATUS_CONFIG[w.status];
          const catColor = CAT_COLORS[w.category] ?? colors.primary;
          const canAct = isAdmin && w.status === "in_progress";
          return (
            <View style={[styles.modal, { backgroundColor: colors.background }]}>
              <View style={[styles.modalHeader, { flexDirection: rowDirection, paddingTop: insets.top + 16, backgroundColor: catColor }]}>
                <TouchableOpacity onPress={() => setSelected(null)}>
                  <Feather name="x" size={22} color="#fff" />
                </TouchableOpacity>
                <Text style={[styles.modalTitle, { textAlign: "auto" }]} numberOfLines={2}>{w.title}</Text>
                <View style={[styles.modalStatusBadge, { backgroundColor: "rgba(255,255,255,0.2)" }]}>
                  <Text style={styles.modalStatusText}>{STRINGS[statusCfg.label][lang]}</Text>
                </View>
              </View>
              <KeyboardAwareScrollViewCompat bottomOffset={24} contentContainerStyle={{ padding: 20, gap: 18, paddingBottom: 40 }}>
                <Text style={[styles.wfDesc, { color: colors.mutedForeground }]}>{w.description}</Text>

                {w.document && (
                   <TouchableOpacity
                     style={[styles.docLink, { flexDirection: rowDirection, backgroundColor: catColor + "10", borderColor: catColor + "30" }]}
                    onPress={() => {
                      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                      const match = documents.find((d) => w.document && (d.title === w.document || w.document.startsWith(d.title)));
                      if (match) {
                        router.push("/documents");
                      } else {
                          Alert.alert(
                           STRINGS.documentNotFound[lang],
                           `"${w.document}" ${STRINGS.documentNotFoundMsg[lang]}`,
                         );
                      }
                    }}
                  >
                    <Feather name="file-text" size={16} color={catColor} />
                    <Text style={[styles.docLinkText, { color: catColor }]} numberOfLines={1}>{w.document}</Text>
                    <Feather name="external-link" size={14} color={catColor} />
                  </TouchableOpacity>
                )}

                {/* Steps timeline */}
                <View style={{ gap: 4 }}>
                  <Text style={[styles.sectionTitle, { color: colors.foreground }]}>{STRINGS.workflowSteps[lang]}</Text>
                  {w.steps.map((step, i) => {
                    const isDone = step.status === "done";
                    const isCurrent = step.status === "current";
                    const isRejected = step.status === "rejected";
                    const dotColor = isDone ? colors.success : isCurrent ? catColor : isRejected ? colors.danger : colors.muted;
                    return (
                       <View key={step.id} style={[styles.timelineItem, { flexDirection: rowDirection }]}>
                        <View style={styles.timelineLeft}>
                          <View style={[styles.timelineDot, { backgroundColor: dotColor, borderColor: isCurrent ? catColor : "transparent" }]}>
                            {isDone && <Feather name="check" size={10} color="#fff" />}
                            {isRejected && <Feather name="x" size={10} color="#fff" />}
                            {isCurrent && <View style={[styles.timelinePulse, { backgroundColor: catColor }]} />}
                            {!isDone && !isRejected && !isCurrent && <Text style={styles.timelineNum}>{i + 1}</Text>}
                          </View>
                          {i < w.steps.length - 1 && (
                            <View style={[styles.timelineLine, { backgroundColor: isDone ? colors.success : colors.border }]} />
                          )}
                        </View>
                        <View style={[styles.timelineContent, { backgroundColor: isCurrent ? catColor + "08" : "transparent", borderColor: isCurrent ? catColor + "30" : "transparent" }]}>
                           <View style={[styles.timelineTop, { flexDirection: rowDirection }]}>
                             <Text style={[styles.stepTitle, { color: isCurrent ? catColor : isDone ? colors.foreground : colors.mutedForeground, textAlign: "auto" }]}>{step.title}</Text>
                             {step.date && <Text style={[styles.stepDate, { color: colors.mutedForeground, textAlign: isRTL ? "left" : "right" }]}>{formatWorkflowDate(step.date, lang)}</Text>}
                          </View>
                           <Text style={[styles.stepAssignee, { color: colors.mutedForeground, textAlign: "auto" }]}>{step.assignee} · {step.role}</Text>
                          {step.comment ? (
                            <View style={[styles.stepComment, { backgroundColor: isDone ? colors.success + "12" : colors.danger + "12" }]}>
                              <Feather name={isDone ? "message-circle" : "alert-circle"} size={12} color={isDone ? colors.success : colors.danger} />
                              <Text style={[styles.stepCommentText, { color: isDone ? colors.success : colors.danger }]}>{step.comment}</Text>
                            </View>
                          ) : null}
                        </View>
                      </View>
                    );
                  })}
                </View>

                {/* Approve/Reject actions */}
                {canAct && (
                  <View style={styles.actionArea}>
                    <Text style={[styles.sectionTitle, { color: colors.foreground }]}>{STRINGS.actionRequired[lang]}</Text>
                    <View style={[styles.actionCard, { backgroundColor: catColor + "08", borderColor: catColor + "30" }]}>
                      <Text style={[styles.actionCardText, { color: colors.foreground }]}>
                        {STRINGS.waitingForValidation[lang]} <Text style={{ color: catColor, fontFamily: "Inter_700Bold" }}>{w.steps[w.currentStep]?.assignee}</Text>
                      </Text>
                    </View>
                     <View style={[styles.actionBtns, { flexDirection: rowDirection }]}>
                      <TouchableOpacity
                        style={[styles.actionBtn, { backgroundColor: colors.success }]}
                        onPress={() => { setApproveAction("approve"); setShowApprove(true); Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium); }}
                      >
                        <Feather name="check" size={18} color="#fff" />
                        <Text style={styles.actionBtnText}>{STRINGS.approve[lang]}</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={[styles.actionBtn, { backgroundColor: colors.danger }]}
                        onPress={() => { setApproveAction("reject"); setShowApprove(true); Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium); }}
                      >
                        <Feather name="x" size={18} color="#fff" />
                        <Text style={styles.actionBtnText}>{STRINGS.reject[lang]}</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                )}
              </KeyboardAwareScrollViewCompat>
            </View>
          );
        })()}
      </Modal>

      {/* Approve comment modal */}
      <Modal onRequestClose={() => setShowApprove(false)} visible={showApprove} transparent animationType="fade">
        <View style={styles.overlay}>
           <View style={[styles.commentModal, { backgroundColor: colors.card }]}>
             <Text style={[styles.commentTitle, { color: colors.foreground, textAlign: "auto" }]}>
              {approveAction === "approve" ? STRINGS.approveStep[lang] : STRINGS.rejectStep[lang]}
            </Text>
             <Text style={[styles.commentSub, { color: colors.mutedForeground, textAlign: "auto" }]}>{STRINGS.commentOptional[lang]}</Text>
            <TextInput
              style={[styles.commentInput, { backgroundColor: colors.background, borderColor: colors.border, color: colors.foreground, textAlign: "auto" }]}
              placeholder={STRINGS.commentPlaceholder[lang]}
              placeholderTextColor={colors.mutedForeground}
              value={approveComment}
              onChangeText={setApproveComment}
              multiline
              numberOfLines={3}
              textAlignVertical="top"
            />
             <View style={[styles.commentBtns, { flexDirection: rowDirection }]}>
              <TouchableOpacity style={[styles.commentBtn, { backgroundColor: colors.muted }]} onPress={() => { setShowApprove(false); setApproveComment(""); }}>
                <Text style={[styles.commentBtnText, { color: colors.foreground }]}>{STRINGS.cancel[lang]}</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.commentBtn, { backgroundColor: approveAction === "approve" ? colors.success : colors.danger, opacity: submittingDecision ? 0.6 : 1 }]}
                onPress={handleApprove}
                disabled={submittingDecision}
              >
                {submittingDecision ? <ActivityIndicator color="#fff" size="small" /> : <Text style={[styles.commentBtnText, { color: "#fff" }]}>{STRINGS.confirm[lang]}</Text>}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Create modal */}
      <Modal onRequestClose={() => setShowCreate(false)} visible={showCreate} animationType="slide" presentationStyle="pageSheet">
        <View style={[styles.modal, { backgroundColor: colors.background }]}>
           <View style={[styles.modalHeader, { flexDirection: rowDirection, paddingTop: insets.top + 16, backgroundColor: colors.primary }]}>
            <TouchableOpacity onPress={() => setShowCreate(false)}>
              <Feather name="x" size={22} color="#fff" />
            </TouchableOpacity>
             <Text style={[styles.modalTitle, { textAlign: "auto" }]}>{STRINGS.newWorkflow[lang]}</Text>
            <TouchableOpacity onPress={handleCreate} disabled={creating}>
              {creating ? <ActivityIndicator color="#fff" size="small" /> : <Text style={styles.modalSave}>{STRINGS.create[lang]}</Text>}
            </TouchableOpacity>
          </View>
          <KeyboardAwareScrollViewCompat bottomOffset={24} contentContainerStyle={{ padding: 20, gap: 16, paddingBottom: 40 }}>
            <View style={{ gap: 6 }}>
              <Text style={[styles.fieldLabel, { color: colors.mutedForeground }]}>{STRINGS.titleLabel[lang]}</Text>
              <TextInput
                style={[styles.fieldInput, { backgroundColor: colors.card, borderColor: colors.border, color: colors.foreground, textAlign: "auto" }]}
                placeholder={STRINGS.titlePlaceholder[lang]}
                placeholderTextColor={colors.mutedForeground}
                value={newTitle}
                onChangeText={setNewTitle}
              />
            </View>

            <View style={{ gap: 8 }}>
              <Text style={[styles.fieldLabel, { color: colors.mutedForeground }]}>{STRINGS.categoryLabel[lang]}</Text>
              <View style={styles.catGrid}>
                {Object.keys(CAT_COLORS).map((cat) => (
                  <TouchableOpacity
                    key={cat}
                    style={[styles.catOption, {
                      backgroundColor: newCat === cat ? CAT_COLORS[cat] + "15" : colors.muted,
                      borderColor: newCat === cat ? CAT_COLORS[cat] : colors.border,
                    }]}
                    onPress={() => { setNewCat(cat); Haptics.selectionAsync(); }}
                  >
                    <Text style={[styles.catOptionText, { color: newCat === cat ? CAT_COLORS[cat] : colors.mutedForeground }]}>{STRINGS[CAT_LABEL_KEYS[cat]][lang]}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            <View style={{ gap: 8 }}>
              <Text style={[styles.fieldLabel, { color: colors.mutedForeground }]}>{STRINGS.priorityLabel[lang]}</Text>
              <View style={styles.catGrid}>
                {(["low", "medium", "high", "urgent"] as WfPriority[]).map((p) => {
                  const cfg = PRIORITY_CONFIG[p];
                  return (
                    <TouchableOpacity
                      key={p}
                      style={[styles.catOption, {
                        backgroundColor: newPriority === p ? cfg.color + "15" : colors.muted,
                        borderColor: newPriority === p ? cfg.color : colors.border,
                      }]}
                      onPress={() => { setNewPriority(p); Haptics.selectionAsync(); }}
                    >
                      <Text style={[styles.catOptionText, { color: newPriority === p ? cfg.color : colors.mutedForeground }]}>{STRINGS[cfg.label][lang]}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>

            <View style={{ gap: 6 }}>
              <Text style={[styles.fieldLabel, { color: colors.mutedForeground }]}>{STRINGS.descriptionLabel[lang]}</Text>
              <TextInput
                style={[styles.fieldInput, styles.fieldTextArea, { backgroundColor: colors.card, borderColor: colors.border, color: colors.foreground, textAlign: "auto" }]}
                placeholder={STRINGS.descriptionPlaceholder[lang]}
                placeholderTextColor={colors.mutedForeground}
                value={newDesc}
                onChangeText={setNewDesc}
                multiline
                numberOfLines={4}
                textAlignVertical="top"
              />
            </View>
          </KeyboardAwareScrollViewCompat>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: { paddingHorizontal: 20, paddingBottom: 20 },
  headerRow: { flexDirection: "row", alignItems: "center", gap: 12, marginBottom: 16 },
  headerTitle: { fontSize: 18, fontFamily: "Inter_700Bold", color: "#fff" },
  headerSub: { fontSize: 12, fontFamily: "Inter_400Regular", color: "rgba(255,255,255,0.75)" },
  addBtn: { width: 36, height: 36, borderRadius: 18, backgroundColor: "rgba(255,255,255,0.2)", alignItems: "center", justifyContent: "center" },
  statsRow: { flexDirection: "row", backgroundColor: "rgba(255,255,255,0.12)", borderRadius: 16, padding: 14 },
  statBox: { flex: 1, alignItems: "center", gap: 4 },
  statsRowCompact: { paddingHorizontal: 8, paddingVertical: 12 },
  statBoxCompact: { minWidth: 0 },
  statVal: { fontSize: 18, fontFamily: "Inter_700Bold" },
  statLab: { fontSize: 9, fontFamily: "Inter_400Regular", color: "rgba(255,255,255,0.75)", textAlign: "center" },
  tabBar: { flexGrow: 0, flexShrink: 0, borderBottomWidth: 1 },
  tabContent: { flexDirection: "row", gap: 8, paddingHorizontal: 16, paddingVertical: 8, alignItems: "center" },
  tabBtn: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20 },
  tabText: { fontSize: 12, fontFamily: "Inter_600SemiBold" },
  tabBadge: { minWidth: 18, height: 18, borderRadius: 9, alignItems: "center", justifyContent: "center", paddingHorizontal: 4 },
  tabBadgeText: { fontSize: 10, fontFamily: "Inter_700Bold" },
  wfCard: { borderRadius: 16, borderWidth: 1, padding: 16, gap: 10 },
  cardTop: { flexDirection: "row", gap: 12 },
  catDot: { width: 44, height: 44, borderRadius: 13, alignItems: "center", justifyContent: "center" },
  badgeRow: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  catBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 20 },
  catText: { fontSize: 10, fontFamily: "Inter_600SemiBold" },
  statusBadge: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 20 },
  statusText: { fontSize: 10, fontFamily: "Inter_600SemiBold" },
  priorityBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 20, borderWidth: 1 },
  priorityText: { fontSize: 10, fontFamily: "Inter_600SemiBold" },
  wfTitle: { fontSize: 14, fontFamily: "Inter_600SemiBold", lineHeight: 20 },
  metaRow: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  metaItem: { flexDirection: "row", alignItems: "center", gap: 4 },
  metaText: { fontSize: 11, fontFamily: "Inter_400Regular" },
  progressRow: { flexDirection: "row", justifyContent: "space-between" },
  progressLabel: { fontSize: 11, fontFamily: "Inter_500Medium" },
  progressBar: { height: 4, borderRadius: 2, overflow: "hidden" },
  progressFill: { height: "100%", borderRadius: 2 },
  stepsRow: { flexDirection: "row", alignItems: "center", gap: 4 },
  stepDot: { height: 12, borderRadius: 6, alignItems: "center", justifyContent: "center" },
  stepNum: { fontSize: 8, fontFamily: "Inter_700Bold", color: "#fff" },
  currentStepBox: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 20, borderWidth: 1 },
  currentStepText: { flex: 1, fontSize: 11, fontFamily: "Inter_500Medium" },
  empty: { flex: 1, alignItems: "center", justifyContent: "center", padding: 60, gap: 12 },
  emptyText: { fontSize: 14, fontFamily: "Inter_400Regular", textAlign: "center" },
  retryBtn: { paddingHorizontal: 20, paddingVertical: 10, borderRadius: 12 },
  retryBtnText: { color: "#fff", fontSize: 13, fontFamily: "Inter_600SemiBold" },

  modal: { flex: 1 },
  modalHeader: { padding: 20, paddingTop: 50, flexDirection: "row", alignItems: "center", gap: 14 },
  modalTitle: { flex: 1, fontSize: 16, fontFamily: "Inter_700Bold", color: "#fff" },
  modalSave: { fontSize: 15, fontFamily: "Inter_600SemiBold", color: "#fff" },
  modalStatusBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20 },
  modalStatusText: { fontSize: 11, fontFamily: "Inter_600SemiBold", color: "#fff" },

  wfDesc: { fontSize: 13, fontFamily: "Inter_400Regular", lineHeight: 20 },
  docLink: { flexDirection: "row", alignItems: "center", gap: 10, padding: 14, borderRadius: 14, borderWidth: 1 },
  docLinkText: { flex: 1, fontSize: 13, fontFamily: "Inter_500Medium" },
  sectionTitle: { fontSize: 15, fontFamily: "Inter_700Bold", marginBottom: 4 },

  timelineItem: { flexDirection: "row", gap: 12 },
  timelineLeft: { alignItems: "center", width: 24 },
  timelineDot: { width: 24, height: 24, borderRadius: 12, alignItems: "center", justifyContent: "center", borderWidth: 2 },
  timelinePulse: { width: 8, height: 8, borderRadius: 4 },
  timelineNum: { fontSize: 10, fontFamily: "Inter_700Bold", color: "#fff" },
  timelineLine: { width: 2, flex: 1, minHeight: 16, marginVertical: 4 },
  timelineContent: { flex: 1, padding: 10, borderRadius: 12, borderWidth: 1, marginBottom: 4, gap: 4 },
  timelineTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  stepTitle: { fontSize: 13, fontFamily: "Inter_600SemiBold" },
  stepDate: { fontSize: 10, fontFamily: "Inter_400Regular" },
  stepAssignee: { fontSize: 11, fontFamily: "Inter_400Regular" },
  stepComment: { flexDirection: "row", alignItems: "flex-start", gap: 6, padding: 8, borderRadius: 8, marginTop: 4 },
  stepCommentText: { flex: 1, fontSize: 11, fontFamily: "Inter_400Regular" },

  actionArea: { gap: 12 },
  actionCard: { padding: 14, borderRadius: 14, borderWidth: 1 },
  actionCardText: { fontSize: 13, fontFamily: "Inter_400Regular" },
  actionBtns: { flexDirection: "row", gap: 12 },
  actionBtn: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, paddingVertical: 14, borderRadius: 14 },
  actionBtnText: { fontSize: 14, fontFamily: "Inter_700Bold", color: "#fff" },

  overlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.5)", alignItems: "center", justifyContent: "center", padding: 24 },
  commentModal: { width: "100%", borderRadius: 20, padding: 24, gap: 14 },
  commentTitle: { fontSize: 17, fontFamily: "Inter_700Bold" },
  commentSub: { fontSize: 13, fontFamily: "Inter_400Regular" },
  commentInput: { borderRadius: 12, borderWidth: 1, paddingHorizontal: 14, paddingVertical: 12, fontSize: 14, fontFamily: "Inter_400Regular", minHeight: 80 },
  commentBtns: { flexDirection: "row", gap: 12 },
  commentBtn: { flex: 1, paddingVertical: 13, borderRadius: 14, alignItems: "center", justifyContent: "center" },
  commentBtnText: { fontSize: 14, fontFamily: "Inter_600SemiBold" },

  fieldLabel: { fontSize: 13, fontFamily: "Inter_500Medium" },
  fieldInput: { borderRadius: 12, borderWidth: 1, paddingHorizontal: 14, paddingVertical: 12, fontSize: 14, fontFamily: "Inter_400Regular" },
  fieldTextArea: { minHeight: 100 },
  catGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  catOption: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 20, borderWidth: 1 },
  catOptionText: { fontSize: 12, fontFamily: "Inter_600SemiBold" },
});
