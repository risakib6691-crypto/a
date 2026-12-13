import { CurrencyCode, IpTrackingMode } from '../types';

export const BDT_PER_USDT = 120;
const TRACKING_MODE_STORAGE_KEY = 'box_review_ip_tracking_mode';

export interface LiveIpGeoResult {
  ip: string;
  countryCode: string;
  countryName: string;
  city: string;
  isp: string;
}

export function getSavedTrackingMode(): IpTrackingMode {
  if (typeof window === 'undefined') return 'auto';
  try {
    const raw = window.localStorage.getItem(TRACKING_MODE_STORAGE_KEY);
    if (raw === 'bd' || raw === 'global' || raw === 'auto') {
      return raw;
    }
  } catch {
    // Ignore storage read errors
  }
  return 'auto';
}

export function saveTrackingMode(mode: IpTrackingMode): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(TRACKING_MODE_STORAGE_KEY, mode);
  } catch {
    // Ignore storage write errors
  }
}

export function resolveActiveCountryCode(mode: IpTrackingMode, detectedCountryCode: string): string {
  if (mode === 'bd') return 'BD';
  if (mode === 'global') return detectedCountryCode && detectedCountryCode !== 'BD' ? detectedCountryCode : 'US';
  return (detectedCountryCode || 'US').toUpperCase();
}

export function resolveCurrencyForCountry(countryCode: string): CurrencyCode {
  return countryCode.trim().toUpperCase() === 'BD' ? 'BDT' : 'USDT';
}

export function roundAmount(value: number): number {
  const num = Number(value);
  if (!Number.isFinite(num)) return 0;
  return Math.round(num * 100) / 100;
}

export function usdtToBdt(usdtAmount: number): number {
  return roundAmount(roundAmount(usdtAmount) * BDT_PER_USDT);
}

export function bdtToUsdt(bdtAmount: number): number {
  return roundAmount(Number(bdtAmount) / BDT_PER_USDT);
}

export function formatCurrency(usdtAmount: number, currency: CurrencyCode): string {
  const safeUsdt = roundAmount(usdtAmount);
  if (currency === 'BDT') {
    const bdt = usdtToBdt(safeUsdt);
    const formatted = Number.isInteger(bdt)
      ? bdt.toLocaleString('en-US')
      : bdt.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    return `৳${formatted} BDT`;
  }
  return `${safeUsdt.toFixed(2)} USDT`;
}

export function formatCurrencyShort(usdtAmount: number, currency: CurrencyCode): string {
  const safeUsdt = roundAmount(usdtAmount);
  if (currency === 'BDT') {
    const bdt = usdtToBdt(safeUsdt);
    const formatted = Number.isInteger(bdt)
      ? bdt.toLocaleString('en-US')
      : bdt.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 2 });
    return `৳${formatted}`;
  }
  return `${safeUsdt.toFixed(2)} USDT`;
}

export function normalizeBdMobileNumber(raw: string): string {
  const digitsOnly = raw.replace(/[\s\-()]/g, '');
  if (digitsOnly.startsWith('+880')) {
    return digitsOnly.slice(3);
  }
  if (digitsOnly.startsWith('880') && digitsOnly.length === 13) {
    return digitsOnly.slice(2);
  }
  return digitsOnly;
}

export function isValidBdMobileNumber(raw: string): boolean {
  const normalized = normalizeBdMobileNumber(raw);
  return /^01[3-9]\d{8}$/.test(normalized);
}

async function fetchJsonWithTimeout(url: string, timeoutMs = 4500): Promise<Record<string, unknown>> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      method: 'GET',
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    return (await res.json()) as Record<string, unknown>;
  } finally {
    clearTimeout(timer);
  }
}

export async function detectLiveIpGeo(): Promise<LiveIpGeoResult> {
  const errors: string[] = [];

  // Provider 1: ipwho.is
  try {
    const d = await fetchJsonWithTimeout('https://ipwho.is/');
    if (d.success !== false && typeof d.country_code === 'string' && d.country_code) {
      const conn = d.connection as { isp?: string; org?: string } | undefined;
      return {
        ip: String(d.ip || 'Detected'),
        countryCode: String(d.country_code).toUpperCase(),
        countryName: String(d.country || d.country_code),
        city: String(d.city || ''),
        isp: String(conn?.isp || conn?.org || ''),
      };
    }
    errors.push('ipwho.is returned unsuccessful response');
  } catch (err) {
    errors.push(err instanceof Error ? err.message : 'ipwho.is failed');
  }

  // Provider 2: ipapi.co
  try {
    const d = await fetchJsonWithTimeout('https://ipapi.co/json/');
    if (typeof d.country_code === 'string' && d.country_code) {
      return {
        ip: String(d.ip || 'Detected'),
        countryCode: String(d.country_code).toUpperCase(),
        countryName: String(d.country_name || d.country_code),
        city: String(d.city || ''),
        isp: String(d.org || ''),
      };
    }
    errors.push('ipapi.co missing country_code');
  } catch (err) {
    errors.push(err instanceof Error ? err.message : 'ipapi.co failed');
  }

  // Provider 3: freeipapi.com
  try {
    const d = await fetchJsonWithTimeout('https://freeipapi.com/api/json');
    if (typeof d.countryCode === 'string' && d.countryCode) {
      return {
        ip: String(d.ipAddress || 'Detected'),
        countryCode: String(d.countryCode).toUpperCase(),
        countryName: String(d.countryName || d.countryCode),
        city: String(d.cityName || ''),
        isp: '',
      };
    }
    errors.push('freeipapi.com missing countryCode');
  } catch (err) {
    errors.push(err instanceof Error ? err.message : 'freeipapi.com failed');
  }

  throw new Error(`Could not detect IP region (${errors.join('; ')})`);
}
