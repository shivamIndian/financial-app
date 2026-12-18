import React, { useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import {
  CATEGORY_LABELS,
  EXPENSE_CATEGORIES,
  type BudgetSummaryDto,
  type SavingsGoalDto,
} from '@nemo/shared';
import { NemoMascot } from '../../src/components/nemo/NemoMascot';
import { ProgressBar } from '../../src/components/charts/FinanceCharts';
import { NemoButton } from '../../src/components/ui/NemoButton';
import { NemoCard } from '../../src/components/ui/NemoCard';
import { NemoInput } from '../../src/components/ui/NemoInput';
import { DataBadge, StateView } from '../../src/components/ui/StateView';
import { financeService } from '../../src/services/financeService';
import { scheduleLocalReminderNotification } from '../../src/services/notificationsHelper';
import { useKeyboardInset } from '../../src/hooks/useKeyboardInset';
import { colors, radii, spacing, typography } from '../../src/theme/tokens';
import { formatCurrency, formatShortDate } from '../../src/utils/format';

export default function PlanScreen() {
  const queryClient = useQueryClient();
  const keyboardInset = useKeyboardInset();
  const [tab, setTab] = useState<'BUDGETS' | 'GOALS'>('BUDGETS');

  // Budget Modal
  const [budgetModal, setBudgetModal] = useState(false);
  const [budgetCategory, setBudgetCategory] = useState<string>('GROCERIES');
  const [budgetLimit, setBudgetLimit] = useState('');
  const [budgetThreshold, setBudgetThreshold] = useState('80');

  // Goal Modal
  const [goalModal, setGoalModal] = useState(false);
  const [editingGoalId, setEditingGoalId] = useState<string | null>(null);
  const [goalName, setGoalName] = useState('');
  const [goalTarget, setGoalTarget] = useState('');
  const [goalCurrent, setGoalCurrent] = useState('0');
  const [goalDate, setGoalDate] = useState('');

  // Contribution Modal & Milestone Celebration
  const [contribGoal, setContribGoal] = useState<SavingsGoalDto | null>(null);
  const [contribAmount, setContribAmount] = useState('');
  const [celebrationBanner, setCelebrationBanner] = useState<string | null>(null);

  const budgetsQuery = useQuery({
    queryKey: ['budgets'],
    queryFn: () => financeService.listBudgets(),
  });

  const goalsQuery = useQuery({
    queryKey: ['savings'],
    queryFn: () => financeService.listSavings(),
  });

  const refreshPlan = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['budgets'] }),
      queryClient.invalidateQueries({ queryKey: ['savings'] }),
      queryClient.invalidateQueries({ queryKey: ['dashboard'] }),
    ]);
  };

  const upsertBudgetMutation = useMutation({
    mutationFn: () =>
      financeService.upsertBudget({
        category: budgetCategory,
        monthlyLimit: Number(budgetLimit),
        alertThresholdPct: Number(budgetThreshold) || 80,
      }),
    onSuccess: async () => {
      await refreshPlan();
      setBudgetModal(false);
    },
  });

  const deleteBudgetMutation = useMutation({
    mutationFn: (id: string) => financeService.deleteBudget(id),
    onSuccess: refreshPlan,
  });

  const saveGoalMutation = useMutation({
    mutationFn: () => {
      const targetAmount = Number(goalTarget);
      const currentAmount = Number(goalCurrent) || 0;
      if (editingGoalId) {
        return financeService.updateSavings(editingGoalId, {
          name: goalName.trim(),
          targetAmount,
          currentAmount,
          ...(goalDate.trim() ? { targetDate: goalDate.trim() } : {}),
        });
      }
      return financeService.createSavings({
        name: goalName.trim(),
        targetAmount,
        currentAmount,
        ...(goalDate.trim() ? { targetDate: goalDate.trim() } : {}),
      });
    },
    onSuccess: async () => {
      await refreshPlan();
      setGoalModal(false);
    },
  });

  const contributeMutation = useMutation({
    mutationFn: () =>
      financeService.contributeSavings(contribGoal!.id, Number(contribAmount)),
    onSuccess: async (res) => {
      await refreshPlan();
      setContribGoal(null);
      setContribAmount('');
      if (res.milestoneReached) {
        const msg =
          res.milestoneReached === 100
            ? `Goal reached! You completed "${res.goal.name}"!`
            : `Milestone unlocked! "${res.goal.name}" reached ${res.milestoneReached}%!`;
        setCelebrationBanner(msg);
        await scheduleLocalReminderNotification('Nemo Savings Milestone', msg);
      }
    },
  });

  const deleteGoalMutation = useMutation({
    mutationFn: (id: string) => financeService.deleteSavings(id),
    onSuccess: refreshPlan,
  });

  const openEditBudget = (b: BudgetSummaryDto) => {
    setBudgetCategory(b.category);
    setBudgetLimit(String(b.monthlyLimit));
    setBudgetThreshold(String(b.alertThresholdPct));
    setBudgetModal(true);
  };

  const openCreateGoal = () => {
    setEditingGoalId(null);
    setGoalName('');
    setGoalTarget('');
    setGoalCurrent('0');
    setGoalDate('');
    setGoalModal(true);
  };

  const openEditGoal = (g: SavingsGoalDto) => {
    setEditingGoalId(g.id);
    setGoalName(g.name);
    setGoalTarget(String(g.targetAmount));
    setGoalCurrent(String(g.currentAmount));
    setGoalDate(g.targetDate ? g.targetDate.slice(0, 10) : '');
    setGoalModal(true);
  };

  const budgets = budgetsQuery.data ?? [];
  const goals = goalsQuery.data ?? [];
  const hasExceeded = budgets.some((b) => b.status === 'EXCEEDED');

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <Text style={styles.title}>Budgets & Savings Goals</Text>

        {celebrationBanner ? (
          <NemoCard style={styles.celebrationCard}>
            <NemoMascot state="celebration" size={82} />
            <Text style={styles.celebrationText}>{celebrationBanner}</Text>
            <NemoButton
              title="Awesome!"
              variant="secondary"
              onPress={() => setCelebrationBanner(null)}
            />
          </NemoCard>
        ) : null}

        {/* Sub-Tabs */}
        <View style={styles.segment}>
          <Pressable
            onPress={() => setTab('BUDGETS')}
            style={[styles.segBtn, tab === 'BUDGETS' && styles.segBtnActive]}
          >
            <Text style={[styles.segText, tab === 'BUDGETS' && styles.segTextActive]}>
              Monthly Budgets ({budgets.length})
            </Text>
          </Pressable>
          <Pressable
            onPress={() => setTab('GOALS')}
            style={[styles.segBtn, tab === 'GOALS' && styles.segBtnActive]}
          >
            <Text style={[styles.segText, tab === 'GOALS' && styles.segTextActive]}>
              Savings Goals ({goals.length})
            </Text>
          </Pressable>
        </View>

        {tab === 'BUDGETS' ? (
          <>
            {hasExceeded ? (
              <NemoCard style={styles.alertBanner}>
                <NemoMascot state="warning" size={56} showAura={false} />
                <Text style={styles.alertText}>
                  One or more category budgets have exceeded their monthly limit based on your recorded expenses.
                </Text>
              </NemoCard>
            ) : null}

            <NemoButton
              title="+ Set Category Budget"
              variant="primary"
              onPress={() => {
                setBudgetCategory('GROCERIES');
                setBudgetLimit('');
                setBudgetThreshold('80');
                setBudgetModal(true);
              }}
            />

            {budgetsQuery.isLoading ? (
              <StateView mode="loading" title="Calculating budget utilization..." />
            ) : budgets.length === 0 ? (
              <StateView
                mode="empty"
                title="No budgets yet"
                message="Create monthly category limits to track real-time spending and alerts."
              />
            ) : (
              budgets.map((b) => (
                <NemoCard key={b.id} style={styles.itemCard}>
                  <View style={styles.cardTop}>
                    <View>
                      <Text style={styles.cardTitle}>
                        {CATEGORY_LABELS[b.category] ?? b.category}
                      </Text>
                      <Text style={styles.cardSub}>
                        {formatCurrency(b.spent)} spent of {formatCurrency(b.monthlyLimit)}
                      </Text>
                    </View>
                    <DataBadge
                      label={
                        b.status === 'EXCEEDED'
                          ? `Exceeded (${b.utilizationPct}%)`
                          : b.status === 'NEAR_LIMIT'
                            ? `Near Limit (${b.utilizationPct}%)`
                            : `On Track (${b.utilizationPct}%)`
                      }
                      tone={
                        b.status === 'EXCEEDED'
                          ? 'warning'
                          : b.status === 'NEAR_LIMIT'
                            ? 'demo'
                            : 'verified'
                      }
                    />
                  </View>

                  <ProgressBar pct={b.utilizationPct} tone={b.status} />

                  <View style={styles.cardFooter}>
                    <Text style={styles.remainingText}>
                      {b.remaining >= 0
                        ? `${formatCurrency(b.remaining)} remaining`
                        : `${formatCurrency(Math.abs(b.remaining))} over budget`}
                    </Text>
                    <View style={styles.actionIcons}>
                      <Pressable onPress={() => openEditBudget(b)}>
                        <Ionicons name="create-outline" size={20} color={colors.navy} />
                      </Pressable>
                      <Pressable onPress={() => deleteBudgetMutation.mutate(b.id)}>
                        <Ionicons name="trash-outline" size={20} color={colors.coralDark} />
                      </Pressable>
                    </View>
                  </View>
                </NemoCard>
              ))
            )}
          </>
        ) : (
          <>
            <NemoButton
              title="+ Create Savings Goal"
              variant="secondary"
              onPress={openCreateGoal}
            />

            {goalsQuery.isLoading ? (
              <StateView mode="loading" title="Loading savings goals..." />
            ) : goals.length === 0 ? (
              <StateView
                mode="empty"
                title="No savings goals yet"
                message="Set a target amount and track every step toward your milestone."
              />
            ) : (
              goals.map((g) => (
                <NemoCard key={g.id} style={styles.itemCard}>
                  <View style={styles.cardTop}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.cardTitle}>{g.name}</Text>
                      <Text style={styles.cardSub}>
                        {formatCurrency(g.currentAmount)} of {formatCurrency(g.targetAmount)}
                        {g.targetDate ? ` · Target ${formatShortDate(g.targetDate)}` : ''}
                      </Text>
                    </View>
                    <DataBadge
                      label={g.isCompleted ? 'Completed!' : `${g.completionPct.toFixed(0)}%`}
                      tone={g.isCompleted ? 'verified' : 'estimate'}
                    />
                  </View>

                  <ProgressBar pct={g.completionPct} tone="GOAL" />

                  <View style={styles.cardFooter}>
                    <Pressable
                      onPress={() => {
                        setContribGoal(g);
                        setContribAmount('100');
                      }}
                      style={styles.contribBtn}
                    >
                      <Text style={styles.contribBtnText}>+ Add Progress</Text>
                    </Pressable>

                    <View style={styles.actionIcons}>
                      <Pressable onPress={() => openEditGoal(g)}>
                        <Ionicons name="create-outline" size={20} color={colors.navy} />
                      </Pressable>
                      <Pressable onPress={() => deleteGoalMutation.mutate(g.id)}>
                        <Ionicons name="trash-outline" size={20} color={colors.coralDark} />
                      </Pressable>
                    </View>
                  </View>
                </NemoCard>
              ))
            )}
          </>
        )}
      </ScrollView>

      {/* Budget Modal */}
      <Modal visible={budgetModal} animationType="slide" transparent>
        <View style={[styles.modalBackdrop, { paddingBottom: keyboardInset }]}>
          <View style={styles.modalSheet}>
            <ScrollView keyboardShouldPersistTaps="handled">
            <Text style={styles.modalTitle}>Set Category Budget</Text>
            <View style={styles.chipWrap}>
              {EXPENSE_CATEGORIES.map((c) => (
                <Pressable
                  key={c}
                  onPress={() => setBudgetCategory(c)}
                  style={[styles.chip, budgetCategory === c && styles.chipActive]}
                >
                  <Text style={[styles.chipText, budgetCategory === c && { color: colors.textInverse }]}>
                    {CATEGORY_LABELS[c] ?? c}
                  </Text>
                </Pressable>
              ))}
            </View>
            <NemoInput
              label="Monthly Limit"
              keyboardType="numeric"
              placeholder="500"
              value={budgetLimit}
              onChangeText={setBudgetLimit}
            />
            <NemoInput
              label="Alert Threshold (%)"
              keyboardType="numeric"
              placeholder="80"
              value={budgetThreshold}
              onChangeText={setBudgetThreshold}
            />
            <View style={styles.modalBtns}>
              <NemoButton
                title="Cancel"
                variant="outline"
                style={{ flex: 1 }}
                onPress={() => setBudgetModal(false)}
              />
              <NemoButton
                title="Save Budget"
                variant="primary"
                style={{ flex: 1 }}
                loading={upsertBudgetMutation.isPending}
                onPress={() => upsertBudgetMutation.mutate()}
              />
            </View>
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Goal Modal */}
      <Modal visible={goalModal} animationType="slide" transparent>
        <View style={[styles.modalBackdrop, { paddingBottom: keyboardInset }]}>
          <View style={styles.modalSheet}>
            <ScrollView keyboardShouldPersistTaps="handled">
            <Text style={styles.modalTitle}>
              {editingGoalId ? 'Edit Savings Goal' : 'Create Savings Goal'}
            </Text>
            <NemoInput
              label="Goal Name"
              placeholder="Emergency Fund"
              value={goalName}
              onChangeText={setGoalName}
            />
            <NemoInput
              label="Target Amount"
              keyboardType="numeric"
              placeholder="10000"
              value={goalTarget}
              onChangeText={setGoalTarget}
            />
            <NemoInput
              label="Currently Saved"
              keyboardType="numeric"
              placeholder="0"
              value={goalCurrent}
              onChangeText={setGoalCurrent}
            />
            <NemoInput
              label="Target Date (YYYY-MM-DD, optional)"
              placeholder="2027-06-01"
              value={goalDate}
              onChangeText={setGoalDate}
            />
            <View style={styles.modalBtns}>
              <NemoButton
                title="Cancel"
                variant="outline"
                style={{ flex: 1 }}
                onPress={() => setGoalModal(false)}
              />
              <NemoButton
                title="Save Goal"
                variant="secondary"
                style={{ flex: 1 }}
                loading={saveGoalMutation.isPending}
                onPress={() => saveGoalMutation.mutate()}
              />
            </View>
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Contribute Modal */}
      <Modal visible={Boolean(contribGoal)} animationType="fade" transparent>
        <View style={[styles.modalBackdrop, { paddingBottom: keyboardInset }]}>
          <View style={styles.modalSheet}>
            <Text style={styles.modalTitle}>Add to {contribGoal?.name}</Text>
            <NemoInput
              label="Contribution Amount"
              keyboardType="numeric"
              placeholder="100"
              value={contribAmount}
              onChangeText={setContribAmount}
            />
            <View style={styles.modalBtns}>
              <NemoButton
                title="Cancel"
                variant="outline"
                style={{ flex: 1 }}
                onPress={() => setContribGoal(null)}
              />
              <NemoButton
                title="Add Savings"
                variant="secondary"
                style={{ flex: 1 }}
                loading={contributeMutation.isPending}
                onPress={() => contributeMutation.mutate()}
              />
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  scroll: { padding: spacing.lg, maxWidth: 640, width: '100%', alignSelf: 'center', gap: spacing.md },
  title: { ...typography.h1, color: colors.navy },
  celebrationCard: {
    backgroundColor: colors.amberSoft,
    borderColor: colors.amber,
    alignItems: 'center',
    gap: spacing.sm,
  },
  celebrationText: { ...typography.h3, color: colors.navy, textAlign: 'center' },
  segment: {
    flexDirection: 'row',
    backgroundColor: colors.surfaceSubtle,
    borderRadius: radii.md,
    padding: 4,
  },
  segBtn: { flex: 1, paddingVertical: 10, borderRadius: radii.sm, alignItems: 'center' },
  segBtnActive: { backgroundColor: colors.surface },
  segText: { ...typography.caption, color: colors.textSecondary, fontWeight: '600' },
  segTextActive: { color: colors.navy, fontWeight: '700' },
  alertBanner: {
    backgroundColor: colors.coralSoft,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  alertText: { ...typography.caption, color: colors.coralDark, flex: 1 },
  itemCard: { gap: spacing.sm },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 },
  cardTitle: { ...typography.h3, color: colors.navy },
  cardSub: { ...typography.caption, color: colors.textSecondary, marginTop: 2 },
  cardFooter: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 2 },
  remainingText: { ...typography.caption, color: colors.textSecondary },
  actionIcons: { flexDirection: 'row', gap: spacing.md },
  contribBtn: {
    backgroundColor: colors.tealSoft,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: radii.pill,
  },
  contribBtnText: { ...typography.caption, color: colors.teal, fontWeight: '700' },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(15, 29, 58, 0.45)', justifyContent: 'flex-end' },
  modalSheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: radii.xl,
    borderTopRightRadius: radii.xl,
    padding: spacing.xl,
  },
  modalTitle: { ...typography.h2, color: colors.navy, marginBottom: spacing.md },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: spacing.md },
  chip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceSubtle,
  },
  chipActive: { backgroundColor: colors.navy },
  chipText: { ...typography.caption, color: colors.navy },
  modalBtns: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.md },
});
