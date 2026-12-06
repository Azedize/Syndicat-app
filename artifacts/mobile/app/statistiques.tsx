import { Feather } from "@expo/vector-icons";
import ScreenHeader from "@/components/ScreenHeader";
import * as Haptics from "expo-haptics";
import { router } from "expo-router";
import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Platform,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAuth } from "@/context/AuthContext";
import { useData } from "@/context/DataContext";
import { useBreakpoints } from "@/hooks/useBreakpoints";
import { useColors } from "@/hooks/useColors";
import { useRequireRole } from "@/hooks/useRequireRole";
import { useLanguage } from "@/context/LanguageContext";
import FilterTabs from "@/components/FilterTabs";
import { ErrorState, LoadingState } from "@/components/DataState";
import { statistics, type PlatformStats } from "@/features/statistics/api";
import { currencyUnit } from "@/lib/currency";

type Tab = "global" | "syndicats" | "finance" | "marketplace";

const STRINGS = {
  title: {
    fr: "Statistiques",
    en: "Statistics",
    ar: "الإحصائيات",
    es: "Estadísticas",
  },
  exportTitle: {
    fr: "Export",
    en: "Export",
    ar: "تصدير",
    es: "Exportar",
  },
  exportSuccess: {
    fr: "Rapport exporté en PDF.",
    en: "Report exported to PDF.",
    ar: "تم تصدير التقرير بصيغة PDF.",
    es: "Informe exportado a PDF.",
  },
  tabGlobal: {
    fr: "Vue globale",
    en: "Global View",
    ar: "نظرة عامة",
    es: "Vista Global",
  },
  tabSyndicates: {
    fr: "Syndicats",
    en: "Syndicates",
    ar: "النقابات",
    es: "Sindicatos",
  },
  tabFinance: {
    fr: "Finance",
    en: "Finance",
    ar: "المالية",
    es: "Finanzas",
  },
  tabMarketplace: {
    fr: "Marketplace",
    en: "Marketplace",
    ar: "السوق",
    es: "Mercado",
  },
  month: {
    fr: "Mois",
    en: "Month",
    ar: "شهر",
    es: "Mes",
  },
  quarter: {
    fr: "Trimestre",
    en: "Quarter",
    ar: "ربع سنة",
    es: "Trimestre",
  },
  year: {
    fr: "Année",
    en: "Year",
    ar: "سنة",
    es: "Año",
  },
  totalMembers: {
    fr: "Total membres",
    en: "Total members",
    ar: "إجمالي الأعضاء",
    es: "Total de miembros",
  },
  activeSyndicates: {
    fr: "Syndicats actifs",
    en: "Active syndicates",
    ar: "النقابات النشطة",
    es: "Sindicatos activos",
  },
  totalRevenue: {
    fr: "Revenus totaux (MAD)",
    en: "Total revenue (MAD)",
    ar: "إجمالي الإيرادات (درهم)",
    es: "Ingresos totales (MAD)",
  },
  saasSubscriptions: {
    fr: "Abonnements SaaS",
    en: "SaaS subscriptions",
    ar: "اشتراكات SaaS",
    es: "Suscripciones SaaS",
  },
  perYear: {
    fr: "/an",
    en: "/year",
    ar: "/سنة",
    es: "/año",
  },
  cotisationRate: {
    fr: "Taux cotisations",
    en: "Cotisation rate",
    ar: "معدل الاشتراكات",
    es: "Tasa de cotización",
  },
  deliveredOrders: {
    fr: "Commandes livrées",
    en: "Delivered orders",
    ar: "الطلبات المسلمة",
    es: "Pedidos entregados",
  },
  marketplaceProducts: {
    fr: "Produits marketplace",
    en: "Marketplace products",
    ar: "منتجات السوق",
    es: "Productos del mercado",
  },
  openTickets: {
    fr: "Tickets ouverts",
    en: "Open tickets",
    ar: "التذاكر المفتوحة",
    es: "Tickets abiertos",
  },
  revenueMAD: {
    fr: "Revenus (MAD)",
    en: "Revenue (MAD)",
    ar: "الإيرادات (درهم)",
    es: "Ingresos (MAD)",
  },
  noData: {
    fr: "Aucune donnée",
    en: "No data",
    ar: "لا توجد بيانات",
    es: "Sin datos",
  },
  period6Months: { fr: "6 derniers mois", en: "Last 6 months", ar: "آخر 6 أشهر", es: "Últimos 6 meses" },
  period4Quarters: { fr: "4 derniers trimestres", en: "Last 4 quarters", ar: "آخر 4 أرباع", es: "Últimos 4 trimestres" },
  period12Months: { fr: "12 derniers mois", en: "Last 12 months", ar: "آخر 12 شهراً", es: "Últimos 12 meses" },
  lastMonths: {
    fr: "Derniers mois",
    en: "Last months",
    ar: "الأشهر الأخيرة",
    es: "Últimos meses",
  },
  byQuarter: {
    fr: "Par trimestre",
    en: "By quarter",
    ar: "حسب الربع",
    es: "Por trimestre",
  },
  annual: {
    fr: "Annuel",
    en: "Annual",
    ar: "سنوي",
    es: "Anual",
  },
  dataAfterTransactions: {
    fr: "Données disponibles après enregistrement de transactions",
    en: "Data available after recording transactions",
    ar: "البيانات متاحة بعد تسجيل المعاملات",
    es: "Datos disponibles tras registrar transacciones",
  },
  newMemberships: {
    fr: "Nouvelles adhésions",
    en: "New memberships",
    ar: "عضويات جديدة",
    es: "Nuevas membresías",
  },
  last6Months: {
    fr: "6 derniers mois",
    en: "Last 6 months",
    ar: "آخر 6 أشهر",
    es: "Últimos 6 meses",
  },
  dataAfterMembers: {
    fr: "Données disponibles après ajout de membres",
    en: "Data available after adding members",
    ar: "البيانات متاحة بعد إضافة الأعضاء",
    es: "Datos disponibles tras añadir miembros",
  },
  totalMembersCount: {
    fr: "Membres total",
    en: "Total members",
    ar: "إجمالي الأعضاء",
    es: "Total de miembros",
  },
  syndicatesBySize: {
    fr: "SYNDICATS PAR TAILLE",
    en: "SYNDICATES BY SIZE",
    ar: "النقابات حسب الحجم",
    es: "SINDICATOS POR TAMAÑO",
  },
  noSyndicate: {
    fr: "Aucun syndicat enregistré",
    en: "No syndicates registered",
    ar: "لم يتم تسجيل أي نقابة",
    es: "Ningún sindicato registrado",
  },
  membersLabel: {
    fr: "membres",
    en: "members",
    ar: "أعضاء",
    es: "miembros",
  },
  active: {
    fr: "Actif",
    en: "Active",
    ar: "نشط",
    es: "Activo",
  },
  inactive: {
    fr: "Inactif",
    en: "Inactive",
    ar: "غير نشط",
    es: "Inactivo",
  },
  revenueLabel: {
    fr: "Recettes (MAD)",
    en: "Revenue (MAD)",
    ar: "الإيرادات (درهم)",
    es: "Ingresos (MAD)",
  },
  expensesLabel: {
    fr: "Dépenses (MAD)",
    en: "Expenses (MAD)",
    ar: "المصاريف (درهم)",
    es: "Gastos (MAD)",
  },
  netBalance: {
    fr: "Solde net",
    en: "Net balance",
    ar: "صافي الرصيد",
    es: "Saldo neto",
  },
  activeSubscriptions: {
    fr: "Abonnements actifs",
    en: "Active subscriptions",
    ar: "الاشتراكات النشطة",
    es: "Suscripciones activas",
  },
  revenueVsExpenses: {
    fr: "Revenus vs Dépenses (MAD)",
    en: "Revenue vs Expenses (MAD)",
    ar: "الإيرادات مقابل المصاريف (درهم)",
    es: "Ingresos vs Gastos (MAD)",
  },
  revenueArrow: {
    fr: "▲ Recettes",
    en: "▲ Revenue",
    ar: "▲ الإيرادات",
    es: "▲ Ingresos",
  },
  expensesArrow: {
    fr: "▼ Dépenses",
    en: "▼ Expenses",
    ar: "▼ المصاريف",
    es: "▼ Gastos",
  },
  saasByPlan: {
    fr: "Abonnements SaaS par plan",
    en: "SaaS subscriptions by plan",
    ar: "اشتراكات SaaS حسب الخطة",
    es: "Suscripciones SaaS por plan",
  },
  syndicate: {
    fr: "syndicat",
    en: "syndicate",
    ar: "نقابة",
    es: "sindicato",
  },
  syndicates: {
    fr: "syndicats",
    en: "syndicates",
    ar: "نقابات",
    es: "sindicatos",
  },
  activeProducts: {
    fr: "Produits actifs",
    en: "Active products",
    ar: "المنتجات النشطة",
    es: "Productos activos",
  },
  totalOrders: {
    fr: "Commandes totales",
    en: "Total orders",
    ar: "إجمالي الطلبات",
    es: "Total de pedidos",
  },
  delivered: {
    fr: "Livrées",
    en: "Delivered",
    ar: "تم التوصيل",
    es: "Entregado",
  },
  pendingValidation: {
    fr: "En attente validation",
    en: "Pending validation",
    ar: "في انتظار التحقق",
    es: "Pendiente de validación",
  },
  ordersByStatus: {
    fr: "Commandes par statut",
    en: "Orders by status",
    ar: "الطلبات حسب الحالة",
    es: "Pedidos por estado",
  },
  statusPending: {
    fr: "En attente",
    en: "Pending",
    ar: "قيد الانتظار",
    es: "Pendiente",
  },
  statusConfirmed: {
    fr: "Confirmé",
    en: "Confirmed",
    ar: "تم التأكيد",
    es: "Confirmado",
  },
  statusShipped: {
    fr: "Expédié",
    en: "Shipped",
    ar: "تم الشحن",
    es: "Enviado",
  },
  statusDelivered: {
    fr: "Livré",
    en: "Delivered",
    ar: "تم التوصيل",
    es: "Entregado",
  },
  statusCancelled: {
    fr: "Annulé",
    en: "Cancelled",
    ar: "ملغى",
    es: "Cancelado",
  },
  topProducts: {
    fr: "Top produits",
    en: "Top products",
    ar: "أهم المنتجات",
    es: "Mejores productos",
  },
  noProduct: {
    fr: "Aucun produit",
    en: "No products",
    ar: "لا توجد منتجات",
    es: "Ningún producto",
  },
  enterprise: {
    fr: "Enterprise",
    en: "Enterprise",
    ar: "مؤسسة",
    es: "Enterprise",
  },
  pro: {
    fr: "Pro",
    en: "Pro",
    ar: "احترافي",
    es: "Pro",
  },
  essential: {
    fr: "Essentiel",
    en: "Essential",
    ar: "أساسي",
    es: "Esencial",
  },
  dataLoadingTitle: {
    fr: "Synchronisation des statistiques",
    en: "Syncing statistics",
    ar: "جارٍ مزامنة الإحصائيات",
    es: "Sincronizando estadísticas",
  },
  dataLoadingDescription: {
    fr: "Nous récupérons les indicateurs autorisés pour votre espace.",
    en: "We are retrieving the indicators available to your space.",
    ar: "نسترجع المؤشرات المسموح بها لمساحتك.",
    es: "Estamos recuperando los indicadores disponibles para su espacio.",
  },
  dataUnavailableTitle: {
    fr: "Statistiques indisponibles",
    en: "Statistics unavailable",
    ar: "الإحصائيات غير متاحة",
    es: "Estadísticas no disponibles",
  },
  dataUnavailableDescription: {
    fr: "Les indicateurs ne peuvent pas être synchronisés pour le moment. Vérifiez votre connexion puis réessayez.",
    en: "The indicators cannot be synchronized right now. Check your connection and try again.",
    ar: "لا يمكن مزامنة المؤشرات حالياً. تحقق من اتصالك ثم أعد المحاولة.",
    es: "Los indicadores no se pueden sincronizar ahora. Compruebe su conexión e inténtelo de nuevo.",
  },
  retry: {
    fr: "Réessayer",
    en: "Try again",
    ar: "إعادة المحاولة",
    es: "Reintentar",
  },
};

function MiniBar({
  value,
  max,
  color,
}: {
  value: number;
  max: number;
  color: string;
}) {
  const pct =
    max > 0 ? Math.max(Math.round((value / max) * 100), value > 0 ? 2 : 0) : 0;
  return (
    <View
      style={{
        flex: 1,
        height: 6,
        borderRadius: 3,
        // Neutral track, readable on both themes (no colours prop here).
        backgroundColor: "rgba(128,128,128,0.22)",
        overflow: "hidden",
      }}
    >
      <View
        style={{
          width: `${pct}%` as any,
          height: "100%",
          backgroundColor: color,
          borderRadius: 3,
        }}
      />
    </View>
  );
}

function BarChart({
  data,
  color,
}: {
  data: { label: string; value: number }[];
  color: string;
}) {
  const colors = useColors();
  const max = Math.max(...data.map((d) => d.value), 1);
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "flex-end",
        height: 120,
        gap: 6,
        paddingTop: 8,
      }}
    >
      {data.map((d, i) => {
        const pct = Math.max(
          Math.round((d.value / max) * 100),
          d.value > 0 ? 4 : 0,
        );
        return (
          <View key={i} style={{ flex: 1, alignItems: "center", gap: 4 }}>
            <Text
              style={{
                fontSize: 8,
                fontFamily: "Inter_700Bold",
                color: colors.mutedForeground,
              }}
            >
              {(() => {
                const v = Number.isFinite(d.value) ? d.value : 0;
                return v > 999 ? `${(v / 1000).toFixed(0)}k` : `${v}`;
              })()}
            </Text>
            <View
              style={{ flex: 1, width: "100%", justifyContent: "flex-end" }}
            >
              <View
                style={{
                  width: "100%",
                  height: `${pct}%` as any,
                  backgroundColor: color,
                  borderTopLeftRadius: 5,
                  borderTopRightRadius: 5,
                  opacity: d.value === 0 ? 0.2 : 1,
                }}
              />
            </View>
            <Text
              style={{
                fontSize: 9,
                fontFamily: "Inter_400Regular",
                color: colors.mutedForeground,
                textAlign: "center",
              }}
            >
              {d.label}
            </Text>
          </View>
        );
      })}
    </View>
  );
}

function KpiCard({
  label,
  value,
  sub,
  icon,
  color,
  trend,
}: {
  label: string;
  value: string;
  sub?: string;
  icon: keyof typeof Feather.glyphMap;
  color: string;
  trend?: string;
}) {
  const colors = useColors();
  return (
    <View
      style={[
        kpiStyles.card,
        { backgroundColor: colors.card, borderColor: colors.border },
      ]}
    >
      <View style={[kpiStyles.iconWrap, { backgroundColor: color + "18" }]}>
        <Feather name={icon} size={20} color={color} />
      </View>
      <Text style={[kpiStyles.value, { color: colors.foreground }]}>
        {value}
      </Text>
      <Text style={[kpiStyles.label, { color: colors.mutedForeground }]}>
        {label}
      </Text>
      {trend && (
        <View
          style={[
            kpiStyles.trendBadge,
            {
              backgroundColor: trend.startsWith("+")
                ? "#13976C18"
                : "#C8323C18",
            },
          ]}
        >
          <Feather
            name={trend.startsWith("+") ? "trending-up" : "trending-down"}
            size={10}
            color={trend.startsWith("+") ? "#13976C" : "#C8323C"}
          />
          <Text
            style={[
              kpiStyles.trendText,
              { color: trend.startsWith("+") ? "#13976C" : "#C8323C" },
            ]}
          >
            {trend}
          </Text>
        </View>
      )}
      {sub && (
        <Text style={[kpiStyles.sub, { color: colors.mutedForeground }]}>
          {sub}
        </Text>
      )}
    </View>
  );
}

const kpiStyles = StyleSheet.create({
  card: {
    flex: 1,
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
    gap: 6,
    minWidth: 140,
  },
  iconWrap: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  value: { fontSize: 20, fontFamily: "Fraunces_600SemiBold" },
  label: { fontSize: 11, fontFamily: "Inter_500Medium", lineHeight: 16 },
  trendBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 20,
    alignSelf: "flex-start",
  },
  trendText: { fontSize: 10, fontFamily: "Inter_700Bold" },
  sub: { fontSize: 10, fontFamily: "Inter_400Regular" },
});

// The buttons used to cut the same 6-month series (4, 3 or 6 bars) under « month »,
// « quarter » and « year ». Now: 6 months, 4 quarters, 12 months, named in the reader's language.
function sliceForPeriod(
  data: { label: string; key?: string; value: number }[],
  period: "month" | "quarter" | "year",
  lang: string,
) {
  const monthName = (key: string | undefined, fallback: string) => {
    if (!key) return fallback;
    const d = new Date(`${key}-15T12:00:00Z`);
    try { return d.toLocaleDateString(lang === "ar" ? "ar-MA" : lang, { month: "short", timeZone: "UTC" }); } catch { return fallback; }
  };
  if (period === "quarter") {
    const quarters: { label: string; value: number }[] = [];
    const index = new Map<string, number>();
    for (const p of data) {
      if (!p.key) continue;
      const [y, m] = p.key.split("-").map(Number);
      const q = `${lang === "fr" ? "T" : lang === "es" ? "T" : lang === "ar" ? "ر" : "Q"}${Math.ceil(m / 3)} ${String(y).slice(2)}`;
      if (!index.has(q)) { index.set(q, quarters.length); quarters.push({ label: q, value: 0 }); }
      quarters[index.get(q)!].value += p.value;
    }
    return quarters.slice(-4);
  }
  const months = period === "month" ? data.slice(-6) : data.slice(-12);
  return months.map((p) => ({ label: monthName(p.key, p.label), value: p.value }));
}

export default function StatistiquesScreen() {
  const { allowed } = useRequireRole(["super_admin", "syndicate_admin"]);
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const { lang, isRTL } = useLanguage();
  const {
    members,
    syndicates,
    transactions,
    products,
    orders,
    syndicateSubscriptions,
    subscriptionPlans,
    cotisations,
    supportTickets,
  } = useData();
  const { isWide } = useBreakpoints();
  const topPad = isWide ? 0 : Platform.OS === "web" ? 67 : insets.top;
  const role = user?.role ?? "member";

  const [tab, setTab] = useState<Tab>("global");
  const [period, setPeriod] = useState<"month" | "quarter" | "year">("month");
  const [platformStats, setPlatformStats] = useState<PlatformStats | null>(
    null,
  );
  const [loadingStats, setLoadingStats] = useState(false);
  const [platformStatsError, setPlatformStatsError] = useState(false);

  const loadPlatformStats = () => {
    if (role === "super_admin") {
      setLoadingStats(true);
      setPlatformStatsError(false);
      statistics
        .platform(period === "month" ? 6 : 12)
        .then((res) => {
          setPlatformStats(res.data);
          setPlatformStatsError(false);
        })
        .catch(() => setPlatformStatsError(true))
        .finally(() => setLoadingStats(false));
    }
  };

  useEffect(() => {
    loadPlatformStats();
  }, [role, period]); // eslint-disable-line react-hooks/exhaustive-deps

  const periodSubtitle = (period === "month" ? STRINGS.period6Months : period === "quarter" ? STRINGS.period4Quarters : STRINGS.period12Months)[lang];

  const activeMembers = members.filter((m) => m.status === "active").length;
  const totalRevenue = transactions
    .filter(
      (t) =>
        t.status === "paid" &&
        (t.type === "cotisation" || t.type === "recette"),
    )
    .reduce((s, t) => s + (Number(t.amount) || 0), 0);
  const totalExpenses = transactions
    .filter(
      (t) =>
        t.status === "paid" && (t.type === "depense" || t.type === "salaire"),
    )
    .reduce((s, t) => s + Math.abs(Number(t.amount) || 0), 0);
  const subRevenue = syndicateSubscriptions
    .filter((s) => s.status === "active")
    .reduce((s, sub) => s + (Number(sub.amount) || 0), 0);
  const totalOrders = orders.length;
  const deliveredOrders = orders.filter((o) => o.status === "delivered").length;
  // The platform figure comes from the API (all support tickets); the local list only holds this account's.
  const openTickets = platformStats?.openTickets ?? supportTickets.filter((t) => t.status === "open").length;

  const cotisationPaidRate =
    cotisations.length > 0
      ? Math.round(
          (cotisations.filter((c) => c.status === "paid").length /
            cotisations.length) *
            100,
        )
      : 0;

  const revenueChartData = platformStats?.charts.revenue ?? [];
  const membersChartData = platformStats?.charts.members ?? [];
  const expensesChartData = platformStats?.charts.expenses ?? [];

  const platformRevenue = platformStats?.totalRevenue ?? totalRevenue;
  const platformExpenses = platformStats?.totalExpenses ?? totalExpenses;
  const platformMembers =
    platformStats?.totalMembers ??
    members.length + syndicates.reduce((s, sy) => s + sy.members, 0);
  const platformActiveSyndicates =
    platformStats?.activeSyndicates ??
    syndicates.filter((s) => s.status === "active").length;
  const locale =
    lang === "ar"
      ? "ar-MA"
      : lang === "en"
        ? "en-US"
        : lang === "es"
          ? "es-ES"
          : "fr-MA";
  const formatMad = (amount: number) =>
    `${Number(amount || 0).toLocaleString(locale, { maximumFractionDigits: 2 })} ${currencyUnit(lang)}`;

  if (!allowed) return null;

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <ScreenHeader
        title={STRINGS.title[lang]}
        action={{
          icon: "download",
          label: STRINGS.exportTitle[lang],
          onPress: () => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            Share.share({ title: STRINGS.exportTitle[lang], message: `${STRINGS.exportTitle[lang]}
${new Date().toLocaleDateString(locale)}
MIZAN` });
          },
        }}
      />

      <FilterTabs
        options={[
          { key: "global", label: STRINGS.tabGlobal[lang] },
          { key: "syndicats", label: STRINGS.tabSyndicates[lang] },
          { key: "finance", label: STRINGS.tabFinance[lang] },
          { key: "marketplace", label: STRINGS.tabMarketplace[lang] },
        ]}
        value={tab}
        onChange={(k) => setTab(k as Tab)}
        accentColor={colors.primary}
      />

      {loadingStats && !platformStats ? (
        <LoadingState
          title={STRINGS.dataLoadingTitle[lang]}
          description={STRINGS.dataLoadingDescription[lang]}
        />
      ) : platformStatsError && !platformStats && role === "super_admin" ? (
        <ErrorState
          title={STRINGS.dataUnavailableTitle[lang]}
          description={STRINGS.dataUnavailableDescription[lang]}
          retryLabel={STRINGS.retry[lang]}
          onRetry={loadPlatformStats}
        />
      ) : (
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{
            padding: 16,
            gap: 16,
            paddingBottom: isWide ? 32 : insets.bottom + 100,
          }}
        >
          <View
            style={[
              styles.periodRow,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
          >
            {(
              [
                ["month", STRINGS.month[lang]],
                ["quarter", STRINGS.quarter[lang]],
                ["year", STRINGS.year[lang]],
              ] as ["month" | "quarter" | "year", string][]
            ).map(([p, l]) => (
              <TouchableOpacity
                key={p}
                style={[
                  styles.periodBtn,
                  {
                    backgroundColor:
                      period === p ? colors.primary : "transparent",
                  },
                ]}
                onPress={() => {
                  Haptics.selectionAsync();
                  setPeriod(p);
                }}
              >
                <Text
                  style={[
                    styles.periodBtnText,
                    { color: period === p ? "#fff" : colors.mutedForeground },
                  ]}
                >
                  {l}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          {tab === "global" && (
            <>
              <View style={styles.kpiGrid}>
                <KpiCard
                  label={STRINGS.totalMembers[lang]}
                  value={platformMembers.toLocaleString(locale)}
                  icon="users"
                  color={colors.primary}
                />
                <KpiCard
                  label={STRINGS.activeSyndicates[lang]}
                  value={`${platformActiveSyndicates}`}
                  icon="briefcase"
                  color="#13976C"
                />
              </View>
              <View style={styles.kpiGrid}>
                <KpiCard
                  label={STRINGS.totalRevenue[lang]}
                  value={formatMad(platformRevenue)}
                  icon="trending-up"
                  color="#C98511"
                />
                <KpiCard
                  label={STRINGS.saasSubscriptions[lang]}
                  value={formatMad(subRevenue)}
                  icon="star"
                  color="#1F8A9A"
                  sub={STRINGS.perYear[lang]}
                />
              </View>

              <View
                style={[
                  styles.quickStats,
                  { backgroundColor: colors.card, borderColor: colors.border },
                ]}
              >
                {[
                  {
                    label: STRINGS.cotisationRate[lang],
                    value: `${cotisationPaidRate}%`,
                    color: "#13976C",
                  },
                  {
                    label: STRINGS.deliveredOrders[lang],
                    value: `${deliveredOrders}/${totalOrders}`,
                    color: "#5A4AD6",
                  },
                  {
                    label: STRINGS.marketplaceProducts[lang],
                    value: `${products.length}`,
                    color: "#C8642A",
                  },
                  {
                    label: STRINGS.openTickets[lang],
                    value: `${openTickets}`,
                    color: "#C8323C",
                  },
                ].map((s, i, arr) => (
                  <View
                    key={s.label}
                    style={[
                      styles.qsCell,
                      i < arr.length - 1
                        ? {
                            borderRightWidth: 1,
                            borderRightColor: colors.border,
                          }
                        : null,
                    ]}
                  >
                    <Text style={[styles.qsVal, { color: s.color }]}>
                      {s.value}
                    </Text>
                    <Text
                      style={[styles.qsLab, { color: colors.mutedForeground }]}
                    >
                      {s.label}
                    </Text>
                  </View>
                ))}
              </View>

              <View
                style={[
                  styles.chartCard,
                  { backgroundColor: colors.card, borderColor: colors.border },
                ]}
              >
                <View style={styles.chartHeader}>
                  <Text
                    style={[styles.chartTitle, { color: colors.foreground }]}
                  >
                    {STRINGS.revenueMAD[lang]}
                  </Text>
                  {loadingStats ? (
                    <ActivityIndicator size="small" color={colors.primary} />
                  ) : (
                    <Text
                      style={[
                        styles.chartSub,
                        { color: colors.mutedForeground },
                      ]}
                    >
                      {revenueChartData.length === 0
                        ? STRINGS.noData[lang]
                        : periodSubtitle}
                    </Text>
                  )}
                </View>
                {revenueChartData.length > 0 ? (
                  <BarChart
                    data={sliceForPeriod(revenueChartData, period, lang)}
                    color={colors.primary}
                  />
                ) : (
                  !loadingStats && (
                    <Text
                      style={[
                        {
                          fontSize: 12,
                          fontFamily: "Inter_400Regular",
                          color: colors.mutedForeground,
                          textAlign: "center",
                          paddingVertical: 20,
                        },
                      ]}
                    >
                      {STRINGS.dataAfterTransactions[lang]}
                    </Text>
                  )
                )}
              </View>

              <View
                style={[
                  styles.chartCard,
                  { backgroundColor: colors.card, borderColor: colors.border },
                ]}
              >
                <View style={styles.chartHeader}>
                  <Text
                    style={[styles.chartTitle, { color: colors.foreground }]}
                  >
                    {STRINGS.newMemberships[lang]}
                  </Text>
                  {loadingStats ? (
                    <ActivityIndicator size="small" color={colors.primary} />
                  ) : (
                    <Text
                      style={[
                        styles.chartSub,
                        { color: colors.mutedForeground },
                      ]}
                    >
                      {periodSubtitle}
                    </Text>
                  )}
                </View>
                {membersChartData.length > 0 ? (
                  <BarChart
                    data={sliceForPeriod(membersChartData, period, lang)}
                    color="#13976C"
                  />
                ) : (
                  !loadingStats && (
                    <Text
                      style={[
                        {
                          fontSize: 12,
                          fontFamily: "Inter_400Regular",
                          color: colors.mutedForeground,
                          textAlign: "center",
                          paddingVertical: 20,
                        },
                      ]}
                    >
                      {STRINGS.dataAfterMembers[lang]}
                    </Text>
                  )
                )}
              </View>
            </>
          )}

          {tab === "syndicats" && (
            <>
              <View style={styles.kpiGrid}>
                <KpiCard
                  label={STRINGS.activeSyndicates[lang]}
                  value={`${syndicates.filter((s) => s.status === "active").length}`}
                  icon="check-circle"
                  color="#13976C"
                />
                <KpiCard
                  label={STRINGS.totalMembersCount[lang]}
                  value={`${syndicates.reduce((s, sy) => s + sy.members, 0).toLocaleString(locale)}`}
                  icon="users"
                  color={colors.primary}
                />
              </View>

              <Text
                style={[styles.sectionLabel, { color: colors.mutedForeground }]}
              >
                {STRINGS.syndicatesBySize[lang]}
              </Text>
              {syndicates.length === 0 ? (
                <Text
                  style={[
                    {
                      fontSize: 13,
                      fontFamily: "Inter_400Regular",
                      color: colors.mutedForeground,
                      textAlign: "center",
                      paddingVertical: 20,
                    },
                  ]}
                >
                  {STRINGS.noSyndicate[lang]}
                </Text>
              ) : (
                [...syndicates]
                  .sort((a, b) => b.members - a.members)
                  .map((sy, i) => {
                    const maxM = Math.max(...syndicates.map((s) => s.members));
                    const colors2 = [
                      "#5A4AD6",
                      "#5A4AD6",
                      "#13976C",
                      "#C98511",
                      "#C8323C",
                    ];
                    const color = colors2[i % colors2.length];
                    return (
                      <View
                        key={sy.id}
                        style={[
                          styles.rankRow,
                          {
                            backgroundColor: colors.card,
                            borderColor: colors.border,
                          },
                        ]}
                      >
                        <View
                          style={[
                            styles.rankNum,
                            { backgroundColor: color + "18" },
                          ]}
                        >
                          <Text style={[styles.rankNumText, { color }]}>
                            #{i + 1}
                          </Text>
                        </View>
                        <View style={{ flex: 1, gap: 6 }}>
                          <View
                            style={{
                              flexDirection: "row",
                              justifyContent: "space-between",
                            }}
                          >
                            <Text
                              style={[
                                styles.rankName,
                                { color: colors.foreground },
                              ]}
                              numberOfLines={1}
                            >
                              {sy.name}
                            </Text>
                            <Text
                              style={[
                                styles.rankVal,
                                { color: colors.foreground },
                              ]}
                            >
                              {sy.members} {STRINGS.membersLabel[lang]}
                            </Text>
                          </View>
                          <MiniBar
                            value={sy.members}
                            max={maxM}
                            color={color}
                          />
                          <View style={{ flexDirection: "row", gap: 8 }}>
                            <Text
                              style={[
                                styles.rankMeta,
                                { color: colors.mutedForeground },
                              ]}
                            >
                              {sy.sector}
                            </Text>
                            <Text
                              style={[
                                styles.rankMeta,
                                { color: colors.mutedForeground },
                              ]}
                            >
                              • {sy.region}
                            </Text>
                            <View
                              style={[
                                styles.activePill,
                                {
                                  backgroundColor:
                                    sy.status === "active"
                                      ? "#13976C18"
                                      : "#C8323C18",
                                },
                              ]}
                            >
                              <Text
                                style={[
                                  styles.activePillText,
                                  {
                                    color:
                                      sy.status === "active"
                                        ? "#13976C"
                                        : "#C8323C",
                                  },
                                ]}
                              >
                                {sy.status === "active"
                                  ? STRINGS.active[lang]
                                  : STRINGS.inactive[lang]}
                              </Text>
                            </View>
                          </View>
                        </View>
                      </View>
                    );
                  })
              )}
            </>
          )}

          {tab === "finance" && (
            <>
              <View style={styles.kpiGrid}>
                <KpiCard
                  label={STRINGS.revenueLabel[lang]}
                  value={formatMad(platformRevenue)}
                  icon="arrow-down-circle"
                  color="#13976C"
                />
                <KpiCard
                  label={STRINGS.expensesLabel[lang]}
                  value={formatMad(platformExpenses)}
                  icon="arrow-up-circle"
                  color="#C8323C"
                />
              </View>
              <View style={styles.kpiGrid}>
                <KpiCard
                  label={STRINGS.netBalance[lang]}
                  value={formatMad(platformRevenue - platformExpenses)}
                  icon="dollar-sign"
                  color="#5A4AD6"
                />
                <KpiCard
                  label={STRINGS.activeSubscriptions[lang]}
                  value={`${syndicateSubscriptions.filter((s) => s.status === "active").length}`}
                  icon="star"
                  color="#1F8A9A"
                />
              </View>

              <View
                style={[
                  styles.chartCard,
                  { backgroundColor: colors.card, borderColor: colors.border },
                ]}
              >
                <Text style={[styles.chartTitle, { color: colors.foreground }]}>
                  {STRINGS.revenueVsExpenses[lang]}
                </Text>
                {expensesChartData.length > 0 && revenueChartData.length > 0 ? (
                  <View
                    style={{ flexDirection: "row", gap: 16, marginTop: 12 }}
                  >
                    <View style={{ flex: 1 }}>
                      <Text
                        style={[
                          {
                            fontSize: 11,
                            fontFamily: "Inter_600SemiBold",
                            color: "#13976C",
                            marginBottom: 6,
                          },
                        ]}
                      >
                        {STRINGS.revenueArrow[lang]}
                      </Text>
                      <BarChart
                        data={sliceForPeriod(revenueChartData, period, lang)}
                        color="#13976C"
                      />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text
                        style={[
                          {
                            fontSize: 11,
                            fontFamily: "Inter_600SemiBold",
                            color: "#C8323C",
                            marginBottom: 6,
                          },
                        ]}
                      >
                        {STRINGS.expensesArrow[lang]}
                      </Text>
                      <BarChart
                        data={sliceForPeriod(expensesChartData, period, lang)}
                        color="#C8323C"
                      />
                    </View>
                  </View>
                ) : (
                  <Text
                    style={[
                      {
                        fontSize: 12,
                        fontFamily: "Inter_400Regular",
                        color: colors.mutedForeground,
                        textAlign: "center",
                        paddingVertical: 20,
                      },
                    ]}
                  >
                    {STRINGS.dataAfterTransactions[lang]}
                  </Text>
                )}
              </View>

              <View
                style={[
                  styles.chartCard,
                  { backgroundColor: colors.card, borderColor: colors.border },
                ]}
              >
                <Text style={[styles.chartTitle, { color: colors.foreground }]}>
                  {STRINGS.saasByPlan[lang]}
                </Text>
                {[
                  {
                    id: "plan_enterprise",
                    plan: STRINGS.enterprise[lang],
                    color: "#C98511",
                  },
                  { id: "plan_pro", plan: STRINGS.pro[lang], color: "#5A4AD6" },
                  {
                    id: "plan_essentiel",
                    plan: STRINGS.essential[lang],
                    color: "#6A6680",
                  },
                ].map((p) => {
                  const activeForPlan = syndicateSubscriptions.filter(
                    (s) => s.planId === p.id && s.status === "active",
                  );
                  const count = activeForPlan.length;
                  const amount = activeForPlan.reduce(
                    (sum, subscription) =>
                      sum + Number(subscription.amount || 0),
                    0,
                  );
                  const persistedPlan = subscriptionPlans.find(
                    (plan) => plan.id === p.id,
                  );
                  const total =
                    amount || count * Number(persistedPlan?.price || 0);
                  return (
                    <View key={p.plan} style={styles.planStatRow}>
                      <View
                        style={[
                          styles.planStatDot,
                          { backgroundColor: p.color },
                        ]}
                      />
                      <Text
                        style={[
                          styles.planStatName,
                          { color: colors.foreground },
                        ]}
                      >
                        {p.plan}
                      </Text>
                      <Text
                        style={[
                          styles.planStatCount,
                          { color: colors.mutedForeground },
                        ]}
                      >
                        {count}{" "}
                        {count !== 1
                          ? STRINGS.syndicates[lang]
                          : STRINGS.syndicate[lang]}
                      </Text>
                      <Text style={[styles.planStatAmount, { color: p.color }]}>
                        {formatMad(total)}
                        {STRINGS.perYear[lang]}
                      </Text>
                    </View>
                  );
                })}
              </View>
            </>
          )}

          {tab === "marketplace" && (
            <>
              <View style={styles.kpiGrid}>
                <KpiCard
                  label={STRINGS.activeProducts[lang]}
                  value={`${products.filter((p) => p.status === "approved").length}`}
                  icon="shopping-bag"
                  color="#C8642A"
                />
                <KpiCard
                  label={STRINGS.totalOrders[lang]}
                  value={`${totalOrders}`}
                  icon="package"
                  color="#5A4AD6"
                />
              </View>
              <View style={styles.kpiGrid}>
                <KpiCard
                  label={STRINGS.delivered[lang]}
                  value={`${deliveredOrders}`}
                  icon="check-circle"
                  color="#13976C"
                />
                <KpiCard
                  label={STRINGS.pendingValidation[lang]}
                  value={`${products.filter((p) => p.status === "pending_review").length}`}
                  icon="clock"
                  color="#C98511"
                />
              </View>

              <View
                style={[
                  styles.chartCard,
                  { backgroundColor: colors.card, borderColor: colors.border },
                ]}
              >
                <Text style={[styles.chartTitle, { color: colors.foreground }]}>
                  {STRINGS.ordersByStatus[lang]}
                </Text>
                {(
                  [
                    "pending",
                    "confirmed",
                    "shipped",
                    "delivered",
                    "cancelled",
                  ] as const
                ).map((status) => {
                  const cnt = orders.filter((o) => o.status === status).length;
                  const colors2: Record<string, string> = {
                    pending: "#C98511",
                    confirmed: "#5A4AD6",
                    shipped: "#1F8A9A",
                    delivered: "#13976C",
                    cancelled: "#C8323C",
                  };
                  const labels: Record<string, string> = {
                    pending: STRINGS.statusPending[lang],
                    confirmed: STRINGS.statusConfirmed[lang],
                    shipped: STRINGS.statusShipped[lang],
                    delivered: STRINGS.statusDelivered[lang],
                    cancelled: STRINGS.statusCancelled[lang],
                  };
                  return (
                    <View key={status} style={styles.orderStatRow}>
                      <Text
                        style={[
                          styles.orderStatLabel,
                          { color: colors.foreground },
                        ]}
                      >
                        {labels[status]}
                      </Text>
                      <View style={{ flex: 1, marginHorizontal: 10 }}>
                        <MiniBar
                          value={cnt}
                          max={totalOrders || 1}
                          color={colors2[status]}
                        />
                      </View>
                      <View
                        style={[
                          styles.orderStatChip,
                          { backgroundColor: colors2[status] + "18" },
                        ]}
                      >
                        <Text
                          style={[
                            styles.orderStatCount,
                            { color: colors2[status] },
                          ]}
                        >
                          {cnt}
                        </Text>
                      </View>
                    </View>
                  );
                })}
              </View>

              <View
                style={[
                  styles.chartCard,
                  { backgroundColor: colors.card, borderColor: colors.border },
                ]}
              >
                <Text style={[styles.chartTitle, { color: colors.foreground }]}>
                  {STRINGS.topProducts[lang]}
                </Text>
                {products.length === 0 ? (
                  <Text
                    style={[
                      {
                        fontSize: 12,
                        fontFamily: "Inter_400Regular",
                        color: colors.mutedForeground,
                        textAlign: "center",
                        paddingVertical: 12,
                      },
                    ]}
                  >
                    {STRINGS.noProduct[lang]}
                  </Text>
                ) : (
                  products.slice(0, 5).map((p, i) => (
                    <View key={p.id} style={styles.topProductRow}>
                      <View
                        style={[
                          styles.topNum,
                          { backgroundColor: colors.primary + "18" },
                        ]}
                      >
                        <Text
                          style={[
                            {
                              fontSize: 11,
                              fontFamily: "Inter_700Bold",
                              color: colors.tint,
                            },
                          ]}
                        >
                          #{i + 1}
                        </Text>
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text
                          style={[styles.topName, { color: colors.foreground }]}
                          numberOfLines={1}
                        >
                          {p.name}
                        </Text>
                        <Text
                          style={[
                            styles.topMeta,
                            { color: colors.mutedForeground },
                          ]}
                        >
                          {p.category} • {p.seller}
                        </Text>
                      </View>
                      <Text
                        style={[styles.topPrice, { color: colors.foreground }]}
                      >
                        {p.price} {currencyUnit(lang)}
                      </Text>
                    </View>
                  ))
                )}
              </View>
            </>
          )}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingBottom: 16,
    borderBottomWidth: 1,
    gap: 12,
  },
  backBtn: {
    width: 38,
    height: 38,
    alignItems: "center",
    justifyContent: "center",
  },
  title: { flex: 1, fontSize: 20, fontFamily: "Fraunces_600SemiBold" },
  exportBtn: {
    width: 38,
    height: 38,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
  },
  periodRow: {
    flexDirection: "row",
    borderRadius: 12,
    borderWidth: 1,
    padding: 4,
    gap: 4,
  },
  periodBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 8,
    alignItems: "center",
  },
  periodBtnText: { fontSize: 12, fontFamily: "Inter_600SemiBold" },
  kpiGrid: { flexDirection: "row", gap: 12 },
  quickStats: {
    flexDirection: "row",
    borderRadius: 16,
    borderWidth: 1,
    overflow: "hidden",
  },
  qsCell: { flex: 1, alignItems: "center", paddingVertical: 12, gap: 3 },
  qsVal: { fontSize: 14, fontFamily: "Inter_700Bold" },
  qsLab: { fontSize: 9, fontFamily: "Inter_400Regular", textAlign: "center" },
  chartCard: { borderRadius: 16, borderWidth: 1, padding: 16, gap: 4 },
  chartHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  chartTitle: { fontSize: 15, fontFamily: "Inter_700Bold" },
  chartSub: { fontSize: 11, fontFamily: "Inter_400Regular" },
  sectionLabel: {
    fontSize: 11,
    fontFamily: "Inter_600SemiBold",
    letterSpacing: 1,
    marginStart: 4,
  },
  rankRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    borderRadius: 14,
    borderWidth: 1,
    padding: 14,
  },
  rankNum: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  rankNumText: { fontSize: 12, fontFamily: "Inter_700Bold" },
  rankName: { flex: 1, fontSize: 14, fontFamily: "Inter_700Bold" },
  rankVal: { fontSize: 13, fontFamily: "Inter_600SemiBold" },
  rankMeta: { fontSize: 11, fontFamily: "Inter_400Regular" },
  activePill: { paddingHorizontal: 7, paddingVertical: 2, borderRadius: 20 },
  activePillText: { fontSize: 10, fontFamily: "Inter_600SemiBold" },
  planStatRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 8,
  },
  planStatDot: { width: 10, height: 10, borderRadius: 5 },
  planStatName: { fontSize: 13, fontFamily: "Inter_600SemiBold", width: 80 },
  planStatCount: { flex: 1, fontSize: 12, fontFamily: "Inter_400Regular" },
  planStatAmount: { fontSize: 13, fontFamily: "Inter_700Bold" },
  orderStatRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 8,
  },
  orderStatLabel: { fontSize: 12, fontFamily: "Inter_500Medium", width: 80 },
  orderStatChip: {
    width: 32,
    height: 22,
    borderRadius: 6,
    alignItems: "center",
    justifyContent: "center",
  },
  orderStatCount: { fontSize: 12, fontFamily: "Inter_700Bold" },
  topProductRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 8,
  },
  topNum: {
    width: 32,
    height: 32,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  topName: { fontSize: 13, fontFamily: "Inter_600SemiBold" },
  topMeta: { fontSize: 11, fontFamily: "Inter_400Regular" },
  topPrice: { fontSize: 13, fontFamily: "Inter_700Bold" },
});
