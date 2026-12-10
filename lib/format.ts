import { TIMEZONE } from "./constants";

/** DECISIONS.md: thousands separators; % to 1dp; USD to 0dp except CPL to 2dp; display IST. */
export const fmtInt = (n: number) => new Intl.NumberFormat("en-GB").format(Math.round(n));
export const fmtPct = (n: number) => `${(n * 100).toFixed(1)}%`;
export const fmtUsd = (n: number, dp = 0) =>
  new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", minimumFractionDigits: dp, maximumFractionDigits: dp }).format(n);
export const fmtDateTime = (d: string | Date) =>
  new Intl.DateTimeFormat("en-GB", { timeZone: TIMEZONE, day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(new Date(d)) + " IST";
export const fmtTime = (d: string | Date) =>
  new Intl.DateTimeFormat("en-GB", { timeZone: TIMEZONE, hour: "2-digit", minute: "2-digit" }).format(new Date(d)) + " IST";
