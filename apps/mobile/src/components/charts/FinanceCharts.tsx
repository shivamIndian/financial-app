import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, G, Rect } from 'react-native-svg';
import { CATEGORY_LABELS } from '@nemo/shared';
import { colors, radii, spacing, typography } from '../../theme/tokens';
import { formatCurrency } from '../../utils/format';

interface MonthlyBarChartProps {
  series: Array<{ label: string; income: number; expenses: number }>;
  currency?: string;
}

export function MonthlyBarChart({ series, currency = 'USD' }: MonthlyBarChartProps) {
  const maxVal = Math.max(
    100,
    ...series.flatMap((s) => [s.income, s.expenses]),
  );
  const chartHeight = 136;
  const chartWidth = 300;
  const groupWidth = chartWidth / Math.max(series.length, 1);

  return (
    <View>
      <View style={styles.legendRow}>
        <View style={styles.legendItem}>
          <View style={[styles.dot, { backgroundColor: colors.teal }]} />
          <Text style={styles.legendText}>Income</Text>
        </View>
        <View style={styles.legendItem}>
          <View style={[styles.dot, { backgroundColor: colors.navy }]} />
          <Text style={styles.legendText}>Expenses</Text>
        </View>
      </View>

      <Svg width="100%" height={chartHeight + 28} viewBox={`0 0 ${chartWidth} ${chartHeight + 28}`}>
        {series.map((item, index) => {
          const xBase = index * groupWidth + groupWidth * 0.18;
          const barW = Math.max(8, groupWidth * 0.26);
          const incH = (item.income / maxVal) * (chartHeight - 16);
          const expH = (item.expenses / maxVal) * (chartHeight - 16);

          return (
            <G key={`${item.label}-${index}`}>
              <Rect
                x={xBase}
                y={chartHeight - incH}
                width={barW}
                height={Math.max(incH, 3)}
                rx={4}
                fill={colors.teal}
              />
              <Rect
                x={xBase + barW + 4}
                y={chartHeight - expH}
                width={barW}
                height={Math.max(expH, 3)}
                rx={4}
                fill={colors.navy}
              />
            </G>
          );
        })}
      </Svg>

      <View style={styles.xLabelsRow}>
        {series.map((item, idx) => (
          <Text key={`${item.label}-${idx}`} style={styles.xLabel}>
            {item.label}
          </Text>
        ))}
      </View>
      <Text style={styles.peakCaption}>
        Peak monthly scale: {formatCurrency(maxVal, currency)}
      </Text>
    </View>
  );
}

interface ExpenseDonutProps {
  breakdown: Array<{ category: string; amount: number; percentage: number; color: string }>;
  totalExpenses: number;
  currency?: string;
}

export function ExpenseDonutChart({
  breakdown,
  totalExpenses,
  currency = 'USD',
}: ExpenseDonutProps) {
  const size = 148;
  const strokeWidth = 22;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;

  let cumulativeOffset = 0;

  return (
    <View style={styles.donutWrap}>
      <View style={styles.donutSvgBox}>
        <Svg width={size} height={size}>
          <G transform={`rotate(-90 ${size / 2} ${size / 2})`}>
            <Circle
              cx={size / 2}
              cy={size / 2}
              r={radius}
              stroke={colors.surfaceSubtle}
              strokeWidth={strokeWidth}
              fill="none"
            />
            {breakdown.map((slice) => {
              const dashLength = (slice.percentage / 100) * circumference;
              const dashOffset = -cumulativeOffset;
              cumulativeOffset += dashLength;
              return (
                <Circle
                  key={slice.category}
                  cx={size / 2}
                  cy={size / 2}
                  r={radius}
                  stroke={slice.color}
                  strokeWidth={strokeWidth}
                  strokeDasharray={`${dashLength} ${circumference}`}
                  strokeDashoffset={dashOffset}
                  strokeLinecap="butt"
                  fill="none"
                />
              );
            })}
          </G>
        </Svg>
        <View style={styles.donutCenter}>
          <Text style={styles.donutTotalLabel}>Spent</Text>
          <Text style={styles.donutTotalVal}>{formatCurrency(totalExpenses, currency)}</Text>
        </View>
      </View>

      <View style={styles.sliceList}>
        {breakdown.slice(0, 5).map((item) => (
          <View key={item.category} style={styles.sliceRow}>
            <View style={styles.sliceLeft}>
              <View style={[styles.dot, { backgroundColor: item.color }]} />
              <Text style={styles.sliceName} numberOfLines={1}>
                {CATEGORY_LABELS[item.category] ?? item.category}
              </Text>
            </View>
            <Text style={styles.sliceVal}>
              {item.percentage.toFixed(0)}% · {formatCurrency(item.amount, currency)}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}

interface ProgressBarProps {
  pct: number;
  tone?: 'ON_TRACK' | 'NEAR_LIMIT' | 'EXCEEDED' | 'GOAL';
}

export function ProgressBar({ pct, tone = 'ON_TRACK' }: ProgressBarProps) {
  const clamped = Math.max(0, Math.min(100, pct));
  const fillColor =
    tone === 'EXCEEDED'
      ? colors.coralDark
      : tone === 'NEAR_LIMIT'
        ? colors.amber
        : tone === 'GOAL'
          ? colors.mint
          : colors.teal;

  return (
    <View style={styles.track}>
      <View style={[styles.fill, { width: `${clamped}%`, backgroundColor: fillColor }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  legendRow: { flexDirection: 'row', gap: spacing.lg, marginBottom: spacing.sm },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  legendText: { ...typography.caption, color: colors.textSecondary },
  xLabelsRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginTop: -20,
  },
  xLabel: { ...typography.micro, color: colors.textMuted },
  peakCaption: {
    ...typography.micro,
    color: colors.textMuted,
    marginTop: spacing.sm,
    textAlign: 'right',
  },
  donutWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg,
    flexWrap: 'wrap',
  },
  donutSvgBox: {
    width: 148,
    height: 148,
    alignItems: 'center',
    justifyContent: 'center',
  },
  donutCenter: {
    position: 'absolute',
    alignItems: 'center',
  },
  donutTotalLabel: { ...typography.micro, color: colors.textMuted },
  donutTotalVal: { ...typography.caption, color: colors.navy, fontWeight: '700' },
  sliceList: { flex: 1, minWidth: 160, gap: spacing.sm },
  sliceRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  sliceLeft: { flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 },
  sliceName: { ...typography.caption, color: colors.textPrimary, flex: 1 },
  sliceVal: { ...typography.caption, color: colors.textSecondary, fontWeight: '600' },
  track: {
    height: 9,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceSubtle,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: radii.pill,
  },
});
