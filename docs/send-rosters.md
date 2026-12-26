# Send rosters

`GET /api/send-rosters` emails class rosters to instructors.

Each instructor receives one email covering every matching class or camp they teach. Every roster email is also copied to director@charlestownensembles.com and admin@charlestownensembles.com. The email lists paid, non-cancelled students (name, age as of the first session, and any registration answer or note). A class with no paid students is still included, with an empty student list.

The route only considers activities whose `kind` is `class` or `camp`, that are not cancelled, and whose **first session is still in the future** (`America/Louisville`). A series that has already started is skipped, even if later meetings remain. Activities whose first session cannot be calculated are skipped.

An instructor is emailed only when they exist in the instructors collection and have an email in `collections/instructors-private.json`.

## Authentication

One of these is required:

- A signed-in Clerk session
- `Authorization: Bearer <REMINDER_API_KEY>`

Anything else returns `401`.

## Query parameters

All parameters are optional. When `instructor` or `class` is set together with `auto`, a class must satisfy both. Unknown parameters are ignored. `instructor` and `class` use the first value if the parameter is repeated. An empty value (`instructor=`) is treated as omitted. `auto` and `dry-run` are presence flags: the value is ignored.

### `instructor`

Instructor id, the same slug used in activity frontmatter and the instructors collection (for example `henry-shavonne`). Matching is case-sensitive.

Only classes that list this instructor are included. The email goes to that instructor only, even when the class has co-instructors.

```
/api/send-rosters?instructor=henry-shavonne
```

### `class`

Activity id: the path of the activity file under `collections/activities`, without `.mdx`. Matching is case-sensitive. Encode slashes in the query string.

```
/api/send-rosters?class=2026%2F11%2Fjazz
```

Sends that one class to every instructor on it (unless `instructor` is also set).

### `auto`

If the parameter is present, only some upcoming classes and camps are sent. The server clock is UTC. "Today" and "tomorrow" use Eastern Standard Time, a fixed UTC−5 offset, with no daylight-saving adjustment.

An upcoming class is included when any of these is true:

- **Friday.** The Eastern Standard day is Friday. Every upcoming class and camp is sent.
- **Recent change.** A paid registration or a cancellation was recorded in the past 24 hours. A registration counts from `payment.created_at` (when payment is recorded). A cancellation counts from `registration.cancelled_at`. Abandoned checkouts, which have no payment, do not count. The 24-hour window uses the database clock, the same clock that writes those timestamps.
- **Starts tomorrow.** The first session's calendar date is the next Eastern Standard date.

A class that matches more than one reason is emailed once. On Friday the full set already includes the other two groups.

`instructor` and `class` still narrow the set. `dry-run` previews it without sending.

```
/api/send-rosters?auto
/api/send-rosters?auto&dry-run
```

The daily Netlify scheduled function `send-rosters-scheduled` calls `/api/send-rosters?auto` at 01:00 UTC, which is 8:00 PM Eastern Standard. The schedule does not shift for daylight saving time.

When `auto` is set, the JSON body includes an `auto` object: `friday`, `eastern` (the Eastern Standard timestamp), `recentChanges`, `startsTomorrow`, and `selected`.

### `dry-run`

If the parameter is present, emails are not sent. The value is ignored, so `dry-run`, `dry-run=1`, and `dry-run=false` all preview the send. The response lists who would have been emailed, with the same class and student counts as a real send.

```
/api/send-rosters?instructor=henry-shavonne&dry-run
```

### No parameters

Sends a roster email to every instructor who teaches at least one upcoming class or camp.

```
/api/send-rosters
```

## Responses

| Status | When                                                                 | Body                                                                                                     |
| ------ | -------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| `200`  | No upcoming classes matched                                          | `{ "success": true, "message": "No upcoming classes found", "emailsSent": 0 }`                           |
| `200`  | `auto` matched nothing                                               | `{ "success": true, "message": "No classes matched auto roster rules", "emailsSent": 0, "auto": { … } }` |
| `200`  | Classes matched, but none of their instructors have an email on file | `{ "success": true, "message": "No instructors found with enrolled classes", "emailsSent": 0 }`          |
| `200`  | Emails sent, or previewed with `dry-run`                             | See below                                                                                                |
| `401`  | Missing or invalid credentials                                       | `{ "success": false, "error": "Unauthorized. Provide a valid API key or sign in." }`                     |
| `500`  | Unexpected failure                                                   | `{ "success": false, "error": "…" }`                                                                     |

A completed send (or dry run) looks like this:

```json
{
  "success": true,
  "message": "Sent 2 roster emails",
  "emailsSent": 2,
  "emailsFailed": 0,
  "details": [
    {
      "instructorId": "henry-shavonne",
      "classCount": 1,
      "totalStudents": 4,
      "success": true
    }
  ]
}
```

`success` is `false` when any individual email fails. `emailsSent` counts successes only. Each entry in `details` is one instructor. `totalStudents` sums students across that instructor’s classes, so a student in two classes is counted twice. A failed send includes `error` on that instructor’s entry. With `dry-run`, `message` is prefixed with `[DRY RUN] Would send …` and every included instructor is reported as successful.
