import { Feather } from "@/components/ui/Feather";
import * as Haptics from "expo-haptics";
import { router } from "expo-router";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Platform,
  SectionList,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import Modal from "@/components/ui/AppModal";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAuth } from "@/context/AuthContext";
import { useLanguage } from "@/context/LanguageContext";
import { useBreakpoints } from "@/hooks/useBreakpoints";
import { useColors } from "@/hooks/useColors";
import { audit as auditApi } from "@/services/api";
import { auditActionLabel, auditEntityLabel, systemActorLabel } from "@/lib/auditLabels";
import { localizeAuditDetails } from "@/lib/auditDetails";

type ActivityCategory = "all" | "auth" | "finance" | "governance" | "documents" | "elections" | "marketplace" | "members" | "chat" | "system";

const CAT_CONFIG: Record<Exclude<ActivityCategory, "all">, { labelKey: string; color: string; icon: keyof typeof Feather.glyphMap }> = {
  auth: { labelKey: "activityCategoryAuth", color: "#5A4AD6", icon: "lock" },
  finance: { labelKey: "activityCategoryFinance", color: "#13976C", icon: "dollar-sign" },
  governance: { labelKey: "activityCategoryGovernance", color: "#5A4AD6", icon: "git-merge" },
  documents: { labelKey: "activityCategoryDocuments", color: "#5A4AD6", icon: "file-text" },
  elections: { labelKey: "activityCategoryElections", color: "#C98511", icon: "check-square" },
  marketplace: { labelKey: "activityCategoryMarketplace", color: "#C8642A", icon: "shopping-bag" },
  members: { labelKey: "activityCategoryMembers", color: "#C2456E", icon: "users" },
  chat: { labelKey: "activityCategoryChat", color: "#1F8A9A", icon: "message-circle" },
  system: { labelKey: "activityCategorySystem", color: "#6A6680", icon: "settings" },
};

type Severity = "info" | "warning" | "success" | "error";

interface ActivityLog {
  id: string;
  category: Exclude<ActivityCategory, "all">;
  action: string;
  /** Raw codes kept to rebuild the labels when the language changes. */
  actionCode?: string;
  entityCode?: string;
  entityShortId?: string;
  target: string;
  detail?: string;
  user: string;
  userAvatar: string;
  userRole: string;
  timestamp: string;
  relativeTime: string;
  severity: Severity;
  ip?: string;
}

const SEVERITY_CONFIG: Record<Severity, { color: string; bg: string }> = {
  info: { color: "#5A4AD6", bg: "#5A4AD615" },
  warning: { color: "#C98511", bg: "#C9851115" },
  success: { color: "#13976C", bg: "#13976C15" },
  error: { color: "#C8323C", bg: "#C8323C15" },
};

// ─── Entity → Category mapping ────────────────────────────────────────────────

const ENTITY_TO_CATEGORY: Record<string, Exclude<ActivityCategory, "all">> = {
  // Checked first (substring match): calls for funds, expenses, bank and the org chart were filed under « System »,
  // and « expense_justification_vote » under elections.
  appel: "finance", expense: "finance", treasury: "finance", bank: "finance", statement: "finance",
  reconciliation: "finance", allocation: "finance", delivery_note: "finance", subscription: "finance",
  org_: "governance", mandate: "governance", acte: "governance", conseil: "governance", announcement: "governance",
  auth: "auth", user: "auth", login: "auth", session: "auth", password: "auth",
  transaction: "finance", payment: "finance", cotisation: "finance", invoice: "finance",
  bon: "finance", budget: "finance", salary: "finance", caisse: "finance",
  election: "elections", vote: "elections", candidate: "elections",
  meeting: "governance", resolution: "governance", workflow: "governance",
  document: "documents", file: "documents",
  publication: "members", member: "members", tenant: "members",
  message: "chat", conversation: "chat",
  order: "marketplace", product: "marketplace", cart: "marketplace",
  system: "system", backup: "system", job: "system",
};

function inferCategory(entity: string): Exclude<ActivityCategory, "all"> {
  const e = (entity ?? "").toLowerCase();
  for (const [key, cat] of Object.entries(ENTITY_TO_CATEGORY)) {
    if (e.includes(key)) return cat;
  }
  return "system";
}

function inferSeverity(action: string): Severity {
  const a = (action ?? "").toLowerCase();
  if (a.includes("fail") || a.includes("error") || a.includes("reject") || a.includes("échoué")) return "error";
  if (a.includes("warn") || a.includes("attempt") || a.includes("suspect") || a.includes("tentative")) return "warning";
  if (a.includes("creat") || a.includes("add") || a.includes("approv") || a.includes("pay") || a.includes("login") || a.includes("success") || a.includes("valid")) return "success";
  return "info";
}

/**
 * Intl.RelativeTimeFormat is missing from Hermes on Android: the constructor threw
 * and every event read « just now » (found on 6 December 2026). The app's own
 * translations are used instead.
 */
function relativeLabel(iso: string, t: (key: string) => string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60000);
  if (!Number.isFinite(mins) || mins < 1) return t("justNow");
  const n = (key: string, value: number) => t(key).replace("{n}", String(value));
  if (mins < 60) return n("activityMinutesAgoN", mins);
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return n("activityHoursAgoN", hrs);
  const days = Math.floor(hrs / 24);
  return days === 1 ? t("yesterday") : n("agendaDaysAgoN", days);
}

function safeDate(iso: string | null | undefined): Date | null {
  if (!iso) return null;
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? null : d;
}

function mapApiLog(raw: {
  id: string; userId: string; userName: string | null; syndicateId: string | null;
  action: string; entity: string; entityId: string | null; details: string | null; createdAt: string;
}): ActivityLog {
  // No author: the system. Its name is given in the reader's language at display time.
  const userName = raw.userName ?? "";
  const avatar = userName.split(" ").filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase() || "SY";
  const d = safeDate(raw.createdAt);
  // Local time: the UTC slice was read back as local time, shifting « x minutes ago » and the day grouping.
  const pad = (n: number) => String(n).padStart(2, "0");
  const ts = d ? `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}` : "";
  return {
    id: raw.id,
    category: inferCategory(raw.entity ?? ""),
    action: raw.action ?? "",
    actionCode: raw.action ?? "",
    entityCode: raw.entity ?? "",
    entityShortId: raw.entityId ? raw.entityId.slice(0, 8) : "",
    target: raw.entityId ? `${raw.entity ?? ""} #${raw.entityId.slice(0, 8)}` : (raw.entity ?? ""),
    detail: raw.details ?? undefined,
    user: userName,
    userAvatar: avatar,
    userRole: "",
    timestamp: ts,
    relativeTime: "",
    severity: inferSeverity(raw.action ?? ""),
  };
}

export default function ActivityScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const { t, lang } = useLanguage();
  const { isWide } = useBreakpoints();
  const topPad = isWide ? 0 : (Platform.OS === "web" ? 67 : insets.top);
  const isAdmin = user?.role !== "member";
  const locale = lang === "ar" ? "ar-MA" : lang === "en" ? "en-US" : lang === "es" ? "es-ES" : "fr-MA";

  const [rawActivities, setActivities] = useState<ActivityLog[]>([]);
  // Codes shown as readable labels in the reader's language (lib/auditLabels).
  const activities = useMemo(
    () =>
      rawActivities.map((l) => ({
        ...l,
        action: auditActionLabel(l.actionCode ?? l.action, lang),
        target: l.entityCode !== undefined ? `${auditEntityLabel(l.entityCode, lang)}${l.entityShortId ? ` #${l.entityShortId}` : ""}` : l.target,
        user: l.user || systemActorLabel(lang),
      })),
    [rawActivities, lang],
  );
  const [loadingApi, setLoadingApi] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [category, setCategory] = useState<ActivityCategory>("all");
  const [selectedLog, setSelectedLog] = useState<ActivityLog | null>(null);

  const loadActivities = useCallback(() => {
    let cancelled = false;
    setLoadingApi(true);
    setLoadError(false);
    auditApi.getLogs()
      .then((res) => {
        if (cancelled) return;
        setActivities((res.data ?? []).map(mapApiLog));
      })
      .catch(() => {
        if (cancelled) return;
        setLoadError(true);
      })
      .finally(() => { if (!cancelled) setLoadingApi(false); });
    return () => { cancelled = true; };
  }, []);

  useEffect(() => loadActivities(), [loadActivities]);

  const filtered = category === "all" ? activities : activities.filter((a) => a.category === category);

  // Group by day
  const grouped = filtered.reduce<Record<string, ActivityLog[]>>((acc, log) => {
    const dateStr = log.timestamp.split(" ")[0];
    const d = new Date(dateStr);
    const today = new Date();
    const yesterday = new Date(today); yesterday.setDate(today.getDate() - 1);
    let key: string;
    if (d.toDateString() === today.toDateString()) key = t("today");
    else if (d.toDateString() === yesterday.toDateString()) key = t("yesterday");
    else key = d.toLocaleDateString(locale, { day: "numeric", month: "short", year: "numeric" });
    if (!acc[key]) acc[key] = [];
    acc[key].push(log);
    return acc;
  }, {});

  const sections = Object.entries(grouped).map(([title, data]) => ({ title, data }));

  const counts: Record<string, number> = { all: activities.length };
  Object.keys(CAT_CONFIG).forEach((k) => {
    counts[k] = activities.filter((a) => a.category === k).length;
  });

  const errorCount = activities.filter((a) => a.severity === "error" || a.severity === "warning").length;
  const suspiciousCount = activities.filter((a) => a.severity === "error" || (a.severity === "warning" && a.category === "auth")).length;
  const categoryLabel = (key: Exclude<ActivityCategory, "all">) => t(CAT_CONFIG[key].labelKey);
  const severityLabel = (severity: Severity) => severity === "info"
    ? t("activitySeverityInfo")
    : severity === "warning"
      ? t("activitySeverityWarning")
      : severity === "success"
        ? t("activitySeveritySuccess")
        : t("error");

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      {/* Header */}
      <View style={[styles.header, { paddingTop: topPad + 16, backgroundColor: colors.navy }]}>
        <View style={styles.headerRow}>
          <TouchableOpacity accessibilityRole="button" accessibilityLabel={t("back")} onPress={() => router.back()}>
            <Feather name="arrow-left" size={22} color="#fff" />
          </TouchableOpacity>
          <View style={{ flex: 1 }}>
            <Text style={styles.headerTitle}>{t("activityTitle")}</Text>
            <Text style={styles.headerSub}>{t("auditTrailSub")}</Text>
          </View>
          {isAdmin && (
            <TouchableOpacity
              style={styles.exportBtn}
              onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); Share.share({ title: `${t("activityTitle")} MIZAN`, message: `${t("activityExportFull")}\n${t("activityExportedOn")} ${new Date().toLocaleDateString(locale)}\nMIZAN` }); }}
            >
              <Feather name="download" size={18} color="#fff" />
            </TouchableOpacity>
          )}
        </View>

        {/* Stats */}
        <View style={styles.statsRow}>
          {[
            { icon: "activity" as const, val: activities.length, label: t("activityEvents"), color: "#fff" },
            { icon: "check-circle" as const, val: activities.filter((a) => a.severity === "success").length, label: t("activitySuccesses"), color: "#7FE3B8" },
            { icon: "alert-triangle" as const, val: errorCount, label: t("activityAlerts"), color: errorCount > 0 ? "#F2B84B" : "#7FE3B8" },
            { icon: "users" as const, val: new Set(activities.map((a) => a.user)).size, label: t("activityUsers"), color: "#9BDDE6" },
          ].map((s) => (
            <View key={s.label} style={styles.statBox}>
              <Feather name={s.icon} size={12} color={s.color} />
              <Text style={[styles.statVal, { color: s.color }]}>{s.val}</Text>
              <Text style={styles.statLabel}>{s.label}</Text>
            </View>
          ))}
        </View>

        {/* Security alert if needed */}
        {suspiciousCount > 0 && (
          <View style={styles.securityAlert}>
            <Feather name="shield" size={14} color="#F2B84B" />
            <Text style={styles.securityAlertText}>{suspiciousCount} {t("suspiciousLogin")}</Text>
            <TouchableOpacity onPress={() => { setCategory("auth"); Haptics.selectionAsync(); }}>
              <Text style={styles.securityAlertLink}>{t("see")}</Text>
            </TouchableOpacity>
          </View>
        )}
      </View>

      {/* Category chips */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={[styles.chipBar, { backgroundColor: colors.card, borderBottomColor: colors.border }]}
        contentContainerStyle={styles.chipContent}
      >
        <TouchableOpacity
          style={[styles.chip, { backgroundColor: category === "all" ? colors.primary : colors.muted }]}
          onPress={() => { setCategory("all"); Haptics.selectionAsync(); }}
        >
          <Feather name="list" size={12} color={category === "all" ? "#fff" : colors.mutedForeground} />
          <Text style={[styles.chipText, { color: category === "all" ? "#fff" : colors.mutedForeground }]}>{t("all")} ({counts.all})</Text>
        </TouchableOpacity>
        {(Object.entries(CAT_CONFIG) as [Exclude<ActivityCategory, "all">, typeof CAT_CONFIG["auth"]][]).map(([key, cfg]) => (
          <TouchableOpacity
            key={key}
            style={[styles.chip, { backgroundColor: category === key ? cfg.color : colors.muted }]}
            onPress={() => { setCategory(key); Haptics.selectionAsync(); }}
          >
            <Feather name={cfg.icon} size={12} color={category === key ? "#fff" : colors.mutedForeground} />
            <Text style={[styles.chipText, { color: category === key ? "#fff" : colors.mutedForeground }]}>{categoryLabel(key)} ({counts[key]})</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {/* List */}
      <SectionList
        sections={sections}
        keyExtractor={(item) => item.id}
        contentContainerStyle={{ paddingBottom: insets.bottom + 40 }}
        showsVerticalScrollIndicator={false}
        stickySectionHeadersEnabled
        ListEmptyComponent={
          <View style={styles.empty}>
            {loadingApi ? (
              <ActivityIndicator color={colors.primary} />
            ) : (
              <>
                <Feather name={loadError ? "wifi-off" : "activity"} size={40} color={colors.mutedForeground} />
                <Text style={[styles.emptyText, { color: colors.mutedForeground }]}>
                  {loadError ? t("activityLoadError") : t("noActivity")}
                </Text>
                {loadError && (
                  <TouchableOpacity style={[styles.retryBtn, { backgroundColor: colors.primary }]} onPress={loadActivities}>
                    <Text style={styles.retryBtnText}>{t("retry")}</Text>
                  </TouchableOpacity>
                )}
              </>
            )}
          </View>
        }
        renderSectionHeader={({ section }) => (
          <View style={[styles.sectionHeader, { backgroundColor: colors.background }]}>
            <Text style={[styles.sectionTitle, { color: colors.mutedForeground }]}>{section.title}</Text>
            <View style={[styles.sectionCount, { backgroundColor: colors.muted }]}>
              <Text style={[styles.sectionCountText, { color: colors.mutedForeground }]}>{section.data.length}</Text>
            </View>
          </View>
        )}
        renderItem={({ item: log }) => {
          const catCfg = CAT_CONFIG[log.category];
          const sevCfg = SEVERITY_CONFIG[log.severity];
          return (
            <TouchableOpacity
              style={[styles.logCard, { backgroundColor: colors.card, borderColor: colors.border }]}
              onPress={() => { setSelectedLog(log); Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); }}
              activeOpacity={0.8}
            >
              <View style={[styles.logLeft, { backgroundColor: catCfg.color + "15" }]}>
                <Feather name={catCfg.icon} size={16} color={catCfg.color} />
              </View>
              <View style={{ flex: 1, gap: 3 }}>
                <View style={styles.logTop}>
                  <View style={styles.logBadges}>
                    <View style={[styles.catBadge, { backgroundColor: catCfg.color + "12" }]}>
                      <Text style={[styles.catBadgeText, { color: catCfg.color }]}>{categoryLabel(log.category)}</Text>
                    </View>
                    <View style={[styles.sevBadge, { backgroundColor: sevCfg.bg }]}>
                        <Text style={[styles.sevBadgeText, { color: sevCfg.color }]}>{severityLabel(log.severity)}</Text>
                    </View>
                  </View>
                  <Text style={[styles.logTime, { color: colors.mutedForeground }]}>
                    {log.timestamp ? relativeLabel(log.timestamp.replace(" ", "T"), t) : ""}
                  </Text>
                </View>
                <Text style={[styles.logAction, { color: colors.foreground }]}>{log.action}</Text>
                <Text style={[styles.logTarget, { color: colors.mutedForeground }]} numberOfLines={1}>{log.target}</Text>
                <View style={styles.logUserRow}>
                  <View style={[styles.logAvatar, { backgroundColor: catCfg.color + "15" }]}>
                    <Text style={[styles.logAvatarText, { color: catCfg.color }]}>{log.userAvatar}</Text>
                  </View>
                  <Text style={[styles.logUser, { color: colors.mutedForeground }]}>{log.user}{log.userRole ? ` · ${log.userRole}` : ""}</Text>
                </View>
              </View>
              <View style={[styles.severityStripe, { backgroundColor: sevCfg.color }]} />
            </TouchableOpacity>
          );
        }}
      />

      {/* Detail modal */}
      <Modal onRequestClose={() => setSelectedLog(null)} visible={!!selectedLog} transparent animationType="slide">
        {selectedLog && (() => {
          const log = selectedLog;
          const catCfg = CAT_CONFIG[log.category];
          const sevCfg = SEVERITY_CONFIG[log.severity];
          return (
            <View style={styles.modalOverlay}>
              <View style={[styles.detailModal, { backgroundColor: colors.card }]}>
                <View style={styles.detailTop}>
                  <View style={[styles.detailIcon, { backgroundColor: catCfg.color + "15" }]}>
                    <Feather name={catCfg.icon} size={22} color={catCfg.color} />
                  </View>
                  <View style={{ flex: 1, gap: 4 }}>
                    <View style={styles.logBadges}>
                      <View style={[styles.catBadge, { backgroundColor: catCfg.color + "12" }]}>
                        <Text style={[styles.catBadgeText, { color: catCfg.color }]}>{categoryLabel(log.category)}</Text>
                      </View>
                      <View style={[styles.sevBadge, { backgroundColor: sevCfg.bg }]}>
                        <Text style={[styles.sevBadgeText, { color: sevCfg.color }]}>
                          {severityLabel(log.severity)}
                        </Text>
                      </View>
                    </View>
                    <Text style={[styles.detailAction, { color: colors.foreground }]}>{log.action}</Text>
                  </View>
                  <TouchableOpacity onPress={() => setSelectedLog(null)}>
                    <Feather name="x" size={22} color={colors.mutedForeground} />
                  </TouchableOpacity>
                </View>

                <View style={[styles.detailSection, { backgroundColor: colors.background, borderColor: colors.border }]}>
                  {[
                     { label: t("activityTarget"), value: log.target },
                     { label: t("activityDetail"), value: log.detail ? localizeAuditDetails(log.detail, lang) : "—" },
                     { label: t("detailUser"), value: log.userRole ? `${log.user} (${log.userRole})` : log.user },
                     { label: t("detailTimestamp"), value: log.timestamp },
                     log.ip ? { label: t("detailIP"), value: log.ip } : null,
                  ].filter(Boolean).map((item: any, i) => (
                    <View key={item.label}>
                      {i > 0 && <View style={[styles.detailSep, { backgroundColor: colors.border }]} />}
                      <View style={styles.detailRow}>
                        <Text style={[styles.detailLabel, { color: colors.mutedForeground }]}>{item.label}</Text>
                        <Text style={[styles.detailValue, { color: colors.foreground }]}>{item.value}</Text>
                      </View>
                    </View>
                  ))}
                </View>

                <View style={styles.detailBtns}>
                  {isAdmin && (
                    <TouchableOpacity
                      style={[styles.detailBtn, { backgroundColor: colors.primary + "15" }]}
                       onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); Share.share({ title: `${t("activityLog")} ${log.id}`, message: `${t("activityId")}: ${log.id}\n${t("activityActor")}: ${log.user}\n${t("activityAction")}: ${log.action}\n${t("activityTarget")}: ${log.target}\n${t("activityDate")}: ${log.timestamp}${log.detail ? `\n${log.detail}` : ""}` }); }}
                    >
                      <Feather name="download" size={15} color={colors.primary} />
                      <Text style={[styles.detailBtnText, { color: colors.tint }]}>{t("export")}</Text>
                    </TouchableOpacity>
                  )}
                  <TouchableOpacity
                    style={[styles.detailBtn, { backgroundColor: colors.muted }]}
                    onPress={() => setSelectedLog(null)}
                  >
                    <Text style={[styles.detailBtnText, { color: colors.foreground }]}>{t("close")}</Text>
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          );
        })()}
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: { paddingHorizontal: 20, paddingBottom: 16 },
  headerRow: { flexDirection: "row", alignItems: "center", gap: 12, marginBottom: 14 },
  headerTitle: { fontSize: 18, fontFamily: "Inter_700Bold", color: "#fff" },
  headerSub: { fontSize: 12, fontFamily: "Inter_400Regular", color: "rgba(255,255,255,0.75)" },
  exportBtn: { width: 34, height: 34, borderRadius: 17, backgroundColor: "rgba(255,255,255,0.2)", alignItems: "center", justifyContent: "center" },
  statsRow: { flexDirection: "row", backgroundColor: "rgba(255,255,255,0.12)", borderRadius: 14, padding: 12, marginBottom: 10 },
  statBox: { flex: 1, alignItems: "center", gap: 3 },
  statVal: { fontSize: 16, fontFamily: "Inter_700Bold" },
  statLabel: { fontSize: 9, fontFamily: "Inter_400Regular", color: "rgba(255,255,255,0.75)", textAlign: "center" },
  securityAlert: { flexDirection: "row", alignItems: "center", gap: 8, backgroundColor: "rgba(251,191,36,0.15)", padding: 10, borderRadius: 12 },
  securityAlertText: { flex: 1, fontSize: 12, fontFamily: "Inter_500Medium", color: "#F2B84B" },
  securityAlertLink: { fontSize: 12, fontFamily: "Inter_700Bold", color: "#F2B84B", textDecorationLine: "underline" },
  chipBar: { flexShrink: 0, borderBottomWidth: 1 },
  chipContent: { flexDirection: "row", gap: 8, paddingHorizontal: 16, paddingVertical: 8, alignItems: "center" },
  chip: { flexDirection: "row", alignItems: "center", gap: 5, paddingHorizontal: 12, paddingVertical: 7, borderRadius: 20, flexShrink: 0 },
  chipText: { fontSize: 11, fontFamily: "Inter_600SemiBold" },
  sectionHeader: { flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 16, paddingVertical: 8 },
  sectionTitle: { fontSize: 12, fontFamily: "Inter_700Bold", letterSpacing: 0.5, flex: 1 },
  sectionCount: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 20 },
  sectionCountText: { fontSize: 10, fontFamily: "Inter_600SemiBold" },
  logCard: { flexDirection: "row", alignItems: "flex-start", gap: 12, marginHorizontal: 16, marginBottom: 8, padding: 14, borderRadius: 14, borderWidth: 1, overflow: "hidden" },
  logLeft: { width: 40, height: 40, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  logTop: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  logBadges: { flexDirection: "row", gap: 6 },
  catBadge: { paddingHorizontal: 7, paddingVertical: 2, borderRadius: 20 },
  catBadgeText: { fontSize: 10, fontFamily: "Inter_600SemiBold" },
  sevBadge: { paddingHorizontal: 7, paddingVertical: 2, borderRadius: 20 },
  sevBadgeText: { fontSize: 10, fontFamily: "Inter_600SemiBold" },
  logTime: { fontSize: 10, fontFamily: "Inter_400Regular" },
  logAction: { fontSize: 13, fontFamily: "Inter_600SemiBold" },
  logTarget: { fontSize: 12, fontFamily: "Inter_400Regular" },
  logUserRow: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 2 },
  logAvatar: { width: 20, height: 20, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  logAvatarText: { fontSize: 8, fontFamily: "Inter_700Bold" },
  logUser: { fontSize: 11, fontFamily: "Inter_400Regular" },
  severityStripe: { position: "absolute", right: 0, top: 0, bottom: 0, width: 3 },
  empty: { alignItems: "center", justifyContent: "center", padding: 60, gap: 12 },
  emptyText: { fontSize: 14, fontFamily: "Inter_400Regular", textAlign: "center" },
  retryBtn: { paddingHorizontal: 18, paddingVertical: 10, borderRadius: 10 },
  retryBtnText: { color: "#fff", fontSize: 13, fontFamily: "Inter_600SemiBold" },
  modalOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.5)", justifyContent: "flex-end" },
  detailModal: { borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 24, gap: 16, maxHeight: "85%" },
  detailTop: { flexDirection: "row", alignItems: "flex-start", gap: 12 },
  detailIcon: { width: 48, height: 48, borderRadius: 14, alignItems: "center", justifyContent: "center" },
  detailAction: { fontSize: 16, fontFamily: "Inter_700Bold" },
  detailSection: { borderRadius: 14, borderWidth: 1, overflow: "hidden" },
  detailRow: { padding: 12, gap: 3 },
  detailLabel: { fontSize: 11, fontFamily: "Inter_400Regular" },
  detailValue: { fontSize: 13, fontFamily: "Inter_500Medium" },
  detailSep: { height: 1, marginHorizontal: 12 },
  detailBtns: { flexDirection: "row", gap: 10 },
  detailBtn: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, paddingVertical: 12, borderRadius: 12 },
  detailBtnText: { fontSize: 13, fontFamily: "Inter_600SemiBold" },
});
