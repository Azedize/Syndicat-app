import { Feather } from "@/components/ui/Feather";
import ScreenHeader from "@/components/ScreenHeader";
import * as Haptics from "expo-haptics";
import { router } from "expo-router";
import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Linking,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { KeyboardAwareScrollViewCompat } from "@/components/KeyboardAwareScrollViewCompat";
import Modal from "@/components/ui/AppModal";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useActivity } from "@/context/ActivityContext";
import { useAuth } from "@/context/AuthContext";
import { useData, type Meeting } from "@/context/DataContext";
import { useFavorites } from "@/context/FavoritesContext";
import { useLanguage } from "@/context/LanguageContext";
import { formatDay } from "@/lib/formatDay";
import { isValidTime, isValidYmd } from "@/lib/dateInput";
import { useBreakpoints } from "@/hooks/useBreakpoints";
import { useColors } from "@/hooks/useColors";
import { apiRequest } from "@/lib/api";
import FilterTabs from "@/components/FilterTabs";
import EmptyState from "@/components/EmptyState";
import MizanFormField from "@/components/MizanFormField";
import { useToast } from "@/context/ToastContext";
import { ErrorState, LoadingState } from "@/components/DataState";

import { isLocationTbd } from "@/lib/defaultValues";
const TYPE_CONFIG: Record<
  string,
  { icon: keyof typeof Feather.glyphMap; color: string }
> = {
  board: { icon: "briefcase", color: "#5A4AD6" },
  general: { icon: "users", color: "#5A4AD6" },
  committee: { icon: "layers", color: "#13976C" },
  emergency: { icon: "alert-triangle", color: "#C8323C" },
  ag_ordinaire: { icon: "calendar", color: "#5A4AD6" },
  ag_extraordinaire: { icon: "alert-triangle", color: "#C8323C" },
  ag_constitutive: { icon: "flag", color: "#13976C" },
  ag_elective: { icon: "award", color: "#C98511" },
};
const DEFAULT_TYPE_ICON = { icon: "calendar" as const, color: "#6A6680" };

const STATUS_CONFIG_COLORS = {
  scheduled: "#5A4AD6",
  completed: "#13976C",
  cancelled: "#C8323C",
};

type FilterType = "all" | "scheduled" | "completed";

export default function MeetingsScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { user, token } = useAuth();
  const {
    dataLoading,
    meetingsLoadError,
    refreshData,
    meetings,
    confirmMeetingAttendance,
    addMeeting,
    updateMeeting,
  } = useData();
  const { logActivity } = useActivity();
  const { toggleFavorite, isFavorite } = useFavorites();
  const { t, lang, isRTL } = useLanguage();
  const FAV_ID = "screen-meetings";
  const [selected, setSelected] = useState<Meeting | null>(null);
  // The open sheet follows the list (attendance count, edits made elsewhere).
  useEffect(() => {
    setSelected((cur) => (cur ? meetings.find((m) => m.id === cur.id) ?? cur : cur));
  }, [meetings]);
  const [showCreate, setShowCreate] = useState(false);
  const [filter, setFilter] = useState<FilterType>("all");
  const [confirmed, setConfirmed] = useState<Set<string>>(new Set());
  const { isWide } = useBreakpoints();
  // FIX [Governance Bug]: isAdmin must NOT accidentally include tenant at UI level.
  // Previously `role !== "member"` allowed tenant to see management UI (though blocked at API).
  const isAdmin = [
    "super_admin",
    "syndicate_admin",
    "president",
    "treasurer",
    "secretary",
    "committee_member",
  ].includes(user?.role ?? "");
  const canCreateMeeting = isAdmin && user?.role !== "super_admin";
  const [saving, setSaving] = useState(false);
  const { showToast } = useToast();

  // Create form state
  const [newTitle, setNewTitle] = useState("");
  const [newDate, setNewDate] = useState("");
  const [newTime, setNewTime] = useState("");
  const [newLocation, setNewLocation] = useState("");
  const [newType, setNewType] = useState<Meeting["type"]>("board");
  const [newDesc, setNewDesc] = useState("");

  // Edit meeting state
  const [showEditMeeting, setShowEditMeeting] = useState(false);
  const [editMeeting, setEditMeeting] = useState<Meeting | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editDate, setEditDate] = useState("");
  const [editTime, setEditTime] = useState("");
  const [editLocation, setEditLocation] = useState("");
  const [editDesc, setEditDesc] = useState("");

  const typeLabel = (key: string) => {
    const map: Record<string, string> = {
      board: t("meetTypeBoard"),
      general: t("meetTypeGeneral"),
      committee: t("meetTypeCommittee"),
      emergency: t("typeUrgence"),
      ag_ordinaire: t("meetTypeOrdinary"),
      ag_extraordinaire: t("meetTypeExtraordinary"),
      ag_constitutive: t("meetTypeConstitutive"),
      ag_elective: t("meetTypeElective"),
    };
    return map[key] ?? t("defaultMeetType");
  };

  const statusLabel = (key: string) => {
    const map: Record<string, string> = {
      scheduled: t("statusScheduled"),
      completed: t("statusCompleted"),
      cancelled: t("statusCancelled"),
    };
    return map[key] ?? t("statusInProgress");
  };

  // A « scheduled » meeting whose date has passed is not upcoming (a meeting dated 2025
  // showed as « Prochaine réunion »).
  const now = new Date();
  const todayYmd = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  const filtered = meetings.filter(
    (m) => filter === "all" || (filter === "scheduled" ? m.status === "scheduled" && (m.date ?? "").slice(0, 10) >= todayYmd : m.status === filter),
  );
  // Soonest first: the list itself comes newest first, so its first scheduled
  // meeting was the furthest one, not the next one.
  const upcoming = meetings
    .filter((m) => m.status === "scheduled" && (m.date ?? "").slice(0, 10) >= todayYmd)
    .sort((a, b) => `${a.date} ${a.time ?? ""}`.localeCompare(`${b.date} ${b.time ?? ""}`));
  const meetingsLoading = dataLoading && meetings.length === 0;

  const handleConfirm = async (id: string, title: string) => {
    if (confirmed.has(id)) return;
    setConfirmed((prev) => new Set(prev).add(id));
    // Confirmed only once the API has saved it; otherwise the button is restored.
    if (!(await confirmMeetingAttendance(id))) {
      setConfirmed((prev) => {
        const next = new Set(prev);
        next.delete(id);
        return next;
      });
      return;
    }
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    showToast({
      type: "success",
      title: t("confirmAttendanceTitle"),
      message: `${t("meetingsPresenceFor")} « ${title} ».`,
    });
    logActivity({
      action: t("attendanceConfirmedLabel"),
      target: title,
      route: "/meetings",
      icon: "calendar",
      color: "#5A4AD6",
    });
  };

  const handleCreate = async () => {
    if (!newTitle.trim() || !newDate.trim() || saving) return;
    if (!isValidYmd(newDate)) { showToast({ type: "warning", title: t("error"), message: t("invalidDateFormat") }); return; }
    if (newTime.trim() && !isValidTime(newTime)) { showToast({ type: "warning", title: t("error"), message: t("invalidTimeFormat") }); return; }
    // A past date may be a meeting recorded after it was held: asked, not refused.
    if (newDate.trim() < todayYmd) {
      Alert.alert(t("meetingPastDateTitle"), t("meetingPastDateMessage"), [
        { text: t("cancel"), style: "cancel" },
        { text: t("meetingSaveAnyway"), onPress: () => void createMeeting() },
      ]);
      return;
    }
    await createMeeting();
  };

  const createMeeting = async () => {
    setSaving(true);
    try {
      const res = await apiRequest<{ data: any }>(
        "/meetings",
        "POST",
        {
          title: newTitle.trim(),
          date: newDate.trim(),
          time: newTime.trim() || "09:00",
          location: newLocation.trim(),
          type: newType,
          description: newDesc.trim(),
        },
        token,
      );
      const row = res.data;
      addMeeting({
        id: row.id,
        title: row.title,
        date: row.date,
        time: row.time,
        location: row.location,
        type: (row.type ?? "board") as Meeting["type"],
        status: (row.status ?? "scheduled") as Meeting["status"],
        description: row.description,
        agenda: row.agenda ? [row.agenda] : [],
        attendees: 0,
        userConfirmed: false,
      });
      setShowCreate(false);
      setNewTitle("");
      setNewDate("");
      setNewTime("");
      setNewLocation("");
      setNewDesc("");
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      logActivity({
        action: t("meetingCreatedLog"),
        target: newTitle,
        route: "/meetings",
        icon: "calendar",
        color: "#5A4AD6",
      });
    } catch (e: any) {
      showToast({
        type: "error",
        title: t("error"),
        message: e?.message ?? t("cannotCreateMeeting"),
      });
    } finally {
      setSaving(false);
    }
  };

  const handleEdit = async () => {
    if (!editMeeting || !editTitle.trim() || saving) return;
    if (!isValidYmd(editDate)) { showToast({ type: "warning", title: t("error"), message: t("invalidDateFormat") }); return; }
    if (editTime.trim() && !isValidTime(editTime)) { showToast({ type: "warning", title: t("error"), message: t("invalidTimeFormat") }); return; }
    setSaving(true);
    try {
      const res = await apiRequest<{ data: any }>(
        `/meetings/${editMeeting.id}${
          user?.role === "super_admin" && editMeeting.syndicateId
            ? `?supervision=true&syndicateId=${encodeURIComponent(editMeeting.syndicateId)}`
            : ""
        }`,
        "PUT",
        {
          title: editTitle.trim(),
          date: editDate.trim(),
          time: editTime.trim(),
          location: editLocation.trim(),
          description: editDesc.trim(),
        },
        token,
      );
      const row = res.data;
      const updated: Meeting = {
        ...editMeeting,
        title: row.title ?? editTitle,
        date: row.date ?? editDate,
        time: row.time ?? editTime,
        location: row.location ?? editLocation,
        description: row.description ?? editDesc,
      };
      updateMeeting(updated);
      if (selected?.id === updated.id) setSelected(updated);
      setShowEditMeeting(false);
      setEditMeeting(null);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      showToast({
        type: "success",
        message:
          t("meetingUpdatedSuccess") || "Réunion mise à jour avec succès.",
      });
    } catch (e: any) {
      showToast({
        type: "error",
        title: t("error"),
        message: e?.message ?? t("cannotEditMeeting"),
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      {/* Header */}
      <ScreenHeader
        title={t("meetingsTitle")}
        subtitle={`${upcoming.length} ${t("upcomingMeetings")}`}
        action2={{ icon: "star", label: t("docFavorite"), onPress: () => toggleFavorite({ id: FAV_ID, title: t("meetingsTitle"), icon: "calendar", color: "#5A4AD6", route: "/meetings" }) }}
        action={canCreateMeeting ? { icon: "plus", label: t("newItem"), onPress: () => { setShowCreate(true); Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); } } : undefined}
      />

      {/* Upcoming banner */}
      {upcoming.length > 0 && (
        <TouchableOpacity
          style={[styles.upcomingBanner, { backgroundColor: colors.primary }]}
          onPress={() => setSelected(upcoming[0]!)}
          activeOpacity={0.85}
        >
          <View
            style={[
              styles.upcomingIcon,
              { backgroundColor: "rgba(255,255,255,0.2)" },
            ]}
          >
            <Feather name="calendar" size={18} color="#fff" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.upcomingLabel}>{t("nextMeeting")}</Text>
            <Text style={styles.upcomingTitle} numberOfLines={1}>
              {upcoming[0]!.title}
            </Text>
            <Text style={styles.upcomingDate}>
              {formatDay(lang, upcoming[0]!.date)} · {upcoming[0]!.time}
            </Text>
          </View>
          <Feather
            name="chevron-right"
            size={18}
            color="rgba(255,255,255,0.7)"
          />
        </TouchableOpacity>
      )}

      <FilterTabs
        options={[
          { key: "all", label: t("allFilter") },
          { key: "scheduled", label: t("upcomingFilter") },
          { key: "completed", label: t("completedFilter") },
        ]}
        value={filter}
        onChange={(k) => setFilter(k as FilterType)}
        accentColor={colors.primary}
      />

      <FlatList
        data={filtered}
        keyExtractor={(m) => m.id}
        contentContainerStyle={{
          padding: 16,
          gap: 12,
          paddingBottom: insets.bottom + 40,
        }}
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={
          <EmptyState
            icon="calendar"
            title={t("noMeetings")}
            description={
              filter === "all"
                ? t("meetingsEmptyAll")
                : filter === "scheduled"
                  ? t("meetingsEmptyScheduled")
                  : t("meetingsEmptyPast")
            }
            actionLabel={canCreateMeeting ? t("meetingsPlanBtn") : undefined}
            onAction={
              canCreateMeeting
                ? () => {
                    setShowCreate(true);
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  }
                : undefined
            }
          />
        }
        renderItem={({ item: m }) => {
          const tc = TYPE_CONFIG[m.type] ?? DEFAULT_TYPE_ICON;
          const scColor =
            STATUS_CONFIG_COLORS[
              m.status as keyof typeof STATUS_CONFIG_COLORS
            ] ?? "#6A6680";
          const isConfirmed = confirmed.has(m.id);
          const isScheduled = m.status === "scheduled";
          const isEmergency =
            m.type === "emergency" || m.type === "ag_extraordinaire";

          return (
            <TouchableOpacity
              style={[
                styles.card,
                {
                  backgroundColor: colors.card,
                  borderColor: isEmergency ? colors.danger + "40" : colors.border,
                  borderLeftColor: tc.color,
                },
              ]}
              onPress={() => setSelected(m)}
              activeOpacity={0.8}
            >
              <View style={styles.cardRow}>
                <View
                  style={[
                    styles.meetIcon,
                    { backgroundColor: tc.color + "15" },
                  ]}
                >
                  <Feather name={tc.icon} size={20} color={tc.color} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text
                    style={[styles.meetTitle, { color: colors.foreground }]}
                    numberOfLines={1}
                  >
                    {m.title}
                  </Text>
                  <Text style={[styles.meetType, { color: tc.color }]}>
                    {typeLabel(m.type)}
                  </Text>
                </View>
                <View
                  style={[
                    styles.statusBadge,
                    { backgroundColor: scColor + "15" },
                  ]}
                >
                  <View
                    style={[styles.statusDot, { backgroundColor: scColor }]}
                  />
                  <Text style={[styles.statusLabel, { color: scColor }]}>
                    {statusLabel(m.status)}
                  </Text>
                </View>
              </View>

              <View style={[styles.infoRow, { backgroundColor: colors.muted }]}>
                <View style={styles.infoItem}>
                  <Feather
                    name="calendar"
                    size={12}
                    color={colors.mutedForeground}
                  />
                  <Text
                    style={[styles.infoText, { color: colors.mutedForeground }]}
                  >
                    {formatDay(lang, m.date)}
                  </Text>
                </View>
                <View style={styles.infoItem}>
                  <Feather
                    name="clock"
                    size={12}
                    color={colors.mutedForeground}
                  />
                  <Text
                    style={[styles.infoText, { color: colors.mutedForeground }]}
                  >
                    {m.time}
                  </Text>
                </View>
                <View style={styles.infoItem}>
                  <Feather
                    name="users"
                    size={12}
                    color={colors.mutedForeground}
                  />
                  <Text
                    style={[styles.infoText, { color: colors.mutedForeground }]}
                  >
                    {m.attendees} {t(m.attendees === 1 ? "participantOne" : "participants")}
                  </Text>
                </View>
              </View>

              <View style={styles.locationRow}>
                <Feather
                  name="map-pin"
                  size={12}
                  color={colors.mutedForeground}
                />
                <Text
                  style={[
                    styles.locationText,
                    { color: colors.mutedForeground },
                  ]}
                  numberOfLines={1}
                >
                  {isLocationTbd(m.location) ? t("locationTBD") : m.location}
                </Text>
              </View>

              {m.agenda && m.agenda.length > 0 ? (
                <View
                  style={[
                    styles.agendaPreview,
                    {
                      backgroundColor: colors.background,
                      borderColor: colors.border,
                    },
                  ]}
                >
                  <Text style={[styles.agendaLabel, { color: colors.tint }]}>
                    {t("agendaLabel")}
                  </Text>
                  {m.agenda.slice(0, 2).map((item, i) => (
                    <View key={i} style={styles.agendaItem}>
                      <View
                        style={[
                          styles.agendaBullet,
                          { backgroundColor: colors.primary },
                        ]}
                      />
                      <Text
                        style={[
                          styles.agendaText,
                          { color: colors.foreground },
                        ]}
                        numberOfLines={1}
                      >
                        {item}
                      </Text>
                    </View>
                  ))}
                  {m.agenda.length > 2 ? (
                    <Text
                      style={[styles.agendaMore, { color: colors.tint }]}
                    >
                      +{m.agenda.length - 2} {t("moreAgendaPoints")}
                    </Text>
                  ) : null}
                </View>
              ) : null}

              {isScheduled ? (
                <View style={styles.actions}>
                  <TouchableOpacity
                    style={[
                      styles.actionBtn,
                      { backgroundColor: colors.secondary },
                    ]}
                    onPress={() => setSelected(m)}
                  >
                    <Feather name="list" size={14} color={colors.primary} />
                    <Text
                      style={[styles.actionBtnText, { color: colors.tint }]}
                    >
                      {t("fullAgenda")}
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[
                      styles.actionBtn,
                      {
                        backgroundColor: isConfirmed
                          ? colors.success + "20"
                          : colors.primary,
                        borderColor: isConfirmed
                          ? colors.success
                          : "transparent",
                        borderWidth: isConfirmed ? 1 : 0,
                      },
                    ]}
                    onPress={() => handleConfirm(m.id, m.title)}
                    disabled={isConfirmed}
                  >
                    <Feather
                      name={isConfirmed ? "check-circle" : "user-check"}
                      size={14}
                      color={isConfirmed ? colors.success : "#fff"}
                    />
                    <Text
                      style={[
                        styles.actionBtnText,
                        { color: isConfirmed ? colors.success : "#fff" },
                      ]}
                    >
                      {isConfirmed
                        ? t("attendanceConfirmedLabel")
                        : t("confirmMyAttendance")}
                    </Text>
                  </TouchableOpacity>
                </View>
              ) : m.status === "completed" ? (
                <TouchableOpacity
                  style={[
                    styles.pvBtn,
                    {
                      borderColor: colors.primary + "40",
                      backgroundColor: colors.primary + "08",
                    },
                  ]}
                  onPress={() => {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                    router.push({
                      pathname: "/pv",
                      params: { meetingId: m.id },
                    } as any);
                  }}
                >
                  <Feather name="file-text" size={14} color={colors.primary} />
                  <Text style={[styles.pvBtnText, { color: colors.tint }]}>
                    {t("downloadPVBtn")}
                  </Text>
                </TouchableOpacity>
              ) : null}
            </TouchableOpacity>
          );
        }}
      />
      {meetingsLoading ? (
        <View
          style={[styles.stateOverlay, { backgroundColor: colors.background }]}
        >
          <LoadingState
            title={t("meetingsLoadingTitle")}
            description={t("meetingsLoadingDescription")}
          />
        </View>
      ) : meetingsLoadError && meetings.length === 0 ? (
        <View
          style={[styles.stateOverlay, { backgroundColor: colors.background }]}
        >
          <ErrorState
            title={t("meetingsUnavailableTitle")}
            description={t("meetingsUnavailableDescription")}
            retryLabel={t("retry")}
            onRetry={refreshData}
          />
        </View>
      ) : null}

      {/* Meeting detail modal */}
      <Modal onRequestClose={() => setSelected(null)}
        visible={!!selected}
        animationType="slide"
        presentationStyle="pageSheet"
      >
        {selected ? (
          <View style={[styles.modal, { backgroundColor: colors.background }]}>
            <View
              style={[styles.modalHeader, { borderBottomColor: colors.border }]}
            >
              <TouchableOpacity onPress={() => setSelected(null)}>
                <Feather name="x" size={22} color={colors.mutedForeground} />
              </TouchableOpacity>
              <View style={{ flex: 1, marginStart: 12 }}>
                <Text
                  style={[styles.modalTitle, { color: colors.foreground }]}
                  numberOfLines={1}
                >
                  {selected.title}
                </Text>
                <Text
                  style={[
                    styles.modalSub,
                    {
                      color: (TYPE_CONFIG[selected.type] ?? DEFAULT_TYPE_ICON)
                        .color,
                    },
                  ]}
                >
                  {typeLabel(selected.type)}
                </Text>
              </View>
              {isAdmin ? (
                <TouchableOpacity
                  style={[
                    styles.editMeetBtn,
                    { backgroundColor: colors.secondary },
                  ]}
                  onPress={() => {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                    setEditMeeting(selected);
                    setEditTitle(selected.title);
                    setEditDate(selected.date);
                    setEditTime(selected.time);
                    setEditLocation(isLocationTbd(selected.location) ? "" : selected.location);
                    setEditDesc(selected.description ?? "");
                    setShowEditMeeting(true);
                  }}
                >
                  <Feather name="edit-2" size={15} color={colors.primary} />
                </TouchableOpacity>
              ) : null}
            </View>

            <KeyboardAwareScrollViewCompat bottomOffset={24}
              contentContainerStyle={{
                padding: 20,
                gap: 16,
                paddingBottom: 40,
              }}
            >
              {/* Info row */}
              <View
                style={[
                  styles.detailInfoRow,
                  { backgroundColor: colors.card, borderColor: colors.border },
                ]}
              >
                {[
                  { icon: "calendar" as const, value: formatDay(lang, selected.date) },
                  { icon: "clock" as const, value: selected.time },
                  {
                    icon: "users" as const,
                    value: `${selected.attendees} ${t(selected.attendees === 1 ? "participantOne" : "participants")}`,
                  },
                ].map((item) => (
                  <View key={item.icon} style={styles.detailInfoItem}>
                    <Feather
                      name={item.icon}
                      size={14}
                      color={colors.primary}
                    />
                    <Text
                      style={[
                        styles.detailInfoText,
                        { color: colors.foreground },
                      ]}
                    >
                      {item.value}
                    </Text>
                  </View>
                ))}
              </View>

              {/* Location */}
              <View
                style={[
                  styles.locationCard,
                  { backgroundColor: colors.card, borderColor: colors.border },
                ]}
              >
                <Feather name="map-pin" size={16} color={colors.primary} />
                <View style={{ flex: 1 }}>
                  <Text
                    style={[
                      styles.locationCardLabel,
                      { color: colors.mutedForeground },
                    ]}
                  >
                    {t("locationLabel")}
                  </Text>
                  <Text
                    style={[
                      styles.locationCardValue,
                      { color: colors.foreground },
                    ]}
                  >
                    {isLocationTbd(selected.location) ? t("locationTBD") : selected.location}
                  </Text>
                </View>
                <TouchableOpacity
                  style={[
                    styles.mapBtn,
                    { backgroundColor: colors.primary + "15" },
                  ]}
                  onPress={() => {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                    Linking.openURL(
                      `https://maps.google.com/?q=${encodeURIComponent(selected?.location ?? "")}`,
                    ).catch(() =>
                      showToast({
                        type: "error",
                        title: t("navigationError"),
                        message: t("cannotOpenMaps"),
                      }),
                    );
                  }}
                >
                  <Feather name="navigation" size={14} color={colors.primary} />
                </TouchableOpacity>
              </View>

              {/* Description */}
              {selected.description ? (
                <View
                  style={[
                    styles.descCard,
                    {
                      backgroundColor: colors.card,
                      borderColor: colors.border,
                    },
                  ]}
                >
                  <Text
                    style={[styles.descLabel, { color: colors.foreground }]}
                  >
                    {t("descriptionLabel")}
                  </Text>
                  <Text
                    style={[styles.descText, { color: colors.mutedForeground }]}
                  >
                    {selected.description}
                  </Text>
                </View>
              ) : null}

              {/* Agenda */}
              {selected.agenda && selected.agenda.length > 0 ? (
                <View style={{ gap: 8 }}>
                  <Text
                    style={[
                      styles.agendaFullTitle,
                      { color: colors.foreground },
                    ]}
                  >
                    {t("agendaLabel")}
                  </Text>
                  {selected.agenda.map((item, i) => (
                    <View
                      key={i}
                      style={[
                        styles.agendaFullItem,
                        {
                          backgroundColor: colors.card,
                          borderColor: colors.border,
                        },
                      ]}
                    >
                      <View
                        style={[
                          styles.agendaNumber,
                          { backgroundColor: colors.primary },
                        ]}
                      >
                        <Text style={styles.agendaNumberText}>{i + 1}</Text>
                      </View>
                      <Text
                        style={[
                          styles.agendaFullText,
                          { color: colors.foreground },
                        ]}
                      >
                        {item}
                      </Text>
                    </View>
                  ))}
                </View>
              ) : null}

              {/* Attendance count */}
              <View
                style={[
                  styles.attendanceCard,
                  {
                    backgroundColor: colors.card,
                    borderColor: colors.border,
                    padding: 16,
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 12,
                  },
                ]}
              >
                <View
                  style={[
                    styles.attendeeAvatar,
                    { backgroundColor: colors.primary + "15" },
                  ]}
                >
                  <Feather name="users" size={18} color={colors.primary} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text
                    style={[
                      styles.attendanceTitleInline,
                      { color: colors.foreground },
                    ]}
                  >
                    {selected.attendees} {t(selected.attendees === 1 ? "participantOne" : "participants")}
                  </Text>
                  {selected.userConfirmed ? (
                    <Text
                      style={{
                        fontSize: 11,
                        fontFamily: "Inter_400Regular",
                        color: colors.success,
                        marginTop: 2,
                      }}
                    >
                      ✓ {t("presenceConfirmed")}
                    </Text>
                  ) : (
                    <Text
                      style={{
                        fontSize: 11,
                        fontFamily: "Inter_400Regular",
                        color: colors.mutedForeground,
                        marginTop: 2,
                      }}
                    >
                      {t("confirmMyAttendance")}
                    </Text>
                  )}
                </View>
              </View>

              {/* Actions */}
              {selected.status === "scheduled" ? (
                <View style={{ gap: 10 }}>
                  <TouchableOpacity
                    style={[
                      styles.confirmBtn,
                      {
                        backgroundColor: confirmed.has(selected.id)
                          ? colors.success + "15"
                          : colors.primary,
                        borderColor: confirmed.has(selected.id)
                          ? colors.success
                          : "transparent",
                        borderWidth: confirmed.has(selected.id) ? 1 : 0,
                      },
                    ]}
                    onPress={() => handleConfirm(selected.id, selected.title)}
                    disabled={confirmed.has(selected.id)}
                  >
                    <Feather
                      name={
                        confirmed.has(selected.id)
                          ? "check-circle"
                          : "user-check"
                      }
                      size={16}
                      color={
                        confirmed.has(selected.id) ? colors.success : "#fff"
                      }
                    />
                    <Text
                      style={[
                        styles.confirmBtnText,
                        {
                          color: confirmed.has(selected.id)
                            ? colors.success
                            : "#fff",
                        },
                      ]}
                    >
                      {confirmed.has(selected.id)
                        ? t("attendanceConfirmedLabel")
                        : t("confirmMyAttendance")}
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[
                      styles.calBtn,
                      {
                        borderColor: colors.primary + "40",
                        backgroundColor: colors.primary + "08",
                      },
                    ]}
                    onPress={() => {
                      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                      // Google Calendar wants YYYYMMDDTHHMMSS; meetings are stored as YYYY-MM-DD + HH:MM, one hour long by default
                      const day = (selected?.date ?? "").slice(0, 10).replace(/-/g, "");
                      const [hh = "09", mm = "00"] = (selected?.time ?? "").split(":");
                      const end = String(Math.min(Number(hh) + 1, 23)).padStart(2, "0");
                      const isoDate = `${day}T${hh.padStart(2, "0")}${mm.slice(0, 2)}00/${day}T${end}${mm.slice(0, 2)}00`;
                      Linking.openURL(
                        `https://calendar.google.com/calendar/r/eventedit?text=${encodeURIComponent(selected?.title ?? "")}&dates=${isoDate}&details=${encodeURIComponent(selected?.description ?? "")}&location=${encodeURIComponent(selected?.location ?? "")}`,
                      ).catch(() =>
                        showToast({
                          type: "info",
                          title: t("calendarTitle"),
                          message: `"${selected?.title}" ${formatDay(lang, selected?.date)} ${selected?.time}.`,
                        }),
                      );
                    }}
                  >
                    <Feather name="calendar" size={16} color={colors.primary} />
                    <Text
                      style={[styles.calBtnText, { color: colors.tint }]}
                    >
                      {t("calendar")}
                    </Text>
                  </TouchableOpacity>
                </View>
              ) : selected.status === "completed" ? (
                <TouchableOpacity
                  style={[
                    styles.confirmBtn,
                    { backgroundColor: colors.primary },
                  ]}
                  onPress={() => {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                    setSelected(null);
                    router.push({
                      pathname: "/pv",
                      params: { meetingId: selected.id },
                    } as any);
                  }}
                >
                  <Feather name="file-text" size={16} color="#fff" />
                  <Text style={[styles.confirmBtnText, { color: "#fff" }]}>
                    {t("downloadPVBtn")}
                  </Text>
                </TouchableOpacity>
              ) : null}
            </KeyboardAwareScrollViewCompat>
          </View>
        ) : null}
      </Modal>

      {/* Create meeting modal */}
      <Modal onRequestClose={() => setShowCreate(false)}
        visible={showCreate}
        animationType="slide"
        presentationStyle="pageSheet"
      >
        <View style={[styles.modal, { backgroundColor: colors.background }]}>
          <View
            style={[styles.modalHeader, { borderBottomColor: colors.border }]}
          >
            <Text style={[styles.modalTitle, { color: colors.foreground }]}>
              {t("createMeeting")}
            </Text>
            <TouchableOpacity onPress={() => setShowCreate(false)}>
              <Feather name="x" size={22} color={colors.mutedForeground} />
            </TouchableOpacity>
          </View>

          <KeyboardAwareScrollViewCompat bottomOffset={24}
            contentContainerStyle={{ padding: 20, gap: 16, paddingBottom: 40 }}
          >
            {/* Type selector */}
            <View style={{ gap: 8 }}>
              <Text style={[styles.fieldLabel, { color: colors.foreground }]}>
                {t("meetingTypeLabel")}
              </Text>
              <View style={styles.typeGrid}>
                {(
                  Object.entries(TYPE_CONFIG) as [
                    Meeting["type"],
                    (typeof TYPE_CONFIG)[keyof typeof TYPE_CONFIG],
                  ][]
                ).map(([key, cfg]) => (
                  <TouchableOpacity
                    key={key}
                    style={[
                      styles.typeChip,
                      {
                        backgroundColor:
                          newType === key ? cfg.color : colors.background,
                        borderColor:
                          newType === key ? cfg.color : colors.border,
                      },
                    ]}
                    onPress={() => setNewType(key)}
                  >
                    <Feather
                      name={cfg.icon}
                      size={14}
                      color={newType === key ? "#fff" : colors.mutedForeground}
                    />
                    <Text
                      style={[
                        styles.typeChipText,
                        {
                          color:
                            newType === key ? "#fff" : colors.mutedForeground,
                        },
                      ]}
                    >
                      {typeLabel(key)}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            {[
              {
                icon: "edit-3" as const,
                label: t("meetingTitleLabel"),
                value: newTitle,
                setter: setNewTitle,
                placeholder: t("meetingTitlePlaceholder"),
              },
              {
                icon: "calendar" as const,
                label: t("meetingDateLabel"),
                value: newDate,
                setter: setNewDate,
                placeholder: t("meetingDatePlaceholder"),
              },
              {
                icon: "clock" as const,
                label: t("meetingTimeLabel"),
                value: newTime,
                setter: setNewTime,
                placeholder: t("meetingTimePlaceholder"),
              },
              {
                icon: "map-pin" as const,
                label: t("locationLabel"),
                value: newLocation,
                setter: setNewLocation,
                placeholder: t("meetingLocationPlaceholder"),
              },
              {
                icon: "file-text" as const,
                label: t("meetingDescLabel"),
                value: newDesc,
                setter: setNewDesc,
                placeholder: t("meetingDescriptionPlaceholder"),
              },
            ].map((field) => (
              <MizanFormField
                key={field.label}
                label={field.label}
                icon={field.icon}
                accessibilityLabel={field.label}
              >
                <TextInput
                  style={[
                    styles.fieldInput,
                    {
                      color: colors.foreground,
                      textAlign: "auto",
                    },
                    field.label === t("meetingDescLabel")
                      ? { minHeight: 80, textAlignVertical: "top" }
                      : null,
                  ]}
                  value={field.value}
                  onChangeText={field.setter}
                  placeholder={field.placeholder}
                  placeholderTextColor={colors.mutedForeground}
                  multiline={field.label === t("meetingDescLabel")}
                />
              </MizanFormField>
            ))}

            <TouchableOpacity
              style={[
                styles.confirmBtn,
                {
                  backgroundColor:
                    newTitle.trim() && newDate.trim() && !saving
                      ? colors.primary
                      : colors.muted,
                },
              ]}
              onPress={handleCreate}
              disabled={!newTitle.trim() || !newDate.trim() || saving}
            >
              {saving ? (
                <ActivityIndicator
                  size="small"
                  color={colors.mutedForeground}
                />
              ) : (
                <>
                  <Feather
                    name="calendar"
                    size={16}
                    color={
                      newTitle.trim() && newDate.trim()
                        ? "#fff"
                        : colors.mutedForeground
                    }
                  />
                  <Text
                    style={[
                      styles.confirmBtnText,
                      {
                        color:
                          newTitle.trim() && newDate.trim()
                            ? "#fff"
                            : colors.mutedForeground,
                      },
                    ]}
                  >
                    {t("save")}
                  </Text>
                </>
              )}
            </TouchableOpacity>
          </KeyboardAwareScrollViewCompat>
        </View>
      </Modal>

      {/* Edit meeting modal */}
      <Modal
        visible={showEditMeeting}
        transparent
        animationType="slide"
        onRequestClose={() => setShowEditMeeting(false)}
      >
        <View
          style={{
            flex: 1,
            backgroundColor: "rgba(0,0,0,0.45)",
            justifyContent: "flex-end",
          }}
        >
          <View
            style={{
              backgroundColor: colors.card,
              borderTopLeftRadius: 24,
              borderTopRightRadius: 24,
              padding: 24,
              maxHeight: "90%",
            }}
          >
            <View
              style={{
                width: 40,
                height: 4,
                borderRadius: 2,
                backgroundColor: colors.border,
                alignSelf: "center",
                marginBottom: 16,
              }}
            />
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                marginBottom: 20,
              }}
            >
              <Text
                style={{
                  flex: 1,
                  fontSize: 18,
                  fontFamily: "Inter_700Bold",
                  color: colors.foreground,
                }}
              >
                {t("edit")}
              </Text>
              <TouchableOpacity onPress={() => setShowEditMeeting(false)}>
                <Feather name="x" size={20} color={colors.mutedForeground} />
              </TouchableOpacity>
            </View>
            <KeyboardAwareScrollViewCompat bottomOffset={24}
              showsVerticalScrollIndicator={false}
              contentContainerStyle={{ gap: 14, paddingBottom: 20 }}
            >
              {[
                {
                  icon: "edit-3" as const,
                  label: t("meetingTitleLabel"),
                  value: editTitle,
                  setter: setEditTitle,
                  placeholder: t("meetingTitlePlaceholder"),
                },
                {
                  icon: "calendar" as const,
                  label: t("meetingDateLabel"),
                  value: editDate,
                  setter: setEditDate,
                  placeholder: t("meetingDatePlaceholder"),
                },
                {
                  icon: "clock" as const,
                  label: t("meetingTimeLabel"),
                  value: editTime,
                  setter: setEditTime,
                  placeholder: t("meetingTimePlaceholder"),
                },
                {
                  icon: "map-pin" as const,
                  label: t("locationLabel"),
                  value: editLocation,
                  setter: setEditLocation,
                  placeholder: t("meetingLocationPlaceholder"),
                },
                {
                  icon: "file-text" as const,
                  label: t("meetingDescLabel"),
                  value: editDesc,
                  setter: setEditDesc,
                  placeholder: t("meetingDescriptionPlaceholder"),
                },
              ].map((f) => (
                <MizanFormField
                  key={f.label}
                  label={f.label}
                  icon={f.icon}
                  accessibilityLabel={f.label}
                >
                  <TextInput
                    style={[
                      styles.fieldInput,
                      {
                        color: colors.foreground,
                        textAlign: "auto",
                        minHeight:
                          f.label === t("meetingDescLabel") ? 72 : undefined,
                      },
                    ]}
                    value={f.value}
                    onChangeText={f.setter}
                    placeholder={f.placeholder}
                    placeholderTextColor={colors.mutedForeground}
                    multiline={f.label === t("meetingDescLabel")}
                  />
                </MizanFormField>
              ))}
              <View style={{ flexDirection: "row", gap: 10, marginTop: 4 }}>
                <TouchableOpacity
                  style={{
                    flex: 1,
                    paddingVertical: 14,
                    borderRadius: 12,
                    borderWidth: 1,
                    borderColor: colors.border,
                    alignItems: "center",
                  }}
                  onPress={() => setShowEditMeeting(false)}
                >
                  <Text
                    style={{
                      fontSize: 14,
                      fontFamily: "Inter_600SemiBold",
                      color: colors.mutedForeground,
                    }}
                  >
                    {t("cancel")}
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={{
                    flex: 1,
                    paddingVertical: 14,
                    borderRadius: 12,
                    backgroundColor: saving ? colors.muted : colors.primary,
                    alignItems: "center",
                  }}
                  onPress={handleEdit}
                  disabled={saving}
                >
                  {saving ? (
                    <ActivityIndicator
                      size="small"
                      color={colors.mutedForeground}
                    />
                  ) : (
                    <Text
                      style={{
                        fontSize: 14,
                        fontFamily: "Inter_700Bold",
                        color: "#fff",
                      }}
                    >
                      {t("save")}
                    </Text>
                  )}
                </TouchableOpacity>
              </View>
            </KeyboardAwareScrollViewCompat>
          </View>
        </View>
      </Modal>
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
    borderBottomWidth: 1,
  },
  backBtn: { padding: 4 },
  title: { fontSize: 20, fontFamily: "Fraunces_600SemiBold" },
  subtitle: { fontSize: 11, fontFamily: "Inter_400Regular", marginTop: 2 },
  createBtn: {
    width: 38,
    height: 38,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
  },
  upcomingBanner: {
    flexDirection: "row",
    alignItems: "center",
    margin: 16,
    padding: 16,
    borderRadius: 16,
    gap: 12,
  },
  upcomingIcon: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  upcomingLabel: {
    fontSize: 10,
    fontFamily: "Inter_500Medium",
    color: "rgba(255,255,255,0.75)",
    marginBottom: 2,
  },
  upcomingTitle: { fontSize: 14, fontFamily: "Inter_700Bold", color: "#fff" },
  upcomingDate: {
    fontSize: 11,
    fontFamily: "Inter_400Regular",
    color: "rgba(255,255,255,0.8)",
    marginTop: 2,
  },
  empty: { alignItems: "center", gap: 12, marginTop: 60 },
  emptyText: { fontSize: 14, fontFamily: "Inter_400Regular" },
  card: {
    borderRadius: 18,
    borderWidth: 1,
    borderLeftWidth: 4,
    padding: 16,
    gap: 12,
  },
  cardRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  meetIcon: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  meetTitle: { fontSize: 14, fontFamily: "Inter_700Bold" },
  meetType: { fontSize: 11, fontFamily: "Inter_600SemiBold", marginTop: 2 },
  statusBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 20,
  },
  statusDot: { width: 6, height: 6, borderRadius: 3 },
  statusLabel: { fontSize: 10, fontFamily: "Inter_600SemiBold" },
  infoRow: {
    flexDirection: "row",
    borderRadius: 10,
    padding: 10,
    gap: 12,
    flexWrap: "wrap",
  },
  infoItem: { flexDirection: "row", alignItems: "center", gap: 5 },
  infoText: { fontSize: 12, fontFamily: "Inter_400Regular" },
  locationRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  locationText: { fontSize: 12, fontFamily: "Inter_400Regular", flex: 1 },
  agendaPreview: { borderRadius: 10, borderWidth: 1, padding: 12, gap: 6 },
  agendaLabel: { fontSize: 11, fontFamily: "Inter_700Bold", marginBottom: 2 },
  agendaItem: { flexDirection: "row", alignItems: "center", gap: 8 },
  agendaBullet: { width: 5, height: 5, borderRadius: 3 },
  agendaText: { fontSize: 12, fontFamily: "Inter_400Regular", flex: 1 },
  agendaMore: { fontSize: 11, fontFamily: "Inter_600SemiBold", marginTop: 2 },
  actions: { flexDirection: "row", gap: 10 },
  actionBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
    paddingVertical: 11,
    borderRadius: 12,
  },
  actionBtnText: { fontSize: 12, fontFamily: "Inter_600SemiBold" },
  pvBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
  },
  pvBtnText: { fontSize: 13, fontFamily: "Inter_600SemiBold" },
  modal: { flex: 1 },
  modalHeader: {
    flexDirection: "row",
    alignItems: "center",
    padding: 20,
    borderBottomWidth: 1,
  },
  modalTitle: {
    fontSize: 17,
    fontFamily: "Inter_700Bold",
    flex: 1,
    marginLeft: 0,
  },
  modalSub: { fontSize: 11, fontFamily: "Inter_600SemiBold", marginTop: 2 },
  editMeetBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  detailInfoRow: {
    flexDirection: "row",
    borderRadius: 14,
    borderWidth: 1,
    padding: 14,
    gap: 4,
  },
  detailInfoItem: { flex: 1, alignItems: "center", gap: 6 },
  detailInfoText: {
    fontSize: 12,
    fontFamily: "Inter_600SemiBold",
    textAlign: "center",
  },
  locationCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    borderRadius: 14,
    borderWidth: 1,
    padding: 14,
  },
  locationCardLabel: { fontSize: 11, fontFamily: "Inter_400Regular" },
  locationCardValue: {
    fontSize: 13,
    fontFamily: "Inter_600SemiBold",
    marginTop: 2,
  },
  mapBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  descCard: { borderRadius: 14, borderWidth: 1, padding: 14, gap: 8 },
  descLabel: { fontSize: 14, fontFamily: "Inter_700Bold" },
  descText: { fontSize: 13, fontFamily: "Inter_400Regular", lineHeight: 19 },
  agendaFullTitle: { fontSize: 15, fontFamily: "Inter_700Bold" },
  agendaFullItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    borderRadius: 12,
    borderWidth: 1,
    padding: 12,
  },
  agendaNumber: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: "center",
    justifyContent: "center",
  },
  agendaNumberText: {
    fontSize: 12,
    fontFamily: "Inter_700Bold",
    color: "#fff",
  },
  agendaFullText: { flex: 1, fontSize: 13, fontFamily: "Inter_500Medium" },
  attendanceTitle: { fontSize: 15, fontFamily: "Inter_700Bold" },
  attendanceTitleInline: { fontSize: 14, fontFamily: "Inter_700Bold" },
  attendanceCard: { borderRadius: 14, borderWidth: 1, overflow: "hidden" },
  attendeeRow: {
    flexDirection: "row",
    alignItems: "center",
    padding: 12,
    gap: 10,
  },
  attendeeAvatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
  },
  attendeeInitials: { fontSize: 12, fontFamily: "Inter_700Bold" },
  attendeeName: { flex: 1, fontSize: 13, fontFamily: "Inter_500Medium" },
  allAttendeesBtn: { alignItems: "center", padding: 12 },
  allAttendeesBtnText: { fontSize: 13, fontFamily: "Inter_600SemiBold" },
  confirmBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 15,
    borderRadius: 14,
  },
  confirmBtnText: { fontSize: 14, fontFamily: "Inter_700Bold" },
  calBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 14,
    borderRadius: 14,
    borderWidth: 1,
  },
  calBtnText: { fontSize: 14, fontFamily: "Inter_600SemiBold" },
  typeGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  typeChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 20,
    borderWidth: 1,
  },
  typeChipText: { fontSize: 12, fontFamily: "Inter_600SemiBold" },
  fieldLabel: { fontSize: 13, fontFamily: "Inter_500Medium" },
  fieldInput: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 14,
    fontFamily: "Inter_400Regular",
  },
  stateOverlay: { ...StyleSheet.absoluteFill, zIndex: 3 },
});
