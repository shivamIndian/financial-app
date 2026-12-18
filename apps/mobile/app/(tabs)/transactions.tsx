import React, { useMemo, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import {
  CATEGORY_LABELS,
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  PAYMENT_FREQUENCIES,
  type TransactionItemDto,
} from '@nemo/shared';
import { NemoButton } from '../../src/components/ui/NemoButton';
import { NemoCard } from '../../src/components/ui/NemoCard';
import { NemoInput } from '../../src/components/ui/NemoInput';
import { DataBadge, StateView } from '../../src/components/ui/StateView';
import { financeService } from '../../src/services/financeService';
import { useKeyboardInset } from '../../src/hooks/useKeyboardInset';
import { colors, radii, spacing, typography } from '../../src/theme/tokens';
import { formatCurrency, formatShortDate, toIsoDateInput } from '../../src/utils/format';

export default function TransactionsScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const keyboardInset = useKeyboardInset();

  const [typeFilter, setTypeFilter] = useState<'ALL' | 'INCOME' | 'EXPENSE'>('ALL');
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');
  const [dateWindow, setDateWindow] = useState<'ALL' | 'MONTH' | '30D'>('ALL');
  const [search, setSearch] = useState('');

  // Modal state for Add/Edit Income or Expense
  const [modalVisible, setModalVisible] = useState(false);
  const [formMode, setFormMode] = useState<'INCOME' | 'EXPENSE'>('EXPENSE');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [category, setCategory] = useState<string>('GROCERIES');
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(toIsoDateInput());
  const [frequency, setFrequency] = useState<string>('MONTHLY');
  const [isRecurring, setIsRecurring] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const dateBounds = useMemo(() => {
    const now = new Date();
    if (dateWindow === 'MONTH') {
      const start = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().slice(0, 10);
      return { startDate: start };
    }
    if (dateWindow === '30D') {
      const start = new Date(Date.now() - 30 * 86400_000).toISOString().slice(0, 10);
      return { startDate: start };
    }
    return {};
  }, [dateWindow]);

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['transactions', typeFilter, categoryFilter, dateWindow, search],
    queryFn: () =>
      financeService.listTransactions({
        type: typeFilter === 'ALL' ? undefined : typeFilter,
        category: categoryFilter === 'ALL' ? undefined : categoryFilter,
        search: search.trim() || undefined,
        ...dateBounds,
      }),
  });

  const invalidateAll = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['transactions'] }),
      queryClient.invalidateQueries({ queryKey: ['dashboard'] }),
      queryClient.invalidateQueries({ queryKey: ['budgets'] }),
    ]);
  };

  const saveMutation = useMutation({
    mutationFn: async () => {
      const numAmount = Number(amount);
      if (!description.trim() || !Number.isFinite(numAmount) || numAmount <= 0) {
        throw new Error('Please enter a description and an amount greater than 0.');
      }

      if (formMode === 'INCOME') {
        if (editingId) {
          return financeService.updateIncome(editingId, {
            category,
            source: description.trim(),
            amount: numAmount,
            frequency,
            date,
          });
        }
        return financeService.createIncome({
          category,
          source: description.trim(),
          amount: numAmount,
          frequency,
          date,
        });
      } else {
        if (editingId) {
          return financeService.updateExpense(editingId, {
            category,
            description: description.trim(),
            amount: numAmount,
            date,
            isRecurring,
          });
        }
        return financeService.createExpense({
          category,
          description: description.trim(),
          amount: numAmount,
          date,
          isRecurring,
        });
      }
    },
    onSuccess: async () => {
      await invalidateAll();
      setModalVisible(false);
    },
    onError: (err) => {
      setFormError((err as Error).message);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (item: TransactionItemDto) => {
      if (item.type === 'INCOME') return financeService.deleteIncome(item.id);
      return financeService.deleteExpense(item.id);
    },
    onSuccess: invalidateAll,
  });

  const openCreateModal = (mode: 'INCOME' | 'EXPENSE') => {
    setFormMode(mode);
    setEditingId(null);
    setCategory(mode === 'INCOME' ? 'SALARY' : 'GROCERIES');
    setDescription('');
    setAmount('');
    setDate(toIsoDateInput());
    setFrequency('MONTHLY');
    setIsRecurring(false);
    setFormError(null);
    setModalVisible(true);
  };

  const openEditModal = (item: TransactionItemDto) => {
    setFormMode(item.type);
    setEditingId(item.id);
    setCategory(item.category);
    setDescription(item.description);
    setAmount(String(item.amount));
    setDate(item.date.slice(0, 10));
    setFrequency(item.frequency ?? 'MONTHLY');
    setIsRecurring(item.isRecurring);
    setFormError(null);
    setModalVisible(true);
  };

  const categoriesPool = formMode === 'INCOME' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.headerRow}>
          <Text style={styles.title}>Income & Expenses</Text>
          <Pressable
            onPress={() => router.push('/statements/upload')}
            style={styles.pdfBtn}
          >
            <Ionicons name="document-attach-outline" size={16} color={colors.teal} />
            <Text style={styles.pdfBtnText}>PDF Upload</Text>
          </Pressable>
        </View>

        <View style={styles.addRow}>
          <NemoButton
            title="+ Add Income"
            variant="secondary"
            style={{ flex: 1 }}
            onPress={() => openCreateModal('INCOME')}
          />
          <NemoButton
            title="+ Add Expense"
            variant="primary"
            style={{ flex: 1 }}
            onPress={() => openCreateModal('EXPENSE')}
          />
        </View>

        {/* Search & Filters */}
        <TextInput
          value={search}
          onChangeText={setSearch}
          placeholder="Search description..."
          placeholderTextColor={colors.textMuted}
          style={styles.searchInput}
        />

        <View style={styles.filterRow}>
          {(['ALL', 'INCOME', 'EXPENSE'] as const).map((t) => (
            <Pressable
              key={t}
              onPress={() => {
                setTypeFilter(t);
                setCategoryFilter('ALL');
              }}
              style={[styles.filterPill, typeFilter === t && styles.filterPillActive]}
            >
              <Text style={[styles.filterText, typeFilter === t && styles.filterTextActive]}>
                {t === 'ALL' ? 'All' : t === 'INCOME' ? 'Income' : 'Expenses'}
              </Text>
            </Pressable>
          ))}

          {(['ALL', 'MONTH', '30D'] as const).map((win) => (
            <Pressable
              key={win}
              onPress={() => setDateWindow(win)}
              style={[styles.filterPill, dateWindow === win && styles.filterPillAlt]}
            >
              <Text style={[styles.filterText, dateWindow === win && styles.filterTextActive]}>
                {win === 'ALL' ? 'All Dates' : win === 'MONTH' ? 'This Month' : '30 Days'}
              </Text>
            </Pressable>
          ))}
        </View>

        {typeFilter === 'EXPENSE' && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.catScroll}>
            {['ALL', ...EXPENSE_CATEGORIES].map((cat) => (
              <Pressable
                key={cat}
                onPress={() => setCategoryFilter(cat)}
                style={[styles.catPill, categoryFilter === cat && styles.catPillActive]}
              >
                <Text
                  style={[styles.catText, categoryFilter === cat && styles.filterTextActive]}
                >
                  {cat === 'ALL' ? 'All Categories' : CATEGORY_LABELS[cat] ?? cat}
                </Text>
              </Pressable>
            ))}
          </ScrollView>
        )}

        {isLoading ? (
          <StateView mode="loading" title="Loading transactions..." />
        ) : isError ? (
          <StateView
            mode="error"
            title="Failed to load transactions"
            message={(error as Error)?.message}
            actionLabel="Retry"
            onAction={() => void refetch()}
          />
        ) : !data || data.length === 0 ? (
          <StateView
            mode="empty"
            title="No matching transactions"
            message="Add an income or expense entry above, or upload a bank statement PDF."
          />
        ) : (
          <View style={{ gap: spacing.sm }}>
            {data.map((item) => (
              <NemoCard key={item.id} style={styles.txCard}>
                <View style={styles.txRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.txDesc}>{item.description}</Text>
                    <Text style={styles.txMeta}>
                      {CATEGORY_LABELS[item.category] ?? item.category} ·{' '}
                      {formatShortDate(item.date)}
                    </Text>
                    <View style={styles.badgesRow}>
                      <DataBadge
                        label={item.source === 'STATEMENT_PDF' ? 'Statement PDF' : 'Manual'}
                        tone={item.source === 'STATEMENT_PDF' ? 'verified' : 'estimate'}
                      />
                      {item.isRecurring ? <DataBadge label="Recurring" tone="demo" /> : null}
                    </View>
                  </View>

                  <View style={styles.txRight}>
                    <Text
                      style={[
                        styles.txAmt,
                        { color: item.type === 'INCOME' ? colors.teal : colors.navy },
                      ]}
                    >
                      {item.type === 'INCOME' ? '+' : '-'}
                      {formatCurrency(item.amount)}
                    </Text>
                    <View style={styles.rowActions}>
                      <Pressable onPress={() => openEditModal(item)} style={styles.iconAction}>
                        <Ionicons name="create-outline" size={18} color={colors.navy} />
                      </Pressable>
                      <Pressable
                        onPress={() => deleteMutation.mutate(item)}
                        style={styles.iconAction}
                      >
                        <Ionicons name="trash-outline" size={18} color={colors.coralDark} />
                      </Pressable>
                    </View>
                  </View>
                </View>
              </NemoCard>
            ))}
          </View>
        )}
      </ScrollView>

      {/* Add / Edit Transaction Modal */}
      <Modal visible={modalVisible} animationType="slide" transparent>
        <View style={[styles.modalBackdrop, { paddingBottom: keyboardInset }]}>
          <View style={styles.modalSheet}>
            <ScrollView
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={{ paddingBottom: spacing.xl }}
            >
              <Text style={styles.modalTitle}>
                {editingId ? 'Edit' : 'Add'} {formMode === 'INCOME' ? 'Income' : 'Expense'}
              </Text>

              {formError ? (
                <Text style={styles.formError}>{formError}</Text>
              ) : null}

              <NemoInput
                label={formMode === 'INCOME' ? 'Income Source' : 'Description'}
                placeholder={formMode === 'INCOME' ? 'e.g. Acme Payroll' : 'e.g. Trader Joe’s'}
                value={description}
                onChangeText={setDescription}
              />

              <NemoInput
                label="Amount"
                placeholder="0.00"
                keyboardType="numeric"
                value={amount}
                onChangeText={setAmount}
              />

              <NemoInput
                label="Date (YYYY-MM-DD)"
                placeholder="2026-12-18"
                value={date}
                onChangeText={setDate}
              />

              <Text style={styles.fieldLabel}>Category</Text>
              <View style={styles.chipWrap}>
                {categoriesPool.map((cat) => (
                  <Pressable
                    key={cat}
                    onPress={() => setCategory(cat)}
                    style={[styles.catPill, category === cat && styles.catPillActive]}
                  >
                    <Text style={[styles.catText, category === cat && styles.filterTextActive]}>
                      {CATEGORY_LABELS[cat] ?? cat}
                    </Text>
                  </Pressable>
                ))}
              </View>

              {formMode === 'INCOME' ? (
                <>
                  <Text style={styles.fieldLabel}>Payment Frequency</Text>
                  <View style={styles.chipWrap}>
                    {PAYMENT_FREQUENCIES.map((freq) => (
                      <Pressable
                        key={freq}
                        onPress={() => setFrequency(freq)}
                        style={[styles.catPill, frequency === freq && styles.catPillActive]}
                      >
                        <Text
                          style={[styles.catText, frequency === freq && styles.filterTextActive]}
                        >
                          {freq}
                        </Text>
                      </Pressable>
                    ))}
                  </View>
                </>
              ) : (
                <View style={styles.switchRow}>
                  <Text style={styles.fieldLabel}>Recurring Expense</Text>
                  <Switch value={isRecurring} onValueChange={setIsRecurring} />
                </View>
              )}

              <View style={styles.modalActions}>
                <NemoButton
                  title="Cancel"
                  variant="outline"
                  style={{ flex: 1 }}
                  onPress={() => setModalVisible(false)}
                />
                <NemoButton
                  title="Save"
                  variant="primary"
                  style={{ flex: 1 }}
                  loading={saveMutation.isPending}
                  onPress={() => saveMutation.mutate()}
                />
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  scroll: { padding: spacing.lg, maxWidth: 640, width: '100%', alignSelf: 'center', gap: spacing.md },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { ...typography.h1, color: colors.navy },
  pdfBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.tealSoft,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: radii.pill,
  },
  pdfBtnText: { ...typography.caption, color: colors.teal, fontWeight: '700' },
  addRow: { flexDirection: 'row', gap: spacing.sm },
  searchInput: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.md,
    paddingHorizontal: spacing.md,
    paddingVertical: 11,
    fontSize: 15,
    color: colors.navy,
  },
  filterRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  filterPill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: radii.pill,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  filterPillActive: { backgroundColor: colors.navy, borderColor: colors.navy },
  filterPillAlt: { backgroundColor: colors.teal, borderColor: colors.teal },
  filterText: { ...typography.caption, color: colors.textPrimary },
  filterTextActive: { color: colors.textInverse, fontWeight: '700' },
  catScroll: { flexGrow: 0 },
  catPill: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceSubtle,
    marginRight: 6,
  },
  catPillActive: { backgroundColor: colors.navy },
  catText: { ...typography.caption, color: colors.textPrimary },
  txCard: { padding: spacing.md },
  txRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 },
  txDesc: { ...typography.bodyMedium, color: colors.navy, fontWeight: '700' },
  txMeta: { ...typography.caption, color: colors.textSecondary, marginTop: 2 },
  badgesRow: { flexDirection: 'row', gap: 6, marginTop: 6 },
  txRight: { alignItems: 'flex-end', gap: 8 },
  txAmt: { ...typography.h3 },
  rowActions: { flexDirection: 'row', gap: spacing.sm },
  iconAction: { padding: 4 },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 29, 58, 0.45)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: radii.xl,
    borderTopRightRadius: radii.xl,
    padding: spacing.xl,
    maxHeight: '88%',
  },
  modalTitle: { ...typography.h2, color: colors.navy, marginBottom: spacing.md },
  formError: { ...typography.caption, color: colors.coralDark, marginBottom: spacing.sm },
  fieldLabel: { ...typography.caption, color: colors.navy, fontWeight: '700', marginBottom: 6 },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: spacing.md },
  switchRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  modalActions: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.md },
});
