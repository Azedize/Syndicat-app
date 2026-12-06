import { Feather } from "@/components/ui/Feather";
import * as Haptics from "expo-haptics";
import { router } from "expo-router";
import React, { useState } from "react";
import {
  Platform,
  SectionList,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { KeyboardAwareScrollViewCompat } from "@/components/KeyboardAwareScrollViewCompat";
import Modal from "@/components/ui/AppModal";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/context/AuthContext";
import { useData } from "@/context/DataContext";
import { useBreakpoints } from "@/hooks/useBreakpoints";
import { useColors } from "@/hooks/useColors";
import { apiRequest } from "@/lib/api";
import { Share } from "react-native";
import { useToast } from "@/context/ToastContext";
import { useLanguage } from "@/context/LanguageContext";

type EventType = "meeting" | "election" | "echeance";

const TYPE_CONFIG: Record<EventType, { labelKey: string; color: string; icon: keyof typeof Feather.glyphMap }> = {
  meeting: { labelKey: "agendaTypeReunion", color: "#5A4AD6", icon: "users" },
  election: { labelKey: "agendaTypeElection", color: "#C98511", icon: "check-square" },
  echeance: { labelKey: "agendaTypeEcheance", color: "#13976C", icon: "credit-card" },
};

interface AgendaEvent {
  id: string;
  title: string;
  type: EventType;
  date: string;
  time?: string;
  endTime?: string;
  location?: string;
  description: string;
  status: "upcoming" | "today" | "completed" | "cancelled";
  participants?: number;
  mandatory?: boolean;
  organizer?: string;
}

type FilterType = "all" | EventType;
type ViewMode = "list" | "timeline";

export default function AgendaScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { meetings, elections } = useData();
  const { user } = useAuth();
  // The co-owner's own calls for funds still to settle: their real due dates.
  // (Replaces the « cotisations » of the former trade-union module.)
  const charges = useQuery({
    queryKey: ["agenda-charges", user?.id],
    enabled: user?.role === "member",
    queryFn: async () =>
      ((await apiRequest<{ data: { id: string; period: string; type: string; dueDate: string | null; amount: string; amountPaid: string | null; status: string }[] }>("/appels-de-fonds")).data ?? [])
        .filter((c) => ["pending", "overdue", "partially_paid", "pending_validation"].includes(c.status) && !!c.dueDate),
  });
  const { isWide } = useBreakpoints();
  const topPad = isWide ? 0 : (Platform.OS === "web" ? 67 : insets.top);
  const { t, lang } = useLanguage();
  const { showToast } = useToast();
  const [filter, setFilter] = useState<FilterType>("all");
  const [viewMode, setViewMode] = useState<ViewMode>("list");
  const [selected, setSelected] = useState<AgendaEvent | null>(null);
  const [showUpcomingOnly, setShowUpcomingOnly] = useState(false);

  const today = new Date();
  const locale = lang === "ar" ? "ar-MA" : lang === "en" ? "en-US" : lang === "es" ? "es-ES" : "fr-FR";
  const formatDate = (dateStr: string, options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat(locale, options).format(new Date(dateStr));
  const formatMonthYear = (dateStr: string) => formatDate(dateStr, { month: "long", year: "numeric" });
  const formatShortDate = (dateStr: string) => formatDate(dateStr, { day: "numeric", month: "short" });
  const formatCurrency = (amount: number | string) =>
    new Intl.NumberFormat(locale, { style: "currency", currency: "MAD", maximumFractionDigits: 2 }).format(Number(amount) || 0);

  const dataEvents: AgendaEvent[] = [
    ...meetings.map((m) => ({
      id: m.id,
      title: m.title,
      type: "meeting" as EventType,
      date: m.date,
      time: m.time,
      location: m.location,
      description: m.description ?? "",
      status: new Date(m.date) >= today ? "upcoming" as const : "completed" as const,
       organizer: t("agendaOrganizerBureau"),
    })),
    ...elections.map((e) => ({
      id: e.id,
      title: e.title,
      type: "election" as EventType,
      date: e.startDate,
      description: e.description ?? "",
      status: new Date(e.startDate) >= today ? "upcoming" as const : "completed" as const,
       organizer: t("agendaOrganizerElectionCommission"),
    })),
    ...(charges.data ?? []).map((c) => {
      // Remaining amount, to the cent.
      const remaining = (Math.round(Number(c.amount) * 100) - Math.round(Number(c.amountPaid ?? 0) * 100)) / 100;
      return {
        id: c.id,
        title: t("agendaChargeTitle").replace("{period}", c.period),
        type: "echeance" as EventType,
        date: c.dueDate!,
        description: `${t("agendaPaymentDeadline")} — ${formatCurrency(remaining)}`,
        status: new Date(c.dueDate!) >= today ? "upcoming" as const : "completed" as const,
        organizer: t("agendaOrganizerSyndic"),
      };
    }),
  ];

  const allEvents = [...dataEvents].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

  const filtered = allEvents.filter((ev) => {
    const matchFilter = filter === "all" || ev.type === filter;
    const matchUpcoming = !showUpcomingOnly || ev.status === "upcoming" || ev.status === "today";
    return matchFilter && matchUpcoming;
  });

  // Group by month
  const grouped = filtered.reduce<Record<string, AgendaEvent[]>>((acc, ev) => {
    const key = formatMonthYear(ev.date);
    if (!acc[key]) acc[key] = [];
    acc[key].push(ev);
    return acc;
  }, {});

  const sections = Object.entries(grouped).map(([title, data]) => ({ title, data }));

  const upcomingCount = allEvents.filter((ev) => ev.status === "upcoming").length;
  const thisWeekCount = allEvents.filter((ev) => {
    const evDate = new Date(ev.date);
    const diff = (evDate.getTime() - today.getTime()) / 86400000;
    return diff >= 0 && diff <= 7;
  }).length;

  const FILTER_OPTIONS: { key: FilterType; label: string }[] = [
    { key: "all", label: t("agendaFilterAll") },
    { key: "meeting", label: t("agendaFilterMeetings") },
    { key: "election", label: t("agendaFilterElections") },
    { key: "echeance", label: t("agendaFilterEcheances") },
  ];

  // Build a minimal valid ICS (iCalendar) string from events so users can
  // import directly into Google Calendar, Apple Calendar, Outlook, etc.
  const buildICS = (events: AgendaEvent[]): string => {
    const pad = (n: number) => String(n).padStart(2, "0");
    const formatDt = (dateStr: string) => {
      const d = new Date(dateStr);
      return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}`;
    };
    const esc = (s: string) => s.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\n/g, "\\n");
    const lines = [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//MIZAN//Agenda Syndical//FR",
      "CALSCALE:GREGORIAN",
      "METHOD:PUBLISH",
    ];
    for (const ev of events) {
      lines.push(
        "BEGIN:VEVENT",
        `UID:mizan-${ev.id}@mizan.invalid`, // reserved domain: an identifier, not an address
        `DTSTART;VALUE=DATE:${formatDt(ev.date)}`,
        `DTEND;VALUE=DATE:${formatDt(ev.date)}`,
        `SUMMARY:${esc(ev.title)}`,
        `DESCRIPTION:${esc(ev.description)}`,
        ...(ev.location ? [`LOCATION:${esc(ev.location)}`] : []),
        "END:VEVENT",
      );
    }
    lines.push("END:VCALENDAR");
    return lines.join("\r\n");
  };

  const getDaysUntil = (dateStr: string) => {
    const diff = Math.ceil((new Date(dateStr).getTime() - today.getTime()) / 86400000);
    if (diff === 0) return t("agendaDaysToday");
    if (diff === 1) return t("agendaDaysTomorrow");
    // Word order differs by language (« il y a 5 jours », « 5 days ago »): whole sentences with {n}.
    if (diff === -1) return t("agendaDaysYesterday");
    if (diff < 0) return t("agendaDaysAgoN").replace("{n}", String(Math.abs(diff)));
    return t("agendaDaysInN").replace("{n}", String(diff));
  };

  const confirmAttendance = async (event: AgendaEvent) => {
    if (event.type !== "meeting") return; // nothing to record for other events
    try {
      await apiRequest(`/meetings/${event.id}/attend`, "POST");
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      showToast({ type: "success", title: t("agendaParticipationConfirmed"), message: t("agendaParticipationMsg") });
      setSelected(null);
    } catch {
      showToast({ type: "error", message: t("agendaParticipationError") });
    }
  };

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      {/* Header */}
      <View style={[styles.header, { paddingTop: topPad + 16, backgroundColor: colors.navy }]}>
        <View style={styles.headerRow}>
          <TouchableOpacity accessibilityRole="button" accessibilityLabel={t("back")} onPress={() => router.back()}>
            <Feather name="arrow-left" size={22} color="#fff" />
          </TouchableOpacity>
          <View style={{ flex: 1 }}>
            <Text style={styles.headerTitle}>{t("agendaHeaderTitle")}</Text>
            <Text style={styles.headerSub}>{t("agendaHeaderSub")}</Text>
          </View>
          <TouchableOpacity
            style={styles.viewBtn}
            onPress={() => { setViewMode(viewMode === "list" ? "timeline" : "list"); Haptics.selectionAsync(); }}
          >
            <Feather name={viewMode === "list" ? "align-left" : "columns"} size={18} color="#fff" />
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.viewBtn}
            onPress={() => {
              Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
              const upcoming = allEvents.filter((ev) => ev.status === "upcoming");
              if (upcoming.length === 0) {
                showToast({ type: "warning", message: t("agendaExportNoEvents") });
                return;
              }
              const ics = buildICS(upcoming);
              Share.share({ message: ics, title: t("agendaShareTitle") }).catch(() =>
                showToast({ type: "error", message: t("agendaExportError") })
              );
            }}
          >
            <Feather name="calendar" size={18} color="#fff" />
          </TouchableOpacity>
        </View>

        {/* Stats strip */}
        <View style={styles.statsStrip}>
          {[
            { icon: "calendar" as const, val: allEvents.length, label: t("agendaStatEvents"), color: "#fff" },
            { icon: "clock" as const, val: upcomingCount, label: t("agendaStatUpcoming"), color: "#F8D08A" },
            { icon: "zap" as const, val: thisWeekCount, label: t("agendaStatThisWeek"), color: "#7FE3B8" },
          ].map((s) => (
            <View key={s.label} style={styles.statBox}>
              <Feather name={s.icon} size={13} color={s.color} />
              <Text style={[styles.statVal, { color: s.color }]}>{s.val}</Text>
              <Text style={styles.statLabel}>{s.label}</Text>
            </View>
          ))}
        </View>
      </View>

      {/* Quick filters row */}
      <View style={[styles.quickFilters, { backgroundColor: colors.card, borderBottomColor: colors.border }]}>
        <TouchableOpacity
          style={[styles.upcomingToggle, {
            backgroundColor: showUpcomingOnly ? colors.primary + "15" : colors.muted,
            borderColor: showUpcomingOnly ? colors.primary : colors.border,
          }]}
          onPress={() => { setShowUpcomingOnly(!showUpcomingOnly); Haptics.selectionAsync(); }}
        >
          <Feather name="clock" size={13} color={showUpcomingOnly ? colors.primary : colors.mutedForeground} />
          <Text style={[styles.upcomingToggleText, { color: showUpcomingOnly ? colors.primary : colors.mutedForeground }]}>{t("agendaUpcomingOnly")}</Text>
        </TouchableOpacity>
      </View>

      {/* Type filter chips */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={[styles.chipBar, { backgroundColor: colors.card, borderBottomColor: colors.border }]}
        contentContainerStyle={styles.chipContent}
      >
        {FILTER_OPTIONS.map((opt) => {
          const cfg = opt.key !== "all" ? TYPE_CONFIG[opt.key as EventType] : null;
          return (
            <TouchableOpacity
              key={opt.key}
              style={[styles.chip, {
                backgroundColor: filter === opt.key ? (cfg?.color ?? colors.primary) : colors.muted,
              }]}
              onPress={() => { setFilter(opt.key); Haptics.selectionAsync(); }}
            >
              {cfg && <Feather name={cfg.icon} size={12} color={filter === opt.key ? "#fff" : colors.mutedForeground} />}
              <Text style={[styles.chipText, { color: filter === opt.key ? "#fff" : colors.mutedForeground }]}>{opt.label}</Text>
            </TouchableOpacity>
          );
        })}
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
            <Feather name="calendar" size={40} color={colors.mutedForeground} />
            <Text style={[styles.emptyText, { color: colors.mutedForeground }]}>{t("agendaEmptyTitle")}</Text>
          </View>
        }
        renderSectionHeader={({ section }) => (
          <View style={[styles.sectionHeader, { backgroundColor: colors.background }]}>
            <View style={[styles.sectionHeaderInner, { backgroundColor: colors.primary + "15" }]}>
              <Feather name="calendar" size={13} color={colors.primary} />
              <Text style={[styles.sectionHeaderText, { color: colors.tint }]}>{section.title}</Text>
              <View style={[styles.sectionCount, { backgroundColor: colors.primary }]}>
                <Text style={styles.sectionCountText}>{section.data.length}</Text>
              </View>
            </View>
          </View>
        )}
        renderItem={({ item: ev }) => {
          const typeCfg = TYPE_CONFIG[ev.type];
          const daysUntil = getDaysUntil(ev.date);
          const isCompleted = ev.status === "completed";
          const isPast = new Date(ev.date) < today;
          const isUrgent = !isPast && Math.ceil((new Date(ev.date).getTime() - today.getTime()) / 86400000) <= 3;

          return (
            <TouchableOpacity
              style={[styles.eventCard, {
                backgroundColor: colors.card,
                borderColor: colors.border,
                opacity: isCompleted ? 0.75 : 1,
              }]}
              onPress={() => { setSelected(ev); Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); }}
              activeOpacity={0.8}
            >
              {/* Left timeline line */}
              <View style={[styles.timelineSide, { backgroundColor: typeCfg.color }]} />

              <View style={{ flex: 1, padding: 14, paddingLeft: 0, gap: 8 }}>
                {/* Top row */}
                <View style={styles.cardTop}>
                  <View style={[styles.typeIcon, { backgroundColor: typeCfg.color + "15" }]}>
                    <Feather name={typeCfg.icon} size={16} color={typeCfg.color} />
                  </View>
                  <View style={{ flex: 1, gap: 3 }}>
                    <View style={styles.badgeRow}>
                      <View style={[styles.typeBadge, { backgroundColor: typeCfg.color + "15" }]}>
                        <Text style={[styles.typeBadgeText, { color: typeCfg.color }]}>{t(typeCfg.labelKey)}</Text>
                      </View>
                      {ev.mandatory && (
                        <View style={[styles.mandatoryBadge, { backgroundColor: colors.danger + "15" }]}>
                          <Feather name="alert-circle" size={10} color={colors.danger} />
                          <Text style={styles.mandatoryText}>{t("agendaMandatory")}</Text>
                        </View>
                      )}
                      {isCompleted && (
                        <View style={[styles.typeBadge, { backgroundColor: colors.success + "15" }]}>
                          <Text style={[styles.typeBadgeText, { color: colors.success }]}>{t("agendaCompleted")}</Text>
                        </View>
                      )}
                    </View>
                    <Text style={[styles.eventTitle, { color: colors.foreground }]}>{ev.title}</Text>
                  </View>

                  <View style={{ alignItems: "flex-end", gap: 4 }}>
                    <Text style={[styles.daysUntil, { color: isUrgent ? colors.danger : isCompleted ? colors.success : colors.primary }]}>
                      {daysUntil}
                    </Text>
                    <View style={[styles.dateBubble, { backgroundColor: typeCfg.color + "10" }]}>
                      <Text style={[styles.dateBubbleText, { color: typeCfg.color }]}>
                        {formatShortDate(ev.date)}
                      </Text>
                    </View>
                  </View>
                </View>

                {/* Meta */}
                <View style={styles.metaRow}>
                  {ev.time && (
                    <View style={styles.metaItem}>
                      <Feather name="clock" size={11} color={colors.mutedForeground} />
                      <Text style={[styles.metaText, { color: colors.mutedForeground }]}>
                        {ev.time}{ev.endTime ? ` – ${ev.endTime}` : ""}
                      </Text>
                    </View>
                  )}
                  {ev.location && (
                    <View style={styles.metaItem}>
                      <Feather name="map-pin" size={11} color={colors.mutedForeground} />
                      <Text style={[styles.metaText, { color: colors.mutedForeground }]} numberOfLines={1}>{ev.location}</Text>
                    </View>
                  )}
                  {ev.participants && (
                    <View style={styles.metaItem}>
                      <Feather name="users" size={11} color={colors.mutedForeground} />
                      <Text style={[styles.metaText, { color: colors.mutedForeground }]}>{ev.participants.toLocaleString()}</Text>
                    </View>
                  )}
                </View>

                <Text style={[styles.eventDesc, { color: colors.mutedForeground }]} numberOfLines={2}>{ev.description}</Text>
              </View>
            </TouchableOpacity>
          );
        }}
      />

      {/* Detail modal */}
      <Modal onRequestClose={() => setSelected(null)} visible={!!selected} animationType="slide" presentationStyle="pageSheet">
        {selected && (() => {
          const ev = selected;
          const typeCfg = TYPE_CONFIG[ev.type];
          const daysUntil = getDaysUntil(ev.date);
          const isPast = new Date(ev.date) < today;
          return (
            <View style={[styles.modal, { backgroundColor: colors.background }]}>
              <View style={[styles.modalHeader, { backgroundColor: typeCfg.color }]}>
                <TouchableOpacity onPress={() => setSelected(null)}>
                  <Feather name="x" size={22} color="#fff" />
                </TouchableOpacity>
                <View style={{ flex: 1 }}>
                  <View style={[styles.modalTypeBadge, { backgroundColor: "rgba(255,255,255,0.2)" }]}>
                    <Feather name={typeCfg.icon} size={12} color="#fff" />
                    <Text style={styles.modalTypeBadgeText}>{t(typeCfg.labelKey)}</Text>
                  </View>
                  <Text style={styles.modalTitle}>{ev.title}</Text>
                </View>
              </View>

              <KeyboardAwareScrollViewCompat bottomOffset={24} contentContainerStyle={{ padding: 20, gap: 18, paddingBottom: 40 }}>
                {/* Date highlight */}
                <View style={[styles.dateHighlight, { backgroundColor: typeCfg.color + "10", borderColor: typeCfg.color + "30" }]}>
                  <View style={styles.dateHighlightLeft}>
                    <Text style={[styles.dateHighlightDay, { color: typeCfg.color }]}>{new Date(ev.date).getDate()}</Text>
                    <Text style={[styles.dateHighlightMonth, { color: typeCfg.color }]}>
                      {formatMonthYear(ev.date)}
                    </Text>
                    <Text style={[styles.dateHighlightDow, { color: colors.mutedForeground }]}>
                      {formatDate(ev.date, { weekday: "long", day: "numeric", month: "long" })}
                    </Text>
                  </View>
                  <View style={styles.dateHighlightRight}>
                    <Text style={[styles.countdownLabel, { color: typeCfg.color }]}>{daysUntil}</Text>
                    {ev.time && (
                      <View style={styles.timeRow}>
                        <Feather name="clock" size={14} color={typeCfg.color} />
                        <Text style={[styles.timeText, { color: typeCfg.color }]}>
                          {ev.time}{ev.endTime ? ` – ${ev.endTime}` : ""}
                        </Text>
                      </View>
                    )}
                  </View>
                </View>

                {/* Info */}
                <View style={[styles.infoCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
                  {[
                    ev.location && { icon: "map-pin" as const, label: t("agendaModalLieu"), value: ev.location },
                    ev.organizer && { icon: "briefcase" as const, label: t("agendaModalOrganizer"), value: ev.organizer },
                    ev.participants && { icon: "users" as const, label: t("agendaModalParticipants"), value: `${ev.participants.toLocaleString(locale)} ${t("agendaPeople")}` },
                    { icon: "info" as const, label: t("agendaModalStatus"), value: isPast ? t("agendaModalStatusCompleted") : ev.mandatory ? t("agendaModalStatusMandatory") : t("agendaModalStatusOptional") },
                  ].filter(Boolean).map((item: any, i, arr) => (
                    <View key={item.label}>
                      {i > 0 && <View style={[styles.infoSep, { backgroundColor: colors.border }]} />}
                      <View style={styles.infoRow}>
                        <View style={[styles.infoIcon, { backgroundColor: typeCfg.color + "15" }]}>
                          <Feather name={item.icon} size={13} color={typeCfg.color} />
                        </View>
                        <View style={{ flex: 1 }}>
                          <Text style={[styles.infoLabel, { color: colors.mutedForeground }]}>{item.label}</Text>
                          <Text style={[styles.infoValue, { color: colors.foreground }]}>{item.value}</Text>
                        </View>
                      </View>
                    </View>
                  ))}
                </View>

                <View style={{ gap: 8 }}>
                  <Text style={[styles.descTitle, { color: colors.foreground }]}>{t("agendaDescription")}</Text>
                  <Text style={[styles.descText, { color: colors.mutedForeground }]}>{ev.description}</Text>
                </View>

                <View style={styles.modalActions}>
                  {/* Attendance is recorded for meetings only (POST /meetings/:id/attend). */}
                  {!isPast && ev.type === "meeting" && (
                    <TouchableOpacity
                      style={[styles.modalActionBtn, { backgroundColor: typeCfg.color }]}
                      onPress={() => confirmAttendance(ev)}
                    >
                      <Feather name="check" size={18} color="#fff" />
                      <Text style={styles.modalActionBtnText}>{t("agendaConfirmParticipation")}</Text>
                    </TouchableOpacity>
                  )}
                  {ev.type === "echeance" && (
                    <TouchableOpacity
                      style={[styles.modalActionBtn, { backgroundColor: typeCfg.color }]}
                      onPress={() => { setSelected(null); router.push("/charges" as any); }}
                      accessibilityRole="button"
                    >
                      <Feather name="credit-card" size={18} color="#fff" />
                      <Text style={styles.modalActionBtnText}>{t("agendaOpenCharges")}</Text>
                    </TouchableOpacity>
                  )}
                  <TouchableOpacity
                    style={[styles.modalActionBtn, { backgroundColor: colors.muted }]}
                    onPress={() => {
                      // Opening the share sheet is not a success yet.
                      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                      const ics = buildICS([ev]);
                      Share.share({ message: ics, title: ev.title }).catch(() =>
                        showToast({ type: "error", message: t("agendaEventExportError") })
                      );
                    }}
                  >
                    <Feather name="calendar" size={18} color={colors.foreground} />
                    <Text style={[styles.modalActionBtnText, { color: colors.foreground }]}>{t("agendaExportCalendar")}</Text>
                  </TouchableOpacity>
                </View>
              </KeyboardAwareScrollViewCompat>
            </View>
          );
        })()}
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: { paddingHorizontal: 20, paddingBottom: 20 },
  headerRow: { flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 14 },
  headerTitle: { fontSize: 18, fontFamily: "Inter_700Bold", color: "#fff" },
  headerSub: { fontSize: 12, fontFamily: "Inter_400Regular", color: "rgba(255,255,255,0.75)" },
  viewBtn: { width: 34, height: 34, borderRadius: 17, backgroundColor: "rgba(255,255,255,0.2)", alignItems: "center", justifyContent: "center" },
  statsStrip: { flexDirection: "row", backgroundColor: "rgba(255,255,255,0.12)", borderRadius: 14, padding: 12 },
  statBox: { flex: 1, alignItems: "center", gap: 4 },
  statVal: { fontSize: 18, fontFamily: "Inter_700Bold" },
  statLabel: { fontSize: 10, fontFamily: "Inter_400Regular", color: "rgba(255,255,255,0.75)" },
  quickFilters: { paddingHorizontal: 16, paddingVertical: 10, borderBottomWidth: 1 },
  upcomingToggle: { flexDirection: "row", alignItems: "center", gap: 6, alignSelf: "flex-start", paddingHorizontal: 12, paddingVertical: 7, borderRadius: 20, borderWidth: 1 },
  upcomingToggleText: { fontSize: 12, fontFamily: "Inter_600SemiBold" },
  chipBar: { flexShrink: 0, borderBottomWidth: 1 },
  chipContent: { flexDirection: "row", gap: 8, paddingHorizontal: 16, paddingVertical: 10, alignItems: "center" },
  chip: { flexDirection: "row", alignItems: "center", gap: 5, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20, flexShrink: 0 },
  chipText: { fontSize: 12, fontFamily: "Inter_600SemiBold" },
  sectionHeader: { paddingHorizontal: 16, paddingVertical: 8 },
  sectionHeaderInner: { flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 20, alignSelf: "flex-start" },
  sectionHeaderText: { fontSize: 13, fontFamily: "Inter_700Bold" },
  sectionCount: { minWidth: 20, height: 20, borderRadius: 10, alignItems: "center", justifyContent: "center", paddingHorizontal: 5 },
  sectionCountText: { fontSize: 10, fontFamily: "Inter_700Bold", color: "#fff" },
  eventCard: { flexDirection: "row", marginHorizontal: 16, marginBottom: 10, borderRadius: 16, borderWidth: 1, overflow: "hidden" },
  timelineSide: { width: 4 },
  cardTop: { flexDirection: "row", gap: 10 },
  typeIcon: { width: 40, height: 40, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  badgeRow: { flexDirection: "row", flexWrap: "wrap", gap: 5 },
  typeBadge: { paddingHorizontal: 7, paddingVertical: 3, borderRadius: 20 },
  typeBadgeText: { fontSize: 10, fontFamily: "Inter_600SemiBold" },
  mandatoryBadge: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 7, paddingVertical: 3, borderRadius: 20 },
  mandatoryText: { fontSize: 10, fontFamily: "Inter_600SemiBold", color: "#C8323C" },
  eventTitle: { fontSize: 13, fontFamily: "Inter_600SemiBold", lineHeight: 18 },
  daysUntil: { fontSize: 11, fontFamily: "Inter_700Bold" },
  dateBubble: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 10 },
  dateBubbleText: { fontSize: 11, fontFamily: "Inter_700Bold" },
  metaRow: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  metaItem: { flexDirection: "row", alignItems: "center", gap: 4 },
  metaText: { fontSize: 11, fontFamily: "Inter_400Regular" },
  eventDesc: { fontSize: 12, fontFamily: "Inter_400Regular", lineHeight: 17 },
  empty: { alignItems: "center", justifyContent: "center", padding: 60, gap: 12 },
  emptyText: { fontSize: 14, fontFamily: "Inter_400Regular" },
  modal: { flex: 1 },
  modalHeader: { padding: 20, paddingTop: 50, flexDirection: "row", alignItems: "flex-start", gap: 14 },
  modalTitle: { fontSize: 18, fontFamily: "Inter_700Bold", color: "#fff", marginTop: 8, lineHeight: 24 },
  modalTypeBadge: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 20, alignSelf: "flex-start" },
  modalTypeBadgeText: { fontSize: 11, fontFamily: "Inter_600SemiBold", color: "#fff" },
  dateHighlight: { flexDirection: "row", padding: 20, borderRadius: 16, borderWidth: 1, alignItems: "center" },
  dateHighlightLeft: { flex: 1 },
  dateHighlightDay: { fontSize: 48, fontFamily: "Fraunces_600SemiBold", lineHeight: 54 },
  dateHighlightMonth: { fontSize: 18, fontFamily: "Inter_600SemiBold" },
  dateHighlightDow: { fontSize: 13, fontFamily: "Inter_400Regular", marginTop: 4 },
  dateHighlightRight: { alignItems: "flex-end", gap: 8 },
  countdownLabel: { fontSize: 16, fontFamily: "Inter_700Bold" },
  timeRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  timeText: { fontSize: 14, fontFamily: "Inter_600SemiBold" },
  infoCard: { borderRadius: 16, borderWidth: 1, overflow: "hidden" },
  infoRow: { flexDirection: "row", alignItems: "center", gap: 12, padding: 14 },
  infoIcon: { width: 34, height: 34, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  infoLabel: { fontSize: 11, fontFamily: "Inter_400Regular" },
  infoValue: { fontSize: 13, fontFamily: "Inter_500Medium", marginTop: 2 },
  infoSep: { height: 1, marginHorizontal: 14 },
  descTitle: { fontSize: 15, fontFamily: "Inter_700Bold" },
  descText: { fontSize: 13, fontFamily: "Inter_400Regular", lineHeight: 20 },
  modalActions: { gap: 10 },
  modalActionBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10, paddingVertical: 15, borderRadius: 14 },
  modalActionBtnText: { fontSize: 14, fontFamily: "Inter_700Bold", color: "#fff" },
});
