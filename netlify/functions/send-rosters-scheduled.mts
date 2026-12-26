import type { Config } from '@netlify/functions';
import { scrubEmails } from '../../src/lib/redact';

interface SendRostersResult {
  success?: boolean;
  error?: string;
  emailsFailed?: number;
  details?: {
    error?: string;
    [key: string]: unknown;
  }[];
  [key: string]: unknown;
}

function redactResult(result: SendRostersResult): SendRostersResult {
  return {
    ...result,
    ...(typeof result.error === 'string' && {
      error: scrubEmails(result.error),
    }),
    ...(Array.isArray(result.details) && {
      details: result.details.map(detail => ({
        ...detail,
        ...(typeof detail.error === 'string' && {
          error: scrubEmails(detail.error),
        }),
      })),
    }),
  };
}

/**
 * Scheduled function: triggers /api/send-rosters?auto once a day at 8:00 PM
 * Eastern Standard Time.
 *
 * Netlify cron schedules are UTC. 8:00 PM at a fixed UTC−5 offset is 01:00 UTC.
 * Daylight saving time is not applied, so this stays at 01:00 UTC all year.
 *
 * Requires the REMINDER_API_KEY env var to be set in Netlify (with the
 * "Functions" scope enabled). Netlify provides process.env.URL automatically.
 */
export default async () => {
  const apiKey = process.env.REMINDER_API_KEY;
  const siteUrl = process.env.URL;

  if (!apiKey || !siteUrl) {
    throw new Error('Missing REMINDER_API_KEY or URL environment variable');
  }

  const response = await fetch(`${siteUrl}/api/send-rosters?auto`, {
    headers: { Authorization: `Bearer ${apiKey}` },
  });

  const body = await response.text();

  let result: SendRostersResult | undefined;
  try {
    result = JSON.parse(body);
  } catch {
    result = undefined;
  }

  if (result) {
    console.log(
      `send-rosters auto responded ${response.status}: ${JSON.stringify(redactResult(result))}`
    );
  } else {
    console.log(
      `send-rosters auto responded ${response.status} (non-JSON): ${scrubEmails(body.slice(0, 200))}`
    );
  }

  if (!response.ok) {
    throw new Error(`send-rosters failed with status ${response.status}`);
  }

  if (!result) {
    throw new Error('send-rosters returned a non-JSON response');
  }

  if (result.success !== true) {
    throw new Error(
      `send-rosters reported failure: ${result.error ?? `${result.emailsFailed ?? 'unknown'} email(s) failed`}`
    );
  }
};

export const config: Config = {
  // 01:00 UTC = 8:00 PM Eastern Standard (UTC−5), every day.
  schedule: '0 1 * * *',
};
