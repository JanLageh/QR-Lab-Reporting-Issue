import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { api } from '../services/api';
import { COLORS } from '../theme/colors';
import { StaffNotification } from '../types';

export function AlertsScreen({
  refreshTrigger,
  onUnreadChange,
  onOpenDashboard,
}: {
  refreshTrigger: number;
  onUnreadChange: (count: number) => void;
  onOpenDashboard?: () => void;
}) {
  const [notifications, setNotifications] = useState<StaffNotification[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadAlerts = useCallback(async () => {
    try {
      const res = await api.getNotifications();
      setNotifications(res.notifications);
      onUnreadChange(res.unreadCount);
    } catch (err: any) {
      console.warn('Failed to load notifications:', err.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [onUnreadChange]);

  useEffect(() => {
    loadAlerts();
    const timer = setInterval(loadAlerts, 10000);
    return () => clearInterval(timer);
  }, [loadAlerts, refreshTrigger]);

  async function handleMarkRead(id: string) {
    try {
      await api.markNotificationRead(id);
      await loadAlerts();
    } catch {
      // ignore
    }
  }

  async function handleMarkAllRead() {
    try {
      await api.markAllNotificationsRead();
      await loadAlerts();
    } catch {
      // ignore
    }
  }

  const hasUnread = notifications.some((n) => !n.read);

  return (
    <ScrollView
      contentContainerStyle={styles.container}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => {
            setRefreshing(true);
            loadAlerts();
          }}
        />
      }
    >
      <View style={styles.infoBanner}>
        <Ionicons name="notifications-outline" size={20} color={COLORS.primary} />
        <Text style={styles.infoText}>
          Real-time IT technician alerts dispatched automatically whenever a student submits a Concern or Report.
        </Text>
      </View>

      {hasUnread && (
        <TouchableOpacity style={styles.markAllBtn} onPress={handleMarkAllRead}>
          <Ionicons name="checkmark-done-outline" size={16} color={COLORS.primary} />
          <Text style={styles.markAllText}>Mark All as Read</Text>
        </TouchableOpacity>
      )}

      {loading ? (
        <ActivityIndicator size="large" color={COLORS.primary} style={{ marginTop: 32 }} />
      ) : notifications.length === 0 ? (
        <View style={styles.emptyBox}>
          <Ionicons name="notifications-off-outline" size={44} color={COLORS.textMuted} />
          <Text style={styles.emptyText}>No alerts yet.</Text>
        </View>
      ) : (
        notifications.map((n) => (
          <TouchableOpacity
            key={n.id}
            style={[styles.card, !n.read && styles.cardUnread]}
            onPress={async () => {
              if (!n.read) await handleMarkRead(n.id);
              onOpenDashboard?.();
            }}
          >
            <View style={styles.cardTop}>
              <View style={styles.leftRow}>
                {!n.read && <View style={styles.unreadDot} />}
                <Text style={styles.wsTitle}>
                  {n.workstationId} • {n.category}
                </Text>
              </View>
              <Text style={styles.timeText}>{new Date(n.createdAt).toLocaleTimeString()}</Text>
            </View>
            <Text style={styles.msg}>{n.message}</Text>
            <View style={styles.channelRow}>
              <View
                style={[
                  styles.channelPill,
                  {
                    backgroundColor:
                      n.formType === 'Concern' ? COLORS.warningLight : COLORS.dangerLight,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.channelText,
                    { color: n.formType === 'Concern' ? COLORS.warning : COLORS.danger },
                  ]}
                >
                  {(n.formType || 'Report').toUpperCase()}
                </Text>
              </View>
              {(n.channels || ['in-app']).map((ch) => (
                <View key={ch} style={styles.channelPill}>
                  <Text style={styles.channelText}>{ch.toUpperCase()}</Text>
                </View>
              ))}
              <Text style={styles.tapHint}>{n.read ? 'Open Dashboard' : 'Tap to view'}</Text>
            </View>
          </TouchableOpacity>
        ))
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, gap: 10, paddingBottom: 32 },
  infoBanner: {
    flexDirection: 'row',
    gap: 10,
    alignItems: 'center',
    backgroundColor: COLORS.primaryLight,
    padding: 12,
    borderRadius: 12,
  },
  infoText: { flex: 1, fontSize: 12, color: COLORS.primaryDark, fontWeight: '600', lineHeight: 17 },
  markAllBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-end',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  markAllText: { fontSize: 12, fontWeight: '700', color: COLORS.primary },
  emptyBox: { alignItems: 'center', paddingVertical: 40, gap: 8 },
  emptyText: { color: COLORS.textMuted, fontSize: 14, fontWeight: '600' },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 6,
  },
  cardUnread: { borderLeftWidth: 4, borderLeftColor: COLORS.primary, backgroundColor: '#F8FAFF' },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  leftRow: { flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1 },
  unreadDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: COLORS.primary },
  wsTitle: { fontSize: 14, fontWeight: '800', color: COLORS.text },
  timeText: { fontSize: 11, color: COLORS.textMuted },
  msg: { fontSize: 13, color: COLORS.textSecondary, lineHeight: 18 },
  channelRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 },
  channelPill: { backgroundColor: COLORS.successLight, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999 },
  channelText: { fontSize: 10, fontWeight: '800', color: COLORS.success },
  tapHint: { marginLeft: 'auto', fontSize: 11, color: COLORS.primary, fontWeight: '600' },
});
