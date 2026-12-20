import type { Config } from '@netlify/functions';

/**
 * Scheduled function: triggers /api/send-reminders every day at 3:30 PM Eastern.
 *
 * Netlify cron schedules are always UTC. 3:30 PM Eastern is 19:30 UTC during
 * daylight time (EDT) and 20:30 UTC during standard time (EST), so we schedule
 * both and only proceed when it is actually 3:30 PM in America/New_York.
 *
 * Requires the REMINDER_API_KEY env var to be set in Netlify (with the
 * "Functions" scope enabled). Netlify provides process.env.URL automatically.
 */
export default async () => {
  const eastern = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/New_York',
    hour: 'numeric',
    hourCycle: 'h23',
  }).format(new Date());

  if (Number(eastern) !== 15) {
    console.log(`Skipping: Eastern hour is ${eastern}, not 15`);
    return;
  }

  const apiKey = process.env.REMINDER_API_KEY;
  const siteUrl = process.env.URL;

  if (!apiKey || !siteUrl) {
    console.error('Missing REMINDER_API_KEY or URL environment variable');
    return;
  }

  const response = await fetch(`${siteUrl}/api/send-reminders`, {
    headers: { Authorization: `Bearer ${apiKey}` },
  });

  const body = await response.text();
  console.log(`send-reminders responded ${response.status}: ${body}`);

  if (!response.ok) {
    throw new Error(`send-reminders failed with status ${response.status}`);
  }
};

export const config: Config = {
  // 19:30 UTC (EDT) and 20:30 UTC (EST); the handler picks the right one.
  schedule: '30 19,20 * * *',
};
