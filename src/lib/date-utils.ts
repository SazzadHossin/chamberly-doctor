// Dhaka timezone offset in hours (UTC+6)
export const DHAKA_OFFSET_MS = 6 * 60 * 60 * 1000;

/**
 * Get the start-of-day boundary in Dhaka time, stored as UTC in DB.
 * Prevents the UTC vs Dhaka timezone mismatch where a booking at 11 PM Dhaka
 * (5 PM UTC) would be treated as the "next day" in UTC.
 */
export function getDhakaDateBoundaries(slotDate: Date = new Date()): { 
  todayStart: Date; 
  todayEnd: Date; 
  timestamptzStart: Date;
  timestamptzEnd: Date;
  dateStr: string;
} {
  // Convert slot to Dhaka local time (UTC+6)
  const dhakaMs = slotDate.getTime() + DHAKA_OFFSET_MS;
  const dhaka = new Date(dhakaMs);

  const dhakaYear = dhaka.getUTCFullYear();
  const dhakaMonth = dhaka.getUTCMonth();
  const dhakaDay = dhaka.getUTCDate();

  // For @db.Date columns (Prisma extracts YYYY-MM-DD from ISO string)
  const todayStart = new Date(Date.UTC(dhakaYear, dhakaMonth, dhakaDay, 0, 0, 0, 0));
  const todayEnd = new Date(Date.UTC(dhakaYear, dhakaMonth, dhakaDay, 23, 59, 59, 999));

  // For @db.Timestamptz columns (Dhaka calendar day in UTC)
  const timestamptzStart = new Date(Date.UTC(dhakaYear, dhakaMonth, dhakaDay, 0, 0, 0) - DHAKA_OFFSET_MS);
  const timestamptzEnd = new Date(Date.UTC(dhakaYear, dhakaMonth, dhakaDay, 23, 59, 59, 999) - DHAKA_OFFSET_MS);

  const dateStr = `${dhakaYear}-${String(dhakaMonth + 1).padStart(2, '0')}-${String(dhakaDay).padStart(2, '0')}`;

  return { todayStart, todayEnd, timestamptzStart, timestamptzEnd, dateStr };
}

/**
 * Format any timestamp/date to YYYY-MM-DD in Asia/Dhaka (UTC+6) timezone.
 */
export function toDhakaDateString(dateInput: Date | string | number): string {
  const date = typeof dateInput === 'string' || typeof dateInput === 'number' ? new Date(dateInput) : dateInput;
  const dhakaMs = date.getTime() + DHAKA_OFFSET_MS;
  const dhaka = new Date(dhakaMs);
  const y = dhaka.getUTCFullYear();
  const m = String(dhaka.getUTCMonth() + 1).padStart(2, '0');
  const d = String(dhaka.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Get start of the current month in Dhaka time for @db.Timestamptz columns.
 */
export function getDhakaFirstDayOfMonth(date: Date = new Date()): Date {
  const dhakaMs = date.getTime() + DHAKA_OFFSET_MS;
  const dhaka = new Date(dhakaMs);
  return new Date(Date.UTC(dhaka.getUTCFullYear(), dhaka.getUTCMonth(), 1, 0, 0, 0) - DHAKA_OFFSET_MS);
}

/**
 * Safely parse YYYY-MM-DD from & to strings and produce accurate Dhaka boundaries.
 */
export function getDhakaRangeFromStrings(dateFrom?: string | null, dateTo?: string | null): {
  timestamptzFilter?: { gte?: Date; lte?: Date };
  dbDateFilter?: { gte?: Date; lte?: Date };
} {
  const result: {
    timestamptzFilter?: { gte?: Date; lte?: Date };
    dbDateFilter?: { gte?: Date; lte?: Date };
  } = {};

  if (!dateFrom && !dateTo) return result;

  const tzFilter: { gte?: Date; lte?: Date } = {};
  const dbFilter: { gte?: Date; lte?: Date } = {};

  if (dateFrom) {
    const [y, m, d] = dateFrom.split('-').map(Number);
    if (!isNaN(y) && !isNaN(m) && !isNaN(d)) {
      tzFilter.gte = new Date(Date.UTC(y, m - 1, d, 0, 0, 0) - DHAKA_OFFSET_MS);
      dbFilter.gte = new Date(Date.UTC(y, m - 1, d, 0, 0, 0, 0));
    }
  }

  if (dateTo) {
    const [y, m, d] = dateTo.split('-').map(Number);
    if (!isNaN(y) && !isNaN(m) && !isNaN(d)) {
      tzFilter.lte = new Date(Date.UTC(y, m - 1, d, 23, 59, 59, 999) - DHAKA_OFFSET_MS);
      dbFilter.lte = new Date(Date.UTC(y, m - 1, d, 23, 59, 59, 999));
    }
  }

  if (Object.keys(tzFilter).length > 0) result.timestamptzFilter = tzFilter;
  if (Object.keys(dbFilter).length > 0) result.dbDateFilter = dbFilter;

  return result;
}
