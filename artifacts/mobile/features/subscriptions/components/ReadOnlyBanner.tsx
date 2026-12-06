import { Feather } from "@expo/vector-icons";
import React, { useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { useAuth } from "@/context/AuthContext";
import { useLanguage } from "@/context/LanguageContext";
import { apiRequest } from "@/lib/api";

const POLL_MS = 5 * 60 * 1000;

/**
 * Tells every role that the condominium is read-only: suspended (itself or
 * through its syndic company) or archived. The server already refuses the
 * writes (423); without this banner users only learned it from an error.
 */
export default function ReadOnlyBanner() {
  const { token, user } = useAuth();
  const { t } = useLanguage();
  const [status, setStatus] = useState<string | null>(null);

  useEffect(() => {
    if (!token || !user || user.role === "super_admin") return;
    let alive = true;
    const check = async () => {
      try {
        const res = await apiRequest<{ data: { syndicateStatus?: string | null } }>("/auth/me", "GET", undefined, token);
        if (alive) setStatus(res?.data?.syndicateStatus ?? null);
      } catch { /* silent: the banner is informative only */ }
    };
    check();
    const iv = setInterval(check, POLL_MS);
    return () => { alive = false; clearInterval(iv); };
  }, [token, user?.id, user?.role, user?.syndicateId]);

  if (status !== "suspended" && status !== "archived") return null;
  return (
    <View style={styles.banner} accessibilityRole="alert">
      <Feather name="lock" size={13} color="#C8323C" />
      <Text style={styles.text} numberOfLines={2}>{t(status === "archived" ? "roArchived" : "roSuspended")}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    flexDirection: "row", alignItems: "center", gap: 8,
    paddingHorizontal: 14, paddingVertical: 8,
    backgroundColor: "#C8323C15", borderBottomWidth: 1, borderColor: "#C8323C40",
  },
  text: { flex: 1, fontSize: 11, fontFamily: "Inter_500Medium", color: "#C8323C" },
});
