import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { router, useLocalSearchParams } from "expo-router";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Linking,
  Modal,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { KeyboardAwareScrollViewCompat } from "@/components/KeyboardAwareScrollViewCompat";
import { KeyboardAvoidingView } from "react-native-keyboard-controller";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAuth } from "@/context/AuthContext";
import { formatDay } from "@/lib/formatDay";
import { useLanguage } from "@/context/LanguageContext";
import { useToast } from "@/context/ToastContext";
import { useColors } from "@/hooks/useColors";
import { apiRequest } from "@/lib/api";
import { pickAndUploadInvoice } from "@/lib/upload";
import { ticketedUrl } from "@/services/api";
import FilterChips from "@/components/FilterChips";
import RoleGuard from "@/components/RoleGuard";
import ScreenHeader from "@/components/ScreenHeader";
import { ErrorState } from "@/components/DataState";

import { ToastContainer } from "@/components/ToastContainer";
/**
 * Treasury of the syndicate: bank / cash accounts with balances computed by
 * the server from the journal, the journal itself (append-only, corrections
 * by reversal), supplier expenses (draft → submitted → approved → paid) and bank
 * reconciliation. Read: admin, treasurer, president, council. Write: admin,
 * treasurer. Expense approval: admin, president.
 */
export default function TresorerieScreen() {
  return (
    <RoleGuard allow={["syndicate_admin", "treasurer", "president", "committee_member"]}>
      <TresorerieInner />
    </RoleGuard>
  );
}

type Lang = "fr" | "en" | "ar" | "es";
const S = {
  title: { fr: "Trésorerie", en: "Treasury", ar: "الخزينة", es: "Tesorería" },
  accounts: { fr: "Comptes", en: "Accounts", ar: "الحسابات", es: "Cuentas" },
  journal: { fr: "Journal", en: "Journal", ar: "اليومية", es: "Diario" },
  showMore: { fr: "Afficher plus", en: "Show more", ar: "عرض المزيد", es: "Mostrar más" },
  shownOf: { fr: "{n} écritures affichées sur {total}", en: "{n} of {total} entries shown", ar: "{n} من أصل {total} قيد معروض", es: "{n} de {total} asientos mostrados" },
  expenses: { fr: "Dépenses", en: "Expenses", ar: "النفقات", es: "Gastos" },
  reconciliation: { fr: "Rapprochement", en: "Reconciliation", ar: "المطابقة", es: "Conciliación" },
  balance: { fr: "Solde", en: "Balance", ar: "الرصيد", es: "Saldo" },
  noAccount: { fr: "Aucun compte. Créez le compte bancaire du syndicat pour pouvoir valider les paiements.", en: "No account yet. Create the syndicate bank account to validate payments.", ar: "لا يوجد حساب. أنشئ الحساب البنكي للسنديك لتتمكن من المصادقة على الأداءات.", es: "Sin cuentas. Cree la cuenta bancaria del sindicato para validar pagos." },
  newAccount: { fr: "Nouveau compte", en: "New account", ar: "حساب جديد", es: "Nueva cuenta" },
  transfer: { fr: "Virement interne", en: "Internal transfer", ar: "تحويل داخلي", es: "Transferencia interna" },
  bank: { fr: "Banque", en: "Bank", ar: "بنك", es: "Banco" },
  cash: { fr: "Caisse", en: "Cash", ar: "صندوق", es: "Caja" },
  methodTransfer: { fr: "Virement", en: "Bank transfer", ar: "تحويل بنكي", es: "Transferencia" },
  methodCheque: { fr: "Chèque", en: "Cheque", ar: "شيك", es: "Cheque" },
  methodDirectDebit: { fr: "Prélèvement", en: "Direct debit", ar: "اقتطاع مباشر", es: "Domiciliación" },
  label: { fr: "Libellé", en: "Label", ar: "التسمية", es: "Etiqueta" },
  bankName: { fr: "Nom de la banque", en: "Bank name", ar: "اسم البنك", es: "Nombre del banco" },
  holder: { fr: "Titulaire", en: "Account holder", ar: "صاحب الحساب", es: "Titular" },
  rib: { fr: "RIB (24 chiffres)", en: "RIB (24 digits)", ar: "رقم RIB (24 رقماً)", es: "RIB (24 dígitos)" },
  opening: { fr: "Solde d'ouverture (MAD)", en: "Opening balance (MAD)", ar: "الرصيد الافتتاحي (درهم)", es: "Saldo inicial (MAD)" },
  save: { fr: "Enregistrer", en: "Save", ar: "حفظ", es: "Guardar" },
  makeDefault: { fr: "Compte par défaut", en: "Make default", ar: "جعله الحساب الافتراضي", es: "Cuenta predeterminada" },
  makeDefaultTitle: { fr: "Utiliser ce compte par défaut ?", en: "Use this account by default?", ar: "استعمال هذا الحساب افتراضيًا؟", es: "¿Usar esta cuenta por defecto?" },
  makeDefaultBody: { fr: "Son RIB sera affiché aux copropriétaires pour leurs virements et imprimé sur les appels de fonds.", en: "Its RIB will be shown to co-owners for their transfers and printed on calls for funds.", ar: "سيُعرض رقم RIB الخاص به على المالكين لتحويلاتهم ويُطبع على نداءات الأموال.", es: "Su RIB se mostrará a los copropietarios para sus transferencias y se imprimirá en las derramas." },
  closeAccount: { fr: "Clôturer", en: "Close", ar: "إغلاق", es: "Cerrar" },
  closeTitle: { fr: "Clôturer ce compte ?", en: "Close this account?", ar: "إغلاق هذا الحساب؟", es: "¿Cerrar esta cuenta?" },
  closeBody: { fr: "Il ne recevra plus d'écritures. Son historique est conservé. Pour changer de RIB, ouvrez le nouveau compte puis clôturez l'ancien.", en: "It will receive no more entries. Its history is kept. To change the RIB, open the new account, then close the old one.", ar: "لن يتلقى أي قيود بعد الآن، ويُحتفظ بسجله. لتغيير RIB، افتح الحساب الجديد ثم أغلق القديم.", es: "No recibirá más asientos. Su historial se conserva. Para cambiar de RIB, abra la nueva cuenta y luego cierre la antigua." },
  defaultSet: { fr: "Compte par défaut modifié", en: "Default account changed", ar: "تم تغيير الحساب الافتراضي", es: "Cuenta predeterminada cambiada" },
  accountClosed: { fr: "Compte clôturé", en: "Account closed", ar: "تم إغلاق الحساب", es: "Cuenta cerrada" },
  cancel: { fr: "Annuler", en: "Cancel", ar: "إلغاء", es: "Cancelar" },
  from: { fr: "Depuis", en: "From", ar: "من", es: "Desde" },
  to: { fr: "Vers", en: "To", ar: "إلى", es: "Hacia" },
  amount: { fr: "Montant (MAD)", en: "Amount (MAD)", ar: "المبلغ (درهم)", es: "Importe (MAD)" },
  reverse: { fr: "Extourner", en: "Reverse", ar: "عكس القيد", es: "Anular" },
  rejectReason: { fr: "Motif du refus", en: "Reason for rejection", ar: "سبب الرفض", es: "Motivo del rechazo" },
  cancelExpense: { fr: "Annuler la dépense", en: "Cancel the expense", ar: "إلغاء النفقة", es: "Anular el gasto" },
  cancelReason: { fr: "Motif de l’annulation", en: "Reason for cancelling", ar: "سبب الإلغاء", es: "Motivo de la anulación" },
  cancelReasonRequired: { fr: "Indiquez le motif de l’annulation (3 caractères au moins).", en: "Give the reason for cancelling (at least 3 characters).", ar: "اذكروا سبب الإلغاء (3 أحرف على الأقل).", es: "Indique el motivo de la anulación (al menos 3 caracteres)." },
  rejectReasonRequired: { fr: "Indiquez le motif du refus (3 caractères au moins).", en: "Give the reason for rejection (at least 3 characters).", ar: "اذكروا سبب الرفض (3 أحرف على الأقل).", es: "Indique el motivo del rechazo (al menos 3 caracteres)." },
  reverseReason: { fr: "Motif de l'extourne", en: "Reason for the reversal", ar: "سبب عكس القيد", es: "Motivo de la anulación" },
  reversed: { fr: "Extournée", en: "Reversed", ar: "معكوس", es: "Anulado" },
  reconciled: { fr: "Rapprochée", en: "Reconciled", ar: "مطابق", es: "Conciliado" },
  inflow: { fr: "Entrées", en: "In", ar: "المداخيل", es: "Entradas" },
  outflow: { fr: "Sorties", en: "Out", ar: "المصاريف", es: "Salidas" },
  empty: { fr: "Rien pour le moment.", en: "Nothing yet.", ar: "لا شيء حالياً.", es: "Nada por ahora." },
  loadError: { fr: "Impossible de charger la trésorerie.", en: "Could not load the treasury.", ar: "تعذر تحميل الخزينة.", es: "No se pudo cargar la tesorería." },
  retry: { fr: "Réessayer", en: "Retry", ar: "إعادة المحاولة", es: "Reintentar" },
  newExpense: { fr: "Nouvelle dépense", en: "New expense", ar: "نفقة جديدة", es: "Nuevo gasto" },
  supplier: { fr: "Fournisseur", en: "Supplier", ar: "المورد", es: "Proveedor" },
  category: { fr: "Catégorie", en: "Category", ar: "الفئة", es: "Categoría" },
  invoiceNumber: { fr: "N° de facture", en: "Invoice number", ar: "رقم الفاتورة", es: "N.º de factura" },
  attachInvoice: { fr: "Joindre la facture (PDF ou photo) *", en: "Attach the invoice (PDF or photo) *", ar: "إرفاق الفاتورة (PDF أو صورة) *", es: "Adjuntar la factura (PDF o foto) *" },
  invoiceAttached: { fr: "Facture jointe", en: "Invoice attached", ar: "تم إرفاق الفاتورة", es: "Factura adjunta" },
  approve: { fr: "Approuver", en: "Approve", ar: "مصادقة", es: "Aprobar" },
  reject: { fr: "Rejeter", en: "Reject", ar: "رفض", es: "Rechazar" },
  pay: { fr: "Payer", en: "Pay", ar: "أداء", es: "Pagar" },
  paymentRef: { fr: "Réf. virement / n° chèque", en: "Transfer ref. / cheque no.", ar: "مرجع التحويل / رقم الشيك", es: "Ref. transferencia / n.º cheque" },
  method: { fr: "Mode de paiement", en: "Payment method", ar: "طريقة الأداء", es: "Método de pago" },
  account: { fr: "Compte", en: "Account", ar: "الحساب", es: "Cuenta" },
  viewInvoice: { fr: "Voir la facture", en: "View invoice", ar: "عرض الفاتورة", es: "Ver factura" },
  st_draft: { fr: "Brouillon", en: "Draft", ar: "مسودة", es: "Borrador" },
  st_submitted: { fr: "À approuver", en: "To approve", ar: "للمصادقة", es: "Por aprobar" },
  saveDraft: { fr: "Enregistrer en brouillon", en: "Save as draft", ar: "حفظ كمسودة", es: "Guardar borrador" },
  submitForApproval: { fr: "Soumettre pour approbation", en: "Submit for approval", ar: "إرسال للمصادقة", es: "Enviar a aprobación" },
  submit: { fr: "Soumettre", en: "Submit", ar: "إرسال", es: "Enviar" },
  kindReversal: { fr: "Extourne (opération erronée, chèque impayé)", en: "Reversal (wrong entry, bounced cheque)", ar: "عكس (خطأ، شيك بدون رصيد)", es: "Anulación (error, cheque impagado)" },
  kindRefund: { fr: "Remboursement au payeur", en: "Refund to the payer", ar: "استرجاع للدافع", es: "Reembolso al pagador" },
  statements: { fr: "Relevés bancaires et clôture", en: "Bank statements & closing", ar: "كشوف الحساب والإقفال", es: "Extractos y cierre" },
  st_approved: { fr: "À payer", en: "To pay", ar: "للأداء", es: "Por pagar" },
  st_paid: { fr: "Payée", en: "Paid", ar: "مؤداة", es: "Pagado" },
  st_rejected: { fr: "Rejetée", en: "Rejected", ar: "مرفوضة", es: "Rechazado" },
  st_cancelled: { fr: "Annulée", en: "Cancelled", ar: "ملغاة", es: "Cancelado" },
  all: { fr: "Toutes", en: "All", ar: "الكل", es: "Todas" },
  importStatement: { fr: "Importer un relevé", en: "Import a statement", ar: "استيراد كشف حساب", es: "Importar extracto" },
  importHint: { fr: "Collez les lignes du relevé : date;montant;libellé;référence (ex. 2026-10-05;-350,00;VIR ASCENSEURS;F118). Montant négatif = débit.", en: "Paste statement lines: date;amount;label;reference (e.g. 2026-10-05;-350.00;VIR LIFT;F118). Negative = debit.", ar: "ألصق أسطر الكشف: التاريخ;المبلغ;البيان;المرجع. المبلغ السالب = مدين.", es: "Pegue las líneas: fecha;importe;concepto;referencia. Negativo = cargo." },
  import: { fr: "Importer", en: "Import", ar: "استيراد", es: "Importar" },
  toMatch: { fr: "À rapprocher", en: "To match", ar: "للمطابقة", es: "Por conciliar" },
  match: { fr: "Rapprocher", en: "Match", ar: "مطابقة", es: "Conciliar" },
  candidates: { fr: "Écritures proposées", en: "Suggested entries", ar: "القيود المقترحة", es: "Asientos sugeridos" },
  noCandidate: { fr: "Aucune écriture correspondante : enregistrez l'opération ou signalez une anomalie.", en: "No matching entry: record the operation or flag an anomaly.", ar: "لا يوجد قيد مطابق: سجل العملية أو أبلغ عن خلل.", es: "Sin asiento: registre la operación o marque una anomalía." },
  anomaly: { fr: "Signaler une anomalie", en: "Flag an anomaly", ar: "الإبلاغ عن خلل", es: "Marcar anomalía" },
  anomalyNote: { fr: "Décrivez l'anomalie", en: "Describe the anomaly", ar: "صف الخلل", es: "Describa la anomalía" },
  onlyBank: { fr: "Créez d'abord un compte bancaire.", en: "Create a bank account first.", ar: "أنشئ حساباً بنكياً أولاً.", es: "Cree primero una cuenta bancaria." },
  saved: { fr: "Enregistré", en: "Saved", ar: "تم الحفظ", es: "Guardado" },
  error: { fr: "Erreur", en: "Error", ar: "خطأ", es: "Error" },
  required: { fr: "Champs obligatoires manquants ou invalides.", en: "Missing or invalid required fields.", ar: "حقول إلزامية ناقصة أو غير صالحة.", es: "Faltan campos obligatorios o no son válidos." },
  ln_unmatched: { fr: "Non rapprochée", en: "Unmatched", ar: "غير مطابق", es: "Sin conciliar" },
  ln_partial: { fr: "Partielle", en: "Partial", ar: "جزئي", es: "Parcial" },
  ln_matched: { fr: "Rapprochée", en: "Matched", ar: "مطابق", es: "Conciliado" },
  ln_anomaly: { fr: "Anomalie", en: "Anomaly", ar: "خلل", es: "Anomalía" },
  ln_ignored: { fr: "Ignorée", en: "Ignored", ar: "متجاهل", es: "Ignorado" },
  lineMatches: { fr: "Rapprochements enregistrés", en: "Recorded matches", ar: "المطابقات المسجلة", es: "Conciliaciones registradas" },
  unmatch: { fr: "Dissocier", en: "Unmatch", ar: "فك المطابقة", es: "Desvincular" },
  unmatchConfirm: { fr: "Dissocier cette écriture de la ligne de relevé ? Les deux redeviennent à rapprocher.", en: "Unmatch this entry from the statement line? Both go back to unmatched.", ar: "فك مطابقة هذا القيد مع سطر الكشف؟ يعود كلاهما إلى غير مطابق.", es: "¿Desvincular este asiento de la línea del extracto? Ambos vuelven a quedar sin conciliar." },
  resetLine: { fr: "Remettre à rapprocher", en: "Back to unmatched", ar: "إعادة إلى غير مطابق", es: "Volver a sin conciliar" },
} as const;

const EXPENSE_CATEGORIES = ["entretien", "ascenseur", "gardiennage", "eau_electricite", "assurance", "travaux", "honoraires_syndic", "frais_bancaires", "autre"];

// Expense categories were shown as codes (« entretien_general », « electricite »), including
// those of existing expenses outside the form's list.
const CATEGORY_LABELS: Record<string, Record<Lang, string>> = {
  entretien: { fr: "Entretien", en: "Maintenance", ar: "الصيانة", es: "Mantenimiento" },
  entretien_general: { fr: "Entretien général", en: "General maintenance", ar: "الصيانة العامة", es: "Mantenimiento general" },
  ascenseur: { fr: "Ascenseur", en: "Elevator", ar: "المصعد", es: "Ascensor" },
  gardiennage: { fr: "Gardiennage", en: "Security", ar: "الحراسة", es: "Vigilancia" },
  eau_electricite: { fr: "Eau et électricité", en: "Water and electricity", ar: "الماء والكهرباء", es: "Agua y electricidad" },
  eau: { fr: "Eau", en: "Water", ar: "الماء", es: "Agua" },
  electricite: { fr: "Électricité", en: "Electricity", ar: "الكهرباء", es: "Electricidad" },
  securite: { fr: "Sécurité", en: "Security services", ar: "الأمن", es: "Seguridad" },
  nettoyage: { fr: "Nettoyage", en: "Cleaning", ar: "التنظيف", es: "Limpieza" },
  jardin: { fr: "Jardin", en: "Garden", ar: "الحديقة", es: "Jardín" },
  assurance: { fr: "Assurance", en: "Insurance", ar: "التأمين", es: "Seguro" },
  travaux: { fr: "Travaux", en: "Works", ar: "الأشغال", es: "Obras" },
  honoraires_syndic: { fr: "Honoraires du syndic", en: "Management fees", ar: "أتعاب السانديك", es: "Honorarios del administrador" },
  frais_bancaires: { fr: "Frais bancaires", en: "Bank fees", ar: "المصاريف البنكية", es: "Gastos bancarios" },
  autre: { fr: "Autre", en: "Other", ar: "أخرى", es: "Otro" },
};
const categoryLabel = (c: string | null | undefined, lang: Lang) => (c ? CATEGORY_LABELS[c]?.[lang] ?? c.replace(/_/g, " ") : "—");

function mad(v: string | number, lang: Lang): string {
  const n = Number(v) || 0;
  try {
    return new Intl.NumberFormat(lang === "ar" ? "ar-MA" : lang === "en" ? "en-US" : lang === "es" ? "es-ES" : "fr-FR", {
      style: "currency",
      currency: "MAD",
      minimumFractionDigits: 2,
    }).format(n);
  } catch {
    return `${n.toFixed(2)} MAD`;
  }
}

/** "1 234,50" / "1234.5" → "1234.50", or null when invalid. */
function parseAmount(raw: string, allowNegative = false): string | null {
  const v = raw.replace(/\s/g, "").replace(",", ".");
  const re = allowNegative ? /^-?\d+(\.\d{1,2})?$/ : /^\d+(\.\d{1,2})?$/;
  if (!re.test(v) || Number(v) === 0) return null;
  return Number(v).toFixed(2);
}

const newKey = (prefix: string) => `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;

// Defined at module level: components declared inside the screen would be
// re-created on every render and remount the sheets, closing the keyboard
// after each keystroke on Android / iOS.
type Colors = ReturnType<typeof useColors>;

function Btn({ label, onPress, color, icon, busy }: { label: string; onPress: () => void; color: string; icon?: keyof typeof Feather.glyphMap; busy: boolean }) {
  return (
    <TouchableOpacity style={[styles.btn, { backgroundColor: color, opacity: busy ? 0.6 : 1 }]} onPress={onPress} disabled={busy}>
      {busy ? <ActivityIndicator size="small" color="#fff" /> : icon ? <Feather name={icon} size={14} color="#fff" /> : null}
      <Text style={styles.btnText}>{label}</Text>
    </TouchableOpacity>
  );
}

function Sheet({ visible, title, onClose, children, colors, bottomInset, closeLabel }: { visible: boolean; title: string; onClose: () => void; children: React.ReactNode; colors: Colors; bottomInset: number; closeLabel: string }) {
  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.background }} behavior="padding">
        <View style={[styles.sheetHeader, { borderBottomColor: colors.border }]}>
          <Text style={[styles.sheetTitle, { color: colors.foreground }]}>{title}</Text>
          <TouchableOpacity onPress={onClose} accessibilityLabel={closeLabel}>
            <Feather name="x" size={22} color={colors.foreground} />
          </TouchableOpacity>
        </View>
        <KeyboardAwareScrollViewCompat bottomOffset={24} contentContainerStyle={{ padding: 16, gap: 10, paddingBottom: bottomInset + 24 }} keyboardShouldPersistTaps="handled">
          {children}
        </KeyboardAwareScrollViewCompat>
      </KeyboardAvoidingView>
      <ToastContainer />
    </Modal>
  );
}

function Chips({ value, options, onChange, colors }: { value: string; options: { key: string; label: string }[]; onChange: (k: string) => void; colors: Colors }) {
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
      {options.map((o) => (
        <TouchableOpacity
          key={o.key}
          onPress={() => onChange(o.key)}
          style={[styles.chip, { borderColor: value === o.key ? colors.primary : colors.border, backgroundColor: value === o.key ? colors.primary + "18" : colors.card }]}
        >
          <Text style={{ color: value === o.key ? colors.primary : colors.foreground, fontFamily: "Inter_500Medium", fontSize: 13 }}>{o.label}</Text>
        </TouchableOpacity>
      ))}
    </View>
  );
}

function TresorerieInner() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const { lang } = useLanguage();
  const L = lang as Lang;
  const tr = (k: keyof typeof S) => S[k][L] ?? S[k].fr;
  const { showToast } = useToast();
  const canWrite = user?.role === "syndicate_admin" || user?.role === "treasurer";
  const canApprove = user?.role === "syndicate_admin" || user?.role === "president";

  // A notification may open a given tab (e.g. ?tab=expenses).
  const params = useLocalSearchParams<{ tab?: string }>();
  const [tab, setTab] = useState(params.tab && ["accounts", "journal", "expenses", "reconciliation"].includes(params.tab) ? params.tab : "accounts");
  const [accounts, setAccounts] = useState<any[]>([]);
  const [journal, setJournal] = useState<{ data: any[]; totals?: any; total?: number; page?: number; pages?: number }>({ data: [] });
  const [expenses, setExpenses] = useState<any[]>([]);
  const [expenseFilter, setExpenseFilter] = useState("all");
  const [bankId, setBankId] = useState<string | null>(null);
  const [lines, setLines] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [busy, setBusy] = useState(false);

  // Modals
  const [accountModal, setAccountModal] = useState(false);
  const [accountForm, setAccountForm] = useState({ kind: "bank", label: "", bankName: "", accountHolder: "", rib: "", openingBalance: "" });
  const [transferModal, setTransferModal] = useState(false);
  const [transferForm, setTransferForm] = useState({ fromAccountId: "", toAccountId: "", amount: "" });
  const [reverseTarget, setReverseTarget] = useState<any | null>(null);
  const [reason, setReason] = useState("");
  const [reverseKind, setReverseKind] = useState<"reversal" | "refund">("reversal");
  const [expenseModal, setExpenseModal] = useState(false);
  const [expenseForm, setExpenseForm] = useState({ label: "", category: "entretien", amount: "", supplierName: "", invoiceNumber: "", proofUrl: "" });
  const [payTarget, setPayTarget] = useState<any | null>(null);
  const [payForm, setPayForm] = useState({ paymentMethod: "virement", paymentReference: "", accountId: "" });
  const [rejectTarget, setRejectTarget] = useState<any | null>(null);
  // An expense entered by mistake (draft, submitted or approved) could only be cancelled through the API.
  const [cancelTarget, setCancelTarget] = useState<any | null>(null);
  const [importModal, setImportModal] = useState(false);
  const [importText, setImportText] = useState("");
  const [lineTarget, setLineTarget] = useState<any | null>(null);
  const [candidates, setCandidates] = useState<any[] | null>(null);
  const [lineMatches, setLineMatches] = useState<any[]>([]);
  const idemKey = useRef<string>("");

  const load = useCallback(async () => {
    setLoadError(false);
    try {
      const [acc, jr, ex] = await Promise.all([
        apiRequest<{ data: any[] }>("/treasury/accounts"),
        apiRequest<{ data: any[]; totals: any; total: number; page: number; pages: number }>("/treasury/journal?limit=100"),
        apiRequest<{ data: any[] }>("/expenses?limit=100"),
      ]);
      setAccounts(acc.data ?? []);
      setJournal({ data: jr.data ?? [], totals: jr.totals, total: jr.total, page: jr.page ?? 1, pages: jr.pages ?? 1 });
      setExpenses(ex.data ?? []);
      const firstBank = (acc.data ?? []).find((a) => a.kind === "bank" && a.status === "active");
      const selectedBank = bankId ?? firstBank?.id ?? null;
      setBankId(selectedBank);
      if (selectedBank) {
        // Every line of the account: an old line left unmatched must stay
        // reachable (the first page stopped at 100 lines).
        const all: any[] = [];
        for (let page = 1, pages = 1; page <= pages && page <= 50; page++) {
          const ln = await apiRequest<{ data: any[]; pages?: number }>(`/treasury/accounts/${selectedBank}/statement-lines?limit=200&page=${page}`);
          all.push(...(ln.data ?? []));
          pages = ln.pages ?? 1;
        }
        setLines(all);
      }
    } catch {
      setLoadError(true);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [bankId]);

  const loadMoreJournal = async () => {
    if (busy) return;
    const next = (journal.page ?? 1) + 1;
    setBusy(true);
    try {
      // Appended without reloading the screen (a reload starts again at page 1).
      const jr = await apiRequest<{ data: any[]; page: number; pages: number; total: number }>(`/treasury/journal?limit=100&page=${next}`);
      setJournal((j) => ({ ...j, data: [...j.data, ...(jr.data ?? []).filter((e) => !j.data.some((x) => x.id === e.id))], page: jr.page ?? next, pages: jr.pages ?? j.pages, total: jr.total ?? j.total }));
    } catch (e: any) {
      Alert.alert(tr("error"), e?.message || tr("loadError"));
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    load();
  }, [load]);

  const run = async (fn: () => Promise<unknown>, success?: string) => {
    if (busy) return false;
    setBusy(true);
    try {
      await fn();
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      showToast({ type: "success", title: tr("saved"), message: success ?? "" });
      await load();
      return true;
    } catch (e: any) {
      // Always the server's reason (insufficient cash, already paid, RIB invalid…)
      Alert.alert(tr("error"), e?.message || tr("loadError"));
      await load();
      return false;
    } finally {
      setBusy(false);
    }
  };

  const activeAccounts = accounts.filter((a) => a.status === "active");
  const totalBalance = accounts.reduce((s, a) => s + Number(a.balance || 0), 0);
  const filteredExpenses = useMemo(
    () => expenses.filter((e) => expenseFilter === "all" || e.status === expenseFilter),
    [expenses, expenseFilter],
  );

  // ─── Actions ────────────────────────────────────────────────────────────────
  const submitAccount = async () => {
    const f = accountForm;
    const opening = f.openingBalance.trim() ? parseAmount(f.openingBalance) : "0";
    if (f.label.trim().length < 2 || opening === null || (f.kind === "bank" && (!f.bankName.trim() || f.rib.replace(/\D/g, "").length !== 24))) {
      Alert.alert(tr("error"), tr("required"));
      return;
    }
    const ok = await run(() =>
      apiRequest("/treasury/accounts", "POST", {
        kind: f.kind,
        label: f.label.trim(),
        ...(f.kind === "bank" ? { bankName: f.bankName.trim(), rib: f.rib.replace(/\D/g, ""), accountHolder: f.accountHolder.trim() || undefined } : {}),
        openingBalance: opening === "0" ? 0 : opening,
      }),
    );
    if (ok) {
      setAccountModal(false);
      setAccountForm({ kind: "bank", label: "", bankName: "", accountHolder: "", rib: "", openingBalance: "" });
    }
  };

  const submitTransfer = async () => {
    const amount = parseAmount(transferForm.amount);
    if (!transferForm.fromAccountId || !transferForm.toAccountId || transferForm.fromAccountId === transferForm.toAccountId || !amount) {
      Alert.alert(tr("error"), tr("required"));
      return;
    }
    const ok = await run(() =>
      apiRequest("/treasury/transfers", "POST", { ...transferForm, amount }, undefined, { "Idempotency-Key": idemKey.current }),
    );
    if (ok) setTransferModal(false);
  };

  const submitReverse = async () => {
    if (!reverseTarget || reason.trim().length < 3) {
      Alert.alert(tr("error"), tr("required"));
      return;
    }
    const ok = await run(() => apiRequest(`/treasury/entries/${reverseTarget.id}/reverse`, "POST", { reason: reason.trim(), kind: reverseKind }));
    if (ok) {
      setReverseTarget(null);
      setReason("");
    }
  };

  const attachInvoice = async () => {
    try {
      const up = await pickAndUploadInvoice();
      if (up) setExpenseForm((f) => ({ ...f, proofUrl: up.objectPath }));
    } catch (e: any) {
      Alert.alert(tr("error"), e?.message || tr("loadError"));
    }
  };

  const submitExpense = async (draft: boolean) => {
    const f = expenseForm;
    const amount = parseAmount(f.amount);
    if (f.label.trim().length < 2 || !amount || !f.supplierName.trim() || !f.proofUrl) {
      Alert.alert(tr("error"), tr("required"));
      return;
    }
    const ok = await run(() =>
      apiRequest(
        "/expenses",
        "POST",
        { label: f.label.trim(), category: f.category, amount, supplierName: f.supplierName.trim(), invoiceNumber: f.invoiceNumber.trim() || undefined, proofUrl: f.proofUrl, draft },
        undefined,
        { "Idempotency-Key": idemKey.current },
      ),
    );
    if (ok) {
      setExpenseModal(false);
      setExpenseForm({ label: "", category: "entretien", amount: "", supplierName: "", invoiceNumber: "", proofUrl: "" });
    }
  };

  const submitPay = async () => {
    if (!payTarget) return;
    if (payForm.paymentMethod !== "especes" && !payForm.paymentReference.trim()) {
      Alert.alert(tr("error"), tr("required"));
      return;
    }
    const ok = await run(() =>
      apiRequest(`/expenses/${payTarget.id}/pay`, "POST", {
        paymentMethod: payForm.paymentMethod,
        paymentReference: payForm.paymentReference.trim() || undefined,
        accountId: payForm.accountId || undefined,
      }),
    );
    if (ok) setPayTarget(null);
  };

  const submitCancel = async () => {
    if (!cancelTarget || reason.trim().length < 3) {
      Alert.alert(tr("error"), tr("cancelReasonRequired"));
      return;
    }
    const ok = await run(() => apiRequest(`/expenses/${cancelTarget.id}/cancel`, "POST", { reason: reason.trim() }));
    if (ok) {
      setCancelTarget(null);
      setReason("");
    }
  };

  const submitReject = async () => {
    if (!rejectTarget || reason.trim().length < 3) {
      Alert.alert(tr("error"), tr("rejectReasonRequired"));
      return;
    }
    const ok = await run(() => apiRequest(`/expenses/${rejectTarget.id}/reject`, "POST", { reason: reason.trim() }));
    if (ok) {
      setRejectTarget(null);
      setReason("");
    }
  };

  const submitImport = async () => {
    if (!bankId) return;
    const parsed = importText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean)
      .map((l) => {
        const [date, amount, label, reference] = l.split(";").map((p) => p?.trim());
        return { valueDate: date, amount: parseAmount(amount ?? "", true), label, reference: reference || undefined };
      });
    if (parsed.length === 0 || parsed.some((l) => !/^\d{4}-\d{2}-\d{2}$/.test(l.valueDate ?? "") || !l.amount || !l.label)) {
      Alert.alert(tr("error"), tr("importHint"));
      return;
    }
    const ok = await run(() => apiRequest(`/treasury/accounts/${bankId}/statement-lines`, "POST", { lines: parsed }));
    if (ok) {
      setImportModal(false);
      setImportText("");
    }
  };

  const openLine = async (line: any) => {
    setLineTarget(line);
    setCandidates(null);
    setLineMatches([]);
    try {
      const res = await apiRequest<{ data: any[]; matches?: any[] }>(`/treasury/statement-lines/${line.id}/candidates`);
      setCandidates(res.data ?? []);
      setLineMatches(res.matches ?? []);
    } catch {
      setCandidates([]);
    }
  };

  const openFile = async (objectPath: string) => {
    try {
      await Linking.openURL(await ticketedUrl(`/storage${objectPath}`));
    } catch {
      Alert.alert(tr("error"), tr("loadError"));
    }
  };

  // ─── Render helpers ─────────────────────────────────────────────────────────
  const card = { backgroundColor: colors.card, borderColor: colors.border };
  const input = [styles.input, { backgroundColor: colors.card, borderColor: colors.border, color: colors.foreground }];
  const accountOptions = activeAccounts.map((a) => ({ key: a.id, label: `${a.label} (${mad(a.balance, L)})` }));

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <ScreenHeader title={tr("title")} subtitle={`${tr("balance")} : ${mad(totalBalance, L)}`} color={colors.teal} />
      <FilterChips
        options={[
          { key: "accounts", label: tr("accounts") },
          { key: "journal", label: tr("journal") },
          { key: "expenses", label: tr("expenses"), count: expenses.filter((e) => e.status === "submitted" || e.status === "approved").length || undefined },
          { key: "reconciliation", label: tr("reconciliation") },
        ]}
        value={tab}
        onChange={setTab}
       
      />
      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator color={colors.teal} />
        </View>
      ) : loadError ? (
        <ErrorState title={tr("loadError")} description="" retryLabel={tr("retry")} onRetry={() => { setLoading(true); load(); }} />
      ) : (
        <ScrollView
          contentContainerStyle={{ padding: 16, gap: 10, paddingBottom: insets.bottom + 40 }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} />}
        >
          {tab === "accounts" && (
            <>
              {canWrite && (
                <View style={styles.row}>
                  <Btn busy={busy} color={colors.primary} label={tr("newAccount")} icon="plus" onPress={() => setAccountModal(true)} />
                  {activeAccounts.length >= 2 && (
                    <Btn busy={busy}
                      label={tr("transfer")}
                      icon="repeat"
                      color={colors.teal}
                      onPress={() => {
                        idemKey.current = newKey("transfer");
                        setTransferForm({ fromAccountId: "", toAccountId: "", amount: "" });
                        setTransferModal(true);
                      }}
                    />
                  )}
                </View>
              )}
              {accounts.length === 0 ? (
                <Text style={[styles.empty, { color: colors.mutedForeground }]}>{tr("noAccount")}</Text>
              ) : (
                accounts.map((a) => (
                  <View key={a.id} style={[styles.card, card, a.status !== "active" && { opacity: 0.55 }]}>
                    <View style={styles.row}>
                      <Feather name={a.kind === "bank" ? "briefcase" : "archive"} size={18} color={colors.teal} />
                      <View style={{ flex: 1 }}>
                        <Text style={[styles.cardTitle, { color: colors.foreground }]}>
                          {a.label}{a.isDefault ? " ★" : ""}
                        </Text>
                        <Text style={[styles.cardSub, { color: colors.mutedForeground }]}>
                          {a.kind === "bank" ? `${a.bankName ?? tr("bank")} · ${a.ribMasked ?? ""}` : tr("cash")}
                        </Text>
                      </View>
                      <Text style={[styles.amount, { color: Number(a.balance) < 0 ? colors.danger : colors.foreground }]}>{mad(a.balance, L)}</Text>
                    </View>
                    <Text style={[styles.cardSub, { color: colors.mutedForeground }]}>
                      {tr("inflow")} {mad(a.inflow, L)} · {tr("outflow")} {mad(a.outflow, L)}
                      {a.unreconciledEntries ? ` · ${a.unreconciledEntries} ${tr("toMatch").toLowerCase()}` : ""}
                    </Text>
                    {canWrite && a.status === "active" ? (
                      <View style={{ flexDirection: "row", gap: 16, marginTop: 6 }}>
                        {!a.isDefault ? (
                          <TouchableOpacity
                            accessibilityRole="button"
                            disabled={busy}
                            onPress={() =>
                              Alert.alert(tr("makeDefaultTitle"), tr("makeDefaultBody"), [
                                { text: tr("cancel"), style: "cancel" },
                                { text: tr("makeDefault"), onPress: () => run(() => apiRequest(`/treasury/accounts/${a.id}`, "PATCH", { isDefault: true }), tr("defaultSet")) },
                              ])
                            }
                          >
                            <Text style={{ color: colors.tint, fontFamily: "Inter_600SemiBold", fontSize: 13 }}>★ {tr("makeDefault")}</Text>
                          </TouchableOpacity>
                        ) : null}
                        <TouchableOpacity
                          accessibilityRole="button"
                          disabled={busy}
                          onPress={() =>
                            Alert.alert(tr("closeTitle"), tr("closeBody"), [
                              { text: tr("cancel"), style: "cancel" },
                              { text: tr("closeAccount"), style: "destructive", onPress: () => run(() => apiRequest(`/treasury/accounts/${a.id}`, "PATCH", { status: "closed" }), tr("accountClosed")) },
                            ])
                          }
                        >
                          <Text style={{ color: colors.danger, fontFamily: "Inter_600SemiBold", fontSize: 13 }}>{tr("closeAccount")}</Text>
                        </TouchableOpacity>
                      </View>
                    ) : null}
                  </View>
                ))
              )}
            </>
          )}

          {tab === "journal" && (
            <>
              {journal.totals && (
                <Text style={[styles.cardSub, { color: colors.mutedForeground }]}>
                  {tr("inflow")} {mad(journal.totals.inflow, L)} · {tr("outflow")} {mad(journal.totals.outflow, L)}
                </Text>
              )}
              {journal.data.length === 0 ? (
                <Text style={[styles.empty, { color: colors.mutedForeground }]}>{tr("empty")}</Text>
              ) : (
                journal.data.map((e) => (
                  <TouchableOpacity
                    key={e.id}
                    style={[styles.card, card]}
                    disabled={!canWrite || !!e.reversedBy || e.sourceType === "reversal" || e.sourceType === "opening"}
                    onLongPress={() => {
                      setReverseTarget(e);
                      setReason("");
                      setReverseKind("reversal");
                    }}
                    onPress={() => {
                      setReverseTarget(e);
                      setReason("");
                      setReverseKind("reversal");
                    }}
                  >
                    <View style={styles.row}>
                      <View style={{ flex: 1 }}>
                        <Text style={[styles.cardTitle, { color: colors.foreground }]} numberOfLines={2}>{e.label}</Text>
                        <Text style={[styles.cardSub, { color: colors.mutedForeground }]}>
                          {e.entryNumber} · {formatDay(lang, e.entryDate)} · {e.accountLabel}
                        </Text>
                        <Text style={[styles.cardSub, { color: e.reversedBy ? colors.mutedForeground : e.reconciliation === "reconciled" ? colors.success : colors.mutedForeground }]}>
                          {e.reversedBy ? `${tr("reversed")} (${e.reversedBy})` : e.reconciliation === "reconciled" ? tr("reconciled") : ""}
                        </Text>
                      </View>
                      <Text style={[styles.amount, { color: e.direction === "in" ? colors.success : colors.danger }]}>
                        {e.direction === "in" ? "+" : "−"}{mad(e.amount, L)}
                      </Text>
                    </View>
                  </TouchableOpacity>
                ))
              )}
              {journal.total != null && journal.total > journal.data.length && (
                <>
                  <Text style={[styles.cardSub, { color: colors.mutedForeground, textAlign: "center" }]}>
                    {tr("shownOf").replace("{n}", String(journal.data.length)).replace("{total}", String(journal.total))}
                  </Text>
                  <Btn busy={busy} color={colors.primary} label={tr("showMore")} icon="chevrons-down" onPress={loadMoreJournal} />
                </>
              )}
            </>
          )}

          {tab === "expenses" && (
            <>
              {canWrite && (
                <Btn busy={busy}
                  color={colors.primary}
                  label={tr("newExpense")}
                  icon="plus"
                  onPress={() => {
                    idemKey.current = newKey("expense");
                    setExpenseModal(true);
                  }}
                />
              )}
              <Chips
                colors={colors}
                value={expenseFilter}
                onChange={setExpenseFilter}
                options={[
                  { key: "all", label: tr("all") },
                  { key: "draft", label: tr("st_draft") },
                  { key: "submitted", label: tr("st_submitted") },
                  { key: "approved", label: tr("st_approved") },
                  { key: "paid", label: tr("st_paid") },
                ]}
              />
              {filteredExpenses.length === 0 ? (
                <Text style={[styles.empty, { color: colors.mutedForeground }]}>{tr("empty")}</Text>
              ) : (
                filteredExpenses.map((x) => (
                  <View key={x.id} style={[styles.card, card]}>
                    <View style={styles.row}>
                      <View style={{ flex: 1 }}>
                        <Text style={[styles.cardTitle, { color: colors.foreground }]}>{x.label}</Text>
                        <Text style={[styles.cardSub, { color: colors.mutedForeground }]}>
                          {x.reference} · {x.supplierName ?? x.prestataireName ?? "—"} · {categoryLabel(x.category, L)}
                        </Text>
                        <Text style={[styles.cardSub, { color: x.status === "paid" ? colors.success : x.status === "rejected" || x.status === "cancelled" ? colors.danger : colors.warning }]}>
                          {tr(`st_${x.status}` as keyof typeof S)}
                          {x.rejectionReason ? ` — ${x.rejectionReason}` : ""}
                        </Text>
                      </View>
                      <Text style={[styles.amount, { color: colors.foreground }]}>{mad(x.amount, L)}</Text>
                    </View>
                    <View style={styles.row}>
                      <TouchableOpacity onPress={() => openFile(x.proofUrl)} style={styles.link}>
                        <Feather name="file-text" size={13} color={colors.primary} />
                        <Text style={{ color: colors.tint, fontSize: 12 }}>{tr("viewInvoice")}</Text>
                      </TouchableOpacity>
                      {canWrite && x.status === "draft" && (
                        <Btn busy={busy} label={tr("submit")} color={colors.primary} onPress={() => run(() => apiRequest(`/expenses/${x.id}/submit`, "POST"))} />
                      )}
                      {canApprove && x.status === "submitted" && (
                        <>
                          <Btn busy={busy} label={tr("approve")} color={colors.success} onPress={() => run(() => apiRequest(`/expenses/${x.id}/approve`, "POST"))} />
                          <Btn busy={busy} label={tr("reject")} color={colors.danger} onPress={() => { setRejectTarget(x); setReason(""); }} />
                        </>
                      )}
                      {canWrite && x.status === "approved" && (
                        <Btn busy={busy}
                          label={tr("pay")}
                          color={colors.teal}
                          onPress={() => {
                            setPayForm({ paymentMethod: "virement", paymentReference: "", accountId: "" });
                            setPayTarget(x);
                          }}
                        />
                      )}
                      {canWrite && ["draft", "submitted", "approved"].includes(x.status) && (
                        <Btn busy={busy} label={tr("cancel")} color={colors.danger} onPress={() => { setCancelTarget(x); setReason(""); }} />
                      )}
                    </View>
                  </View>
                ))
              )}
            </>
          )}

          {tab === "reconciliation" && (
            <>
              {!bankId ? (
                <Text style={[styles.empty, { color: colors.mutedForeground }]}>{tr("onlyBank")}</Text>
              ) : (
                <>
                  <Chips
                colors={colors}
                    value={bankId}
                    onChange={(k) => { setBankId(k); setLoading(true); }}
                    options={activeAccounts.filter((a) => a.kind === "bank").map((a) => ({ key: a.id, label: a.label }))}
                  />
                  <Btn busy={busy} color={colors.teal} label={tr("statements")} icon="book-open" onPress={() => router.push({ pathname: "/releves", params: { accountId: bankId } } as any)} />
                  {canWrite && <Btn busy={busy} color={colors.primary} label={tr("importStatement")} icon="upload" onPress={() => setImportModal(true)} />}
                  {lines.length === 0 ? (
                    <Text style={[styles.empty, { color: colors.mutedForeground }]}>{tr("empty")}</Text>
                  ) : (
                    lines.map((l) => (
                      <TouchableOpacity key={l.id} style={[styles.card, card]} onPress={() => canWrite && openLine(l)} disabled={!canWrite}>
                        <View style={styles.row}>
                          <View style={{ flex: 1 }}>
                            <Text style={[styles.cardTitle, { color: colors.foreground }]}>{l.label}</Text>
                            <Text style={[styles.cardSub, { color: colors.mutedForeground }]}>
                              {formatDay(lang, l.valueDate)}{l.reference ? ` · ${l.reference}` : ""} · {tr(`ln_${l.status}` as keyof typeof S)}
                            </Text>
                            {l.note ? <Text style={[styles.cardSub, { color: colors.danger }]}>{l.note}</Text> : null}
                          </View>
                          <Text style={[styles.amount, { color: Number(l.amount) > 0 ? colors.success : colors.danger }]}>{mad(l.amount, L)}</Text>
                        </View>
                      </TouchableOpacity>
                    ))
                  )}
                </>
              )}
            </>
          )}
        </ScrollView>
      )}

      {/* New account */}
      <Sheet colors={colors} bottomInset={insets.bottom} closeLabel={tr("cancel")} visible={accountModal} title={tr("newAccount")} onClose={() => setAccountModal(false)}>
        <Chips colors={colors} value={accountForm.kind} onChange={(k) => setAccountForm((f) => ({ ...f, kind: k }))} options={[{ key: "bank", label: tr("bank") }, { key: "cash", label: tr("cash") }]} />
        <TextInput style={input} placeholder={tr("label")} placeholderTextColor={colors.mutedForeground} value={accountForm.label} onChangeText={(v) => setAccountForm((f) => ({ ...f, label: v }))} />
        {accountForm.kind === "bank" && (
          <>
            <TextInput style={input} placeholder={tr("bankName")} placeholderTextColor={colors.mutedForeground} value={accountForm.bankName} onChangeText={(v) => setAccountForm((f) => ({ ...f, bankName: v }))} />
            <TextInput style={input} placeholder={tr("holder")} placeholderTextColor={colors.mutedForeground} value={accountForm.accountHolder} onChangeText={(v) => setAccountForm((f) => ({ ...f, accountHolder: v }))} />
            <TextInput style={input} placeholder={tr("rib")} placeholderTextColor={colors.mutedForeground} keyboardType="number-pad" maxLength={30} value={accountForm.rib} onChangeText={(v) => setAccountForm((f) => ({ ...f, rib: v }))} />
          </>
        )}
        <TextInput style={input} placeholder={tr("opening")} placeholderTextColor={colors.mutedForeground} keyboardType="decimal-pad" value={accountForm.openingBalance} onChangeText={(v) => setAccountForm((f) => ({ ...f, openingBalance: v }))} />
        <Btn busy={busy} color={colors.primary} label={tr("save")} icon="check" onPress={submitAccount} />
      </Sheet>

      {/* Internal transfer */}
      <Sheet colors={colors} bottomInset={insets.bottom} closeLabel={tr("cancel")} visible={transferModal} title={tr("transfer")} onClose={() => setTransferModal(false)}>
        <Text style={[styles.cardSub, { color: colors.mutedForeground }]}>{tr("from")}</Text>
        <Chips colors={colors} value={transferForm.fromAccountId} onChange={(k) => setTransferForm((f) => ({ ...f, fromAccountId: k }))} options={accountOptions} />
        <Text style={[styles.cardSub, { color: colors.mutedForeground }]}>{tr("to")}</Text>
        <Chips colors={colors} value={transferForm.toAccountId} onChange={(k) => setTransferForm((f) => ({ ...f, toAccountId: k }))} options={accountOptions} />
        <TextInput style={input} placeholder={tr("amount")} placeholderTextColor={colors.mutedForeground} keyboardType="decimal-pad" value={transferForm.amount} onChangeText={(v) => setTransferForm((f) => ({ ...f, amount: v }))} />
        <Btn busy={busy} color={colors.primary} label={tr("save")} icon="check" onPress={submitTransfer} />
      </Sheet>

      {/* Reverse a journal entry */}
      <Sheet colors={colors} bottomInset={insets.bottom} closeLabel={tr("cancel")} visible={!!reverseTarget} title={tr("reverse")} onClose={() => setReverseTarget(null)}>
        {reverseTarget && (
          <Text style={[styles.cardTitle, { color: colors.foreground }]}>
            {reverseTarget.entryNumber} — {reverseTarget.label} ({mad(reverseTarget.amount, L)})
          </Text>
        )}
        <Chips colors={colors} value={reverseKind} onChange={(k) => setReverseKind(k as "reversal" | "refund")} options={[{ key: "reversal", label: tr("kindReversal") }, { key: "refund", label: tr("kindRefund") }]} />
        <TextInput style={[...input, { minHeight: 80 }]} multiline placeholder={tr("reverseReason")} placeholderTextColor={colors.mutedForeground} value={reason} onChangeText={setReason} />
        <Btn busy={busy} label={tr("reverse")} color={colors.danger} icon="rotate-ccw" onPress={submitReverse} />
      </Sheet>

      {/* New expense */}
      <Sheet colors={colors} bottomInset={insets.bottom} closeLabel={tr("cancel")} visible={expenseModal} title={tr("newExpense")} onClose={() => setExpenseModal(false)}>
        <TextInput style={input} placeholder={tr("label")} placeholderTextColor={colors.mutedForeground} value={expenseForm.label} onChangeText={(v) => setExpenseForm((f) => ({ ...f, label: v }))} />
        <TextInput style={input} placeholder={tr("supplier")} placeholderTextColor={colors.mutedForeground} value={expenseForm.supplierName} onChangeText={(v) => setExpenseForm((f) => ({ ...f, supplierName: v }))} />
        <TextInput style={input} placeholder={tr("amount")} placeholderTextColor={colors.mutedForeground} keyboardType="decimal-pad" value={expenseForm.amount} onChangeText={(v) => setExpenseForm((f) => ({ ...f, amount: v }))} />
        <TextInput style={input} placeholder={tr("invoiceNumber")} placeholderTextColor={colors.mutedForeground} value={expenseForm.invoiceNumber} onChangeText={(v) => setExpenseForm((f) => ({ ...f, invoiceNumber: v }))} />
        <Text style={[styles.cardSub, { color: colors.mutedForeground }]}>{tr("category")}</Text>
        <Chips colors={colors} value={expenseForm.category} onChange={(k) => setExpenseForm((f) => ({ ...f, category: k }))} options={EXPENSE_CATEGORIES.map((c) => ({ key: c, label: categoryLabel(c, L) }))} />
        <TouchableOpacity style={[styles.card, card, styles.row]} onPress={attachInvoice}>
          <Feather name={expenseForm.proofUrl ? "check-circle" : "paperclip"} size={16} color={expenseForm.proofUrl ? colors.success : colors.primary} />
          <Text style={{ color: colors.foreground }}>{expenseForm.proofUrl ? tr("invoiceAttached") : tr("attachInvoice")}</Text>
        </TouchableOpacity>
        <Btn busy={busy} color={colors.primary} label={tr("submitForApproval")} icon="send" onPress={() => submitExpense(false)} />
        <Btn busy={busy} color="#6A6680" label={tr("saveDraft")} icon="edit-3" onPress={() => submitExpense(true)} />
      </Sheet>

      {/* Pay an approved expense */}
      <Sheet colors={colors} bottomInset={insets.bottom} closeLabel={tr("cancel")} visible={!!payTarget} title={tr("pay")} onClose={() => setPayTarget(null)}>
        {payTarget && <Text style={[styles.cardTitle, { color: colors.foreground }]}>{payTarget.reference} — {mad(payTarget.amount, L)}</Text>}
        <Text style={[styles.cardSub, { color: colors.mutedForeground }]}>{tr("method")}</Text>
        <Chips
                colors={colors}
          value={payForm.paymentMethod}
          onChange={(k) => setPayForm((f) => ({ ...f, paymentMethod: k }))}
          options={[
            { key: "virement", label: tr("methodTransfer") },
            { key: "cheque", label: tr("methodCheque") },
            { key: "prelevement", label: tr("methodDirectDebit") },
            { key: "especes", label: tr("cash") },
          ]}
        />
        {payForm.paymentMethod !== "especes" && (
          <TextInput style={input} placeholder={tr("paymentRef")} placeholderTextColor={colors.mutedForeground} value={payForm.paymentReference} onChangeText={(v) => setPayForm((f) => ({ ...f, paymentReference: v }))} />
        )}
        <Text style={[styles.cardSub, { color: colors.mutedForeground }]}>{tr("account")}</Text>
        <Chips colors={colors} value={payForm.accountId} onChange={(k) => setPayForm((f) => ({ ...f, accountId: k }))} options={accountOptions} />
        <Btn busy={busy} label={tr("pay")} icon="check" color={colors.teal} onPress={submitPay} />
      </Sheet>

      {/* Reject an expense */}
      <Sheet colors={colors} bottomInset={insets.bottom} closeLabel={tr("cancel")} visible={!!rejectTarget} title={tr("reject")} onClose={() => setRejectTarget(null)}>
        <TextInput style={[...input, { minHeight: 80 }]} multiline placeholder={tr("rejectReason")} placeholderTextColor={colors.mutedForeground} value={reason} onChangeText={setReason} />
        <Btn busy={busy} label={tr("reject")} color={colors.danger} onPress={submitReject} />
      </Sheet>

      {/* Cancel an expense */}
      <Sheet colors={colors} bottomInset={insets.bottom} closeLabel={tr("cancel")} visible={!!cancelTarget} title={tr("cancelExpense")} onClose={() => setCancelTarget(null)}>
        <TextInput style={[...input, { minHeight: 80 }]} multiline placeholder={tr("cancelReason")} placeholderTextColor={colors.mutedForeground} value={reason} onChangeText={setReason} />
        <Btn busy={busy} label={tr("cancelExpense")} color={colors.danger} onPress={submitCancel} />
      </Sheet>

      {/* Import a bank statement */}
      <Sheet colors={colors} bottomInset={insets.bottom} closeLabel={tr("cancel")} visible={importModal} title={tr("importStatement")} onClose={() => setImportModal(false)}>
        <Text style={[styles.cardSub, { color: colors.mutedForeground }]}>{tr("importHint")}</Text>
        <TextInput style={[...input, { minHeight: 160, textAlignVertical: "top" }]} multiline autoCapitalize="none" value={importText} onChangeText={setImportText} />
        <Btn busy={busy} color={colors.primary} label={tr("import")} icon="upload" onPress={submitImport} />
      </Sheet>

      {/* Match a statement line */}
      <Sheet colors={colors} bottomInset={insets.bottom} closeLabel={tr("cancel")} visible={!!lineTarget} title={tr("match")} onClose={() => setLineTarget(null)}>
        {lineTarget && (
          <Text style={[styles.cardTitle, { color: colors.foreground }]}>
            {formatDay(lang, lineTarget.valueDate)} · {lineTarget.label} · {mad(lineTarget.amount, L)}
          </Text>
        )}
        {lineMatches.length > 0 && (
          <>
            <Text style={[styles.cardSub, { color: colors.mutedForeground }]}>{tr("lineMatches")}</Text>
            {lineMatches.map((m) => (
              <View key={m.id} style={[styles.card, card, styles.row]}>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.cardTitle, { color: colors.foreground }]}>{m.entryNumber} · {formatDay(lang, m.entryDate)}</Text>
                  <Text style={[styles.cardSub, { color: colors.mutedForeground }]}>{m.label} · {mad(m.amount, L)}</Text>
                </View>
                <Btn busy={busy} label={tr("unmatch")} color={colors.danger} icon="x-circle"
                  onPress={() => Alert.alert(tr("unmatch"), tr("unmatchConfirm"), [
                    { text: tr("cancel"), style: "cancel" },
                    { text: tr("unmatch"), style: "destructive", onPress: async () => {
                      const ok = await run(() => apiRequest(`/treasury/reconciliation/matches/${m.id}`, "DELETE"));
                      if (ok) setLineTarget(null);
                    } },
                  ])}
                />
              </View>
            ))}
          </>
        )}
        {lineTarget && (lineTarget.status === "anomaly" || lineTarget.status === "ignored") && (
          <Btn busy={busy} label={tr("resetLine")} color={colors.primary} icon="rotate-ccw"
            onPress={async () => {
              const ok = await run(() => apiRequest(`/treasury/statement-lines/${lineTarget.id}/status`, "POST", { status: "unmatched" }));
              if (ok) setLineTarget(null);
            }}
          />
        )}
        {lineTarget && ["unmatched", "partial"].includes(lineTarget.status) && (<>
        <Text style={[styles.cardSub, { color: colors.mutedForeground }]}>{tr("candidates")}</Text>
        {candidates === null ? (
          <ActivityIndicator />
        ) : candidates.length === 0 ? (
          <Text style={[styles.cardSub, { color: colors.mutedForeground }]}>{tr("noCandidate")}</Text>
        ) : (
          candidates.map((c) => (
            <TouchableOpacity
              key={c.id}
              style={[styles.card, card]}
              disabled={busy}
              onPress={async () => {
                const ok = await run(() => apiRequest("/treasury/reconciliation/matches", "POST", { statementLineId: lineTarget.id, ledgerEntryId: c.id }));
                if (ok) setLineTarget(null);
              }}
            >
              <Text style={[styles.cardTitle, { color: colors.foreground }]}>{c.entry_number} · {formatDay(lang, c.entry_date)}</Text>
              <Text style={[styles.cardSub, { color: colors.mutedForeground }]}>{c.label} · {mad(c.remaining, L)}</Text>
            </TouchableOpacity>
          ))
        )}
        <TextInput style={[...input, { minHeight: 70 }]} multiline placeholder={tr("anomalyNote")} placeholderTextColor={colors.mutedForeground} value={reason} onChangeText={setReason} />
        <Btn busy={busy}
          label={tr("anomaly")}
          color={colors.warning}
          icon="alert-triangle"
          onPress={async () => {
            if (!lineTarget || reason.trim().length < 3) {
              Alert.alert(tr("error"), tr("anomalyNote"));
              return;
            }
            const ok = await run(() => apiRequest(`/treasury/statement-lines/${lineTarget.id}/status`, "POST", { status: "anomaly", note: reason.trim() }));
            if (ok) {
              setLineTarget(null);
              setReason("");
            }
          }}
        />
        </>)}
      </Sheet>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: "center", justifyContent: "center", padding: 32 },
  row: { flexDirection: "row", alignItems: "center", gap: 10, flexWrap: "wrap" },
  card: { borderWidth: 1, borderRadius: 14, padding: 14, gap: 6 },
  cardTitle: { fontSize: 14, fontFamily: "Inter_600SemiBold" },
  cardSub: { fontSize: 12, fontFamily: "Inter_400Regular" },
  amount: { fontSize: 15, fontFamily: "Inter_700Bold" },
  empty: { textAlign: "center", paddingVertical: 32, fontSize: 13, fontFamily: "Inter_400Regular" },
  btn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, paddingHorizontal: 14, paddingVertical: 10, borderRadius: 10, minHeight: 40 },
  btnText: { color: "#fff", fontSize: 13, fontFamily: "Inter_600SemiBold" },
  input: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, fontSize: 14, fontFamily: "Inter_400Regular" },
  chip: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 7 },
  link: { flexDirection: "row", alignItems: "center", gap: 4, marginRight: "auto" },
  sheetHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", padding: 16, borderBottomWidth: 1 },
  sheetTitle: { fontSize: 17, fontFamily: "Inter_700Bold" },
});
