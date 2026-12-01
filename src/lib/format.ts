import type { Timestamp } from 'firebase/firestore';
import { PLATFORM_FEE_RATE } from '../types';

const faNumberFormatter = new Intl.NumberFormat('fa-IR');

export function formatNumber(value: number): string {
  return faNumberFormatter.format(Math.round(value || 0));
}

export function formatToman(value: number): string {
  return `${faNumberFormatter.format(Math.round(value || 0))} تومان`;
}

export function calculatePlatformFee(amount: number): number {
  return Math.round(amount * PLATFORM_FEE_RATE);
}

export function formatRelativeDate(ts?: Timestamp | null): string {
  if (!ts || typeof ts.toDate !== 'function') {
    return 'هم‌اکنون';
  }
  const date = ts.toDate();
  const diffMs = Date.now() - date.getTime();
  const diffMin = Math.floor(diffMs / 60000);
  if (diffMin < 1) return 'لحظاتی پیش';
  if (diffMin < 60) return `${formatNumber(diffMin)} دقیقه پیش`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${formatNumber(diffHr)} ساعت پیش`;
  const diffDays = Math.floor(diffHr / 24);
  if (diffDays < 30) return `${formatNumber(diffDays)} روز پیش`;
  return new Intl.DateTimeFormat('fa-IR', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  }).format(date);
}

export function formatExactTimestamp(ts?: Timestamp | null): string {
  if (!ts || typeof ts.toDate !== 'function') {
    return 'در حال ثبت...';
  }
  const date = ts.toDate();
  const timePart = new Intl.DateTimeFormat('fa-IR', {
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
  const datePart = new Intl.DateTimeFormat('fa-IR', {
    month: 'short',
    day: 'numeric',
  }).format(date);
  return `${datePart} · ${timePart}`;
}

export function sanitizeString(value: string, maxLen: number): string {
  return value.trim().slice(0, maxLen);
}

export function parseListInput(raw: string, maxItems = 10): string[] {
  return raw
    .split(/[،,\n]+/)
    .map((item) => item.trim().slice(0, 80))
    .filter((item) => item.length > 0)
    .slice(0, maxItems);
}

export function generateSafeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  const ts = Date.now().toString(36);
  return `${prefix}_${ts}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}
