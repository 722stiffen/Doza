import { StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Card from './Card';
import Text from './Text';
import { colors, radius, spacing } from '../../constants/theme';

function weekdayInitial(date) {
  return new Date(date).toLocaleDateString(undefined, { weekday: 'narrow' });
}

/**
 * Momentum card: current streak plus the last N days as dots.
 *
 * @param streak         consecutive active days (today may still be empty)
 * @param days           window from `buildStreak` — oldest first, today last
 * @param totalThisWeek  activity count across the window
 * @param loading        first fetch still in flight
 */
export default function StreakCard({
  streak = 0,
  days = [],
  totalThisWeek = 0,
  loading = false,
}: {
  streak?: number;
  days?: any[];
  totalThisWeek?: number;
  loading?: boolean;
}) {
  const alive = streak > 0;

  const subtitle = loading
    ? 'Checking your momentum…'
    : alive
      ? days[days.length - 1]?.done
        ? 'Today counts. Keep it going.'
        : 'Do one thing today to keep it alive.'
      : 'Do one thing today to start it.';

  return (
    <Card style={styles.card} accent={alive ? colors.warning : undefined}>
      <View style={styles.head}>
        <View style={[styles.badge, alive && styles.badgeOn]}>
          <Ionicons
            name={alive ? 'flame' : 'flame-outline'}
            size={22}
            color={alive ? colors.warning : colors.textMuted}
          />
        </View>

        <View style={styles.headText}>
          <Text variant="heading">{loading ? '—' : streak === 1 ? '1 day' : `${streak} days`}</Text>
          <Text variant="caption" color={colors.textMuted} style={styles.subtitle}>
            {subtitle}
          </Text>
        </View>

        <Text variant="caption" color={colors.textMuted}>
          {totalThisWeek} this week
        </Text>
      </View>

      <View style={styles.dots}>
        {days.map((day) => (
          <View key={day.key} style={styles.dotCol}>
            <View
              style={[
                styles.dot,
                day.done && styles.dotOn,
                day.isToday && !day.done && styles.dotToday,
                day.isToday && day.done && styles.dotOnToday,
              ]}
            />
            <Text
              variant="caption"
              color={day.isToday ? colors.text : colors.textMuted}
              style={styles.dotLabel}
            >
              {weekdayInitial(day.date)}
            </Text>
          </View>
        ))}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    marginTop: spacing.md,
    borderRadius: radius.md,
  },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  badge: {
    width: 40,
    height: 40,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.neutralSoft,
    borderWidth: 1,
    borderColor: colors.neutralBorder,
  },
  badgeOn: {
    borderColor: colors.warning,
  },
  headText: {
    flex: 1,
    marginLeft: spacing.sm,
  },
  subtitle: {
    marginTop: spacing.xs,
  },
  dots: {
    flexDirection: 'row',
    marginTop: spacing.md,
  },
  dotCol: {
    flex: 1,
    alignItems: 'center',
  },
  dot: {
    width: 12,
    height: 12,
    borderRadius: radius.pill,
    backgroundColor: colors.neutralSoft,
    borderWidth: 1,
    borderColor: colors.neutralBorder,
  },
  dotOn: {
    backgroundColor: colors.warning,
    borderColor: colors.warning,
  },
  dotToday: {
    borderColor: colors.accent,
    borderWidth: 2,
  },
  dotOnToday: {
    borderColor: colors.accent,
    borderWidth: 2,
  },
  dotLabel: {
    marginTop: spacing.xs,
  },
});