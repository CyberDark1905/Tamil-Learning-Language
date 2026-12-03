/** Builds a daily repeating calendar reminder (.ics) — works on any phone/laptop calendar. */
export function buildReminderIcs(time: string, appUrl: string): string {
  const [hh, mm] = time.split(':');
  const now = new Date();
  const ymd = now.toISOString().slice(0, 10).replace(/-/g, '');
  const stamp = now.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Pesu//Malaysian Tamil//EN',
    'BEGIN:VEVENT',
    `UID:pesu-daily-${ymd}@pesu.local`,
    `DTSTAMP:${stamp}`,
    `DTSTART;TZID=Asia/Kuala_Lumpur:${ymd}T${hh}${mm}00`,
    'DURATION:PT15M',
    'RRULE:FREQ=DAILY',
    'SUMMARY:Pesu — your Tamil lesson (15 min)',
    `DESCRIPTION:Keep your streak alive! Open ${appUrl}`,
    `URL:${appUrl}`,
    'BEGIN:VALARM',
    'TRIGGER:PT0M',
    'ACTION:DISPLAY',
    'DESCRIPTION:Time for Tamil!',
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');
}

export function downloadReminder(time: string) {
  const ics = buildReminderIcs(time, location.origin);
  const url = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = 'pesu-daily-reminder.ics';
  a.click();
  URL.revokeObjectURL(url);
}
