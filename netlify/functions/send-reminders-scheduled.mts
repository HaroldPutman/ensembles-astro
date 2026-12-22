import type { Config } from '@netlify/functions';
import { redactEmail, redactName, scrubEmails } from '../../src/lib/redact';

interface SendRemindersResult {
  success?: boolean;
  error?: string;
  emailsFailed?: number;
  details?: {
    contactEmail?: string;
    participants?: string[];
    error?: string;
    [key: string]: unknown;
  }[];
  [key: string]: unknown;
}

function redactResult(result: SendRemindersResult): SendRemindersResult {
  return {
    ...result,
    ...(typeof result.error === 'string' && {
      error: scrubEmails(result.error),
    }),
    ...(Array.isArray(result.details) && {
      details: result.details.map(detail => ({
        ...detail,
        ...(typeof detail.contactEmail === 'string' && {
          contactEmail: redactEmail(detail.contactEmail),
        }),
        ...(Array.isArray(detail.participants) && {
          participants: detail.participants.map(redactName),
        }),
        ...(typeof detail.error === 'string' && {
          error: scrubEmails(detail.error),
        }),
      })),
    }),
  };
}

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
    throw new Error('Missing REMINDER_API_KEY or URL environment variable');
  }

  const response = await fetch(`${siteUrl}/api/send-reminders`, {
    headers: { Authorization: `Bearer ${apiKey}` },
  });

  const body = await response.text();

  let result: SendRemindersResult | undefined;
  try {
    result = JSON.parse(body);
  } catch {
    result = undefined;
  }

  // Never log the raw body: it contains recipient emails and student names.
  if (result) {
    console.log(
      `send-reminders responded ${response.status}: ${JSON.stringify(redactResult(result))}`
    );
  } else {
    console.log(
      `send-reminders responded ${response.status} (non-JSON): ${scrubEmails(body.slice(0, 200))}`
    );
  }

  if (!response.ok) {
    throw new Error(`send-reminders failed with status ${response.status}`);
  }

  // The endpoint returns HTTP 200 with `success: false` when some emails fail.
  // Empty batches return `success: true`, so they are not treated as failures.
  if (!result) {
    throw new Error('send-reminders returned a non-JSON response');
  }

  if (result.success !== true) {
    throw new Error(
      `send-reminders reported failure: ${result.error ?? `${result.emailsFailed ?? 'unknown'} email(s) failed`}`
    );
  }
};

export const config: Config = {
  // 19:30 UTC (EDT) and 20:30 UTC (EST); the handler picks the right one.
  schedule: '30 19,20 * * *',
};
