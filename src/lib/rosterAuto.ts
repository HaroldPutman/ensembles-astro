import { Temporal } from '@js-temporal/polyfill';

/**
 * Eastern Standard Time as a fixed offset from UTC.
 * Daylight saving time is not applied.
 */
export const EASTERN_STANDARD_OFFSET_HOURS = 5;

export interface AutoRosterActivity {
  id: string;
  firstDate: Temporal.ZonedDateTime;
}

export interface AutoRosterSelection<T extends AutoRosterActivity> {
  friday: boolean;
  /** Eastern Standard wall time, with a fixed -05:00 suffix. */
  eastern: string;
  activities: T[];
  recentChanges: number;
  startsTomorrow: number;
}

/**
 * Wall-clock date and time in Eastern Standard Time (UTC−5) for a UTC instant.
 * The result is a plain date-time: subtracting five hours from UTC, with no
 * daylight-saving adjustment.
 */
export function easternStandardDateTime(
  instant: Temporal.Instant
): Temporal.PlainDateTime {
  return instant
    .toZonedDateTimeISO('UTC')
    .subtract({ hours: EASTERN_STANDARD_OFFSET_HOURS })
    .toPlainDateTime();
}

/**
 * Choose which upcoming activities receive a roster in auto mode.
 *
 * On Friday (Eastern Standard), every upcoming activity is included.
 * On other days an activity is included when it had a paid registration or
 * cancellation in the recent-change set, or when its first session falls on
 * the next Eastern Standard calendar date.
 */
export function selectAutoRosterActivities<T extends AutoRosterActivity>(
  activities: readonly T[],
  recentActivityIds: ReadonlySet<string>,
  eastern: Temporal.PlainDateTime
): AutoRosterSelection<T> {
  const friday = eastern.dayOfWeek === 5;
  const tomorrow = eastern.toPlainDate().add({ days: 1 });
  const selected: T[] = [];
  let recentChanges = 0;
  let startsTomorrow = 0;

  for (const activity of activities) {
    const recent = recentActivityIds.has(activity.id);
    const startsOnTomorrow =
      Temporal.PlainDate.compare(activity.firstDate.toPlainDate(), tomorrow) ===
      0;
    if (recent) recentChanges += 1;
    if (startsOnTomorrow) startsTomorrow += 1;
    if (friday || recent || startsOnTomorrow) selected.push(activity);
  }

  return {
    friday,
    eastern: `${eastern.toString()}-05:00`,
    activities: selected,
    recentChanges,
    startsTomorrow,
  };
}
