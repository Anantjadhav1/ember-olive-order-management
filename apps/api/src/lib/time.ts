import { config } from '../config/env.js';

const MINUTE = 60_000;
const DAY = 86_400_000;

/**
 * Business days follow the restaurant's local clock (IST by default), while every
 * timestamp is stored in UTC. These helpers convert between the two.
 */
const offsetMs = () => config.restaurantUtcOffsetMinutes * MINUTE;

/** UTC instant of local midnight for the restaurant day containing `instant`. */
export function startOfRestaurantDay(instant: Date = new Date()): Date {
  const local = instant.getTime() + offsetMs();
  return new Date(Math.floor(local / DAY) * DAY - offsetMs());
}

/** UTC instant of local midnight for a "YYYY-MM-DD" restaurant date. */
export function restaurantDateToUtc(date: string): Date {
  return new Date(Date.parse(`${date}T00:00:00Z`) - offsetMs());
}

/** "YYYY-MM-DD" of the restaurant day containing `instant`. */
export function toRestaurantDate(instant: Date): string {
  return new Date(instant.getTime() + offsetMs()).toISOString().slice(0, 10);
}

export function addDays(instant: Date, days: number): Date {
  return new Date(instant.getTime() + days * DAY);
}

/** SQL fragment that converts a UTC DATETIME column to the restaurant-local date. */
export function localDateSql(column: string) {
  return `DATE(DATE_ADD(${column}, INTERVAL ${Number(config.restaurantUtcOffsetMinutes)} MINUTE))`;
}
