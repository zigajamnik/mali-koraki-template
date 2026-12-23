/** Branje Google koledarja. Brez odvisnosti od Firebase, da ga je mogoče preveriti. */
export type CalendarEvent = {
  /** ID zapisa v dnevniku. Enak dogodek se zato ne uvozi dvakrat. */
  id: string;
  calendar: string;
  title: string;
  date: string;
  time: string;
  minutes: number;
  details: string;
  /** Povabljeni in organizator, brez lastnika koledarja in prostorov. */
  guests: Guest[];
};
export type Guest = { email: string; name: string };
type Attendee = {
  email?: string;
  displayName?: string;
  self?: boolean;
  resource?: boolean;
};
export type GoogleEvent = {
  id: string;
  status?: string;
  summary?: string;
  description?: string;
  location?: string;
  organizer?: Attendee;
  attendees?: Attendee[];
  start?: { date?: string; dateTime?: string };
  end?: { date?: string; dateTime?: string };
};
const two = (n: number) => String(n).padStart(2, "0");
export function toEvent(
  event: GoogleEvent,
  calendar: string,
): CalendarEvent | undefined {
  const { date: day, dateTime } = event.start ?? {};
  if (event.status == "cancelled" || (!day && !dateTime)) return;
  // Ura se prikaže po času naprave, na kateri uvažamo.
  const at = dateTime ? new Date(dateTime) : undefined;
  const until = event.end?.dateTime;
  const minutes =
    at && until ? Math.round((+new Date(until) - +at) / 60000) : 0;
  const plain = (event.description ?? "")
    .replace(/<br\s*\/?>|<\/(p|li|div)>/gi, "\n")
    .replace(/<[^>]*>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&")
    .trim();
  const guests = new Map<string, Guest>();
  for (const a of [event.organizer, ...(event.attendees ?? [])]) {
    const email = a?.email?.toLowerCase();
    // Naslovi @group/@resource pripadajo koledarjem in prostorom, ne ljudem.
    if (!email || a!.self || a!.resource || /@(group|resource)\./.test(email))
      continue;
    const name = a!.displayName || guests.get(email)?.name || "";
    guests.set(email, { email, name });
  }
  return {
    guests: [...guests.values()],
    id: "gcal-" + event.id.replace(/[^\w-]/g, "-"),
    calendar,
    title: (event.summary?.trim() || "(brez naslova)").slice(0, 500),
    date: at
      ? `${at.getFullYear()}-${two(at.getMonth() + 1)}-${two(at.getDate())}`
      : day!,
    time: at ? `${two(at.getHours())}:${two(at.getMinutes())}` : "",
    minutes: Math.max(0, Math.min(minutes, 24 * 60)),
    details: [event.location && "Kraj: " + event.location, plain]
      .filter(Boolean)
      .join("\n")
      .slice(0, 5000),
  };
}
export class CalendarError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}
/** Vsi dogodki iz vseh uporabnikovih koledarjev v obdobju. */
export async function fetchEvents(
  token: string,
  from: string,
  to: string,
  request: typeof fetch = fetch,
) {
  async function pages<T>(path: string, params: Record<string, string>) {
    const all: T[] = [];
    let pageToken = "";
    do {
      const query = new URLSearchParams({
        ...params,
        ...(pageToken && { pageToken }),
      });
      const response = await request(
        `https://www.googleapis.com/calendar/v3/${path}?${query}`,
        { headers: { Authorization: "Bearer " + token } },
      );
      const body = await response.json();
      if (!response.ok)
        throw new CalendarError(response.status, body.error?.message ?? "");
      all.push(...(body.items ?? []));
      pageToken = body.nextPageToken ?? "";
    } while (pageToken);
    return all;
  }
  const calendars = await pages<{
    id: string;
    summary: string;
    summaryOverride?: string;
  }>("users/me/calendarList", {});
  const found = new Map<string, CalendarEvent>();
  for (const calendar of calendars)
    for (const raw of await pages<GoogleEvent>(
      `calendars/${encodeURIComponent(calendar.id)}/events`,
      {
        singleEvents: "true",
        maxResults: "2500",
        timeMin: new Date(from + "T00:00:00").toISOString(),
        timeMax: new Date(to + "T23:59:59").toISOString(),
      },
    )) {
      const event = toEvent(raw, calendar.summaryOverride ?? calendar.summary);
      if (event) found.set(event.id, event);
    }
  return [...found.values()].sort((a, b) =>
    (a.date + a.time).localeCompare(b.date + b.time),
  );
}
