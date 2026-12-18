import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { NemoButton } from '../src/components/ui/NemoButton';
import { NemoCard } from '../src/components/ui/NemoCard';
import { DataBadge, StateView } from '../src/components/ui/StateView';
import { financeService } from '../src/services/financeService';
import { colors, spacing, typography } from '../src/theme/tokens';
import { formatShortDate } from '../src/utils/format';

export default function NotificationsScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['notification-logs'],
    queryFn: () => financeService.listNotificationLogs(),
  });

  const markReadMutation = useMutation({
    mutationFn: () => financeService.markAllNotificationsRead(),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['notification-logs'] }),
  });

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <Pressable onPress={() => router.back()} style={styles.backRow}>
          <Ionicons name="arrow-back" size={20} color={colors.navy} />
          <Text style={styles.backText}>Back</Text>
        </Pressable>

        <View style={styles.header}>
          <Text style={styles.title}>Financial Alerts</Text>
          {data && data.some((n) => !n.read) ? (
            <NemoButton
              title="Mark all read"
              variant="ghost"
              loading={markReadMutation.isPending}
              onPress={() => markReadMutation.mutate()}
            />
          ) : null}
        </View>

        {isLoading ? (
          <StateView mode="loading" title="Loading alerts..." />
        ) : isError ? (
          <StateView
            mode="error"
            title="Could not load alerts"
            actionLabel="Retry"
            onAction={() => void refetch()}
          />
        ) : !data || data.length === 0 ? (
          <StateView
            mode="empty"
            title="All caught up!"
            message="Budget alerts and savings milestone celebrations will appear here."
          />
        ) : (
          data.map((item) => (
            <NemoCard key={item.id} style={styles.card}>
              <View style={styles.rowTop}>
                <DataBadge
                  label={item.category}
                  tone={item.category === 'BUDGET_ALERT' ? 'warning' : 'verified'}
                />
                <Text style={styles.date}>{formatShortDate(item.createdAt)}</Text>
              </View>
              <Text style={styles.itemTitle}>{item.title}</Text>
              <Text style={styles.itemBody}>{item.body}</Text>
            </NemoCard>
          ))
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  scroll: { padding: spacing.lg, maxWidth: 600, width: '100%', alignSelf: 'center', gap: spacing.md },
  backRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  backText: { ...typography.bodyMedium, color: colors.navy },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { ...typography.h1, color: colors.navy },
  card: { gap: 6 },
  rowTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  date: { ...typography.micro, color: colors.textMuted },
  itemTitle: { ...typography.h3, color: colors.navy },
  itemBody: { ...typography.body, color: colors.textSecondary },
});
