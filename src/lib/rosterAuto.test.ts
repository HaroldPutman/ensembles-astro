import { Temporal } from '@js-temporal/polyfill';
import {
  easternStandardDateTime,
  selectAutoRosterActivities,
  type AutoRosterActivity,
} from './rosterAuto';

function activity(id: string, plainDate: string): AutoRosterActivity {
  const date = Temporal.PlainDate.from(plainDate);
  return {
    id,
    firstDate: date.toZonedDateTime({
      timeZone: 'America/Louisville',
      plainTime: Temporal.PlainTime.from('16:00'),
    }),
  };
}

describe('rosterAuto', () => {
  // 2026-12-26 01:00 UTC is Friday 2026-12-25 20:00 Eastern Standard.
  const fridayEvening = Temporal.Instant.from('2026-12-26T01:00:00Z');
  // 2026-12-25 01:00 UTC is Thursday 2026-12-24 20:00 Eastern Standard.
  const thursdayEvening = Temporal.Instant.from('2026-12-25T01:00:00Z');

  const upcoming = [
    activity('2026/12/friday', '2026-12-25'),
    activity('2026/12/saturday', '2026-12-26'),
    activity('2027/01/later', '2027-01-06'),
  ];

  it('converts a UTC instant to Eastern Standard without a daylight-saving shift', () => {
    expect(easternStandardDateTime(fridayEvening).toString()).toBe(
      '2026-12-25T20:00:00'
    );
    expect(easternStandardDateTime(fridayEvening).dayOfWeek).toBe(5);

    // 2026-07-03 01:00 UTC is 21:00 Eastern Daylight (UTC−4). Fixed UTC−5 stays at 20:00.
    const summerEvening = Temporal.Instant.from('2026-07-03T01:00:00Z');
    expect(easternStandardDateTime(summerEvening).toString()).toBe(
      '2026-07-02T20:00:00'
    );
    expect(summerEvening.toZonedDateTimeISO('America/New_York').hour).toBe(21);
  });

  it('sends every upcoming activity on Friday evening', () => {
    const selection = selectAutoRosterActivities(
      upcoming,
      new Set(['2027/01/later']),
      easternStandardDateTime(fridayEvening)
    );

    expect(selection.friday).toBe(true);
    expect(selection.eastern).toBe('2026-12-25T20:00:00-05:00');
    expect(selection.activities.map(item => item.id)).toEqual([
      '2026/12/friday',
      '2026/12/saturday',
      '2027/01/later',
    ]);
    expect(selection.recentChanges).toBe(1);
    expect(selection.startsTomorrow).toBe(1);
  });

  it('on other days sends recent changes and activities that start tomorrow', () => {
    const selection = selectAutoRosterActivities(
      upcoming,
      new Set(['2027/01/later']),
      easternStandardDateTime(thursdayEvening)
    );

    expect(selection.friday).toBe(false);
    expect(selection.activities.map(item => item.id)).toEqual([
      '2026/12/friday',
      '2027/01/later',
    ]);
    expect(selection.recentChanges).toBe(1);
    expect(selection.startsTomorrow).toBe(1);
  });

  it('includes an activity only once when it both changed and starts tomorrow', () => {
    const selection = selectAutoRosterActivities(
      upcoming,
      new Set(['2026/12/friday']),
      easternStandardDateTime(thursdayEvening)
    );

    expect(selection.activities.map(item => item.id)).toEqual([
      '2026/12/friday',
    ]);
    expect(selection.recentChanges).toBe(1);
    expect(selection.startsTomorrow).toBe(1);
  });
});
