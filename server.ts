import 'dotenv/config';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import express, { type Request, type Response } from 'express';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import { createServer as createViteServer } from 'vite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;
const IS_PRODUCTION = process.env.NODE_ENV === 'production';

// Load Firebase projectId from firebase-applet-config.json for Firebase ID token audience verification
interface FirebaseAppletConfig {
  projectId: string;
}

const firebaseConfigPath = path.resolve(__dirname, 'firebase-applet-config.json');
let firebaseProjectId = '';
try {
  const raw = fs.readFileSync(firebaseConfigPath, 'utf-8');
  const parsed = JSON.parse(raw) as FirebaseAppletConfig;
  firebaseProjectId = parsed.projectId || '';
} catch {
  firebaseProjectId = '';
}

// --- Firebase ID Token Verification (RS256 against Google public X.509 certs, no Admin SDK / IAM needed) ---
const GOOGLE_CERTS_URL =
  'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';

let cachedCerts: Record<string, string> = {};
let certsExpiresAt = 0;

async function getGooglePublicCerts(): Promise<Record<string, string>> {
  const now = Date.now();
  if (Object.keys(cachedCerts).length > 0 && now < certsExpiresAt) {
    return cachedCerts;
  }
  const resp = await fetch(GOOGLE_CERTS_URL);
  if (!resp.ok) {
    throw new Error('Failed to load Google public certificates');
  }
  const cacheControl = resp.headers.get('cache-control') || '';
  const maxAgeMatch = cacheControl.match(/max-age=(\d+)/i);
  const maxAgeSec = maxAgeMatch ? Number(maxAgeMatch[1]) : 3600;
  cachedCerts = (await resp.json()) as Record<string, string>;
  certsExpiresAt = now + Math.max(60, maxAgeSec) * 1000;
  return cachedCerts;
}

interface VerifiedFirebaseToken {
  uid: string;
  email: string;
  emailVerified: boolean;
}

function decodeBase64Url(input: string): Buffer {
  const normalized = input.replace(/-/g, '+').replace(/_/g, '/');
  const pad = normalized.length % 4 === 0 ? '' : '='.repeat(4 - (normalized.length % 4));
  return Buffer.from(normalized + pad, 'base64');
}

async function verifyFirebaseIdToken(authHeader: string | undefined): Promise<VerifiedFirebaseToken | null> {
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return null;
  }
  const token = authHeader.slice(7).trim();
  const parts = token.split('.');
  if (parts.length !== 3) {
    return null;
  }
  const [headerB64, payloadB64, signatureB64] = parts;

  let header: { alg?: string; kid?: string };
  let payload: {
    aud?: string;
    iss?: string;
    sub?: string;
    exp?: number;
    iat?: number;
    email?: string;
    email_verified?: boolean;
  };
  try {
    header = JSON.parse(decodeBase64Url(headerB64).toString('utf-8')) as typeof header;
    payload = JSON.parse(decodeBase64Url(payloadB64).toString('utf-8')) as typeof payload;
  } catch {
    return null;
  }

  if (header.alg !== 'RS256' || !header.kid) {
    return null;
  }

  const nowSec = Math.floor(Date.now() / 1000);
  if (typeof payload.exp !== 'number' || payload.exp <= nowSec) {
    return null;
  }
  if (typeof payload.iat !== 'number' || payload.iat > nowSec + 300) {
    return null;
  }
  if (!firebaseProjectId) {
    return null;
  }
  if (payload.aud !== firebaseProjectId) {
    return null;
  }
  if (payload.iss !== `https://securetoken.google.com/${firebaseProjectId}`) {
    return null;
  }
  if (!payload.sub || typeof payload.sub !== 'string' || !/^[a-zA-Z0-9_\-]{1,128}$/.test(payload.sub)) {
    return null;
  }

  const certs = await getGooglePublicCerts();
  const cert = certs[header.kid];
  if (!cert) {
    return null;
  }

  const verifier = crypto.createVerify('RSA-SHA256');
  verifier.update(`${headerB64}.${payloadB64}`);
  verifier.end();
  const signature = decodeBase64Url(signatureB64);
  const validSignature = verifier.verify(cert, signature);
  if (!validSignature) {
    return null;
  }

  return {
    uid: payload.sub,
    email: typeof payload.email === 'string' ? payload.email : '',
    emailVerified: payload.email_verified === true,
  };
}

// --- In-memory Rate Limiter per UID (prevents Shahkar enumeration abuse) ---
const RATE_WINDOW_MS = 10 * 60 * 1000;
const RATE_MAX_REQUESTS = 15;
const rateBuckets = new Map<string, { count: number; resetAt: number }>();

function checkRateLimit(key: string): { allowed: boolean; retryAfterSec: number } {
  const now = Date.now();
  const existing = rateBuckets.get(key);
  if (!existing || now >= existing.resetAt) {
    rateBuckets.set(key, { count: 1, resetAt: now + RATE_WINDOW_MS });
    return { allowed: true, retryAfterSec: 0 };
  }
  if (existing.count >= RATE_MAX_REQUESTS) {
    return {
      allowed: false,
      retryAfterSec: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
    };
  }
  existing.count += 1;
  return { allowed: true, retryAfterSec: 0 };
}

// --- Iranian National ID & Mobile Validation Helpers ---
function normalizeDigits(raw: string): string {
  return raw
    .replace(/[۰-۹]/g, (ch) => String(ch.charCodeAt(0) - 0x06f0))
    .replace(/[٠-٩]/g, (ch) => String(ch.charCodeAt(0) - 0x0660))
    .replace(/[\s\-+]/g, '')
    .trim();
}

function validateIranianNationalId(raw: string): {
  valid: boolean;
  normalized: string;
  error?: string;
} {
  const digits = normalizeDigits(raw);
  if (!/^\d{10}$/.test(digits)) {
    return {
      valid: false,
      normalized: digits,
      error: 'کد ملی باید دقیقاً ۱۰ رقم عددی باشد.',
    };
  }
  if (/^(\d)\1{9}$/.test(digits)) {
    return {
      valid: false,
      normalized: digits,
      error: 'کد ملی واردشده نامعتبر است (ارقام تکراری مجاز نیست).',
    };
  }
  let sum = 0;
  for (let i = 0; i < 9; i += 1) {
    sum += Number(digits[i]) * (10 - i);
  }
  const remainder = sum % 11;
  const checkDigit = Number(digits[9]);
  const expected = remainder < 2 ? remainder : 11 - remainder;
  if (checkDigit !== expected) {
    return {
      valid: false,
      normalized: digits,
      error: 'کد ملی واردشده با الگوریتم ثبت احوال مطابقت ندارد.',
    };
  }
  return { valid: true, normalized: digits };
}

function detectIranianOperator(mobile: string): string {
  const prefix3 = mobile.slice(0, 3);
  const prefix4 = mobile.slice(0, 4);
  if (['091', '099'].includes(prefix3)) {
    if (prefix4 === '0998') return 'شاتل موبایل';
    if (prefix4 === '0999') return 'سامانتل / آپتل';
    return 'همراه اول';
  }
  if (['090', '093'].includes(prefix3)) {
    if (prefix4 === '0932') return 'تالیا';
    return 'ایرانسل';
  }
  if (prefix3 === '092') {
    return 'رایتل';
  }
  return 'اپراتور موبایل ایران';
}

function validateIranianMobile(raw: string): {
  valid: boolean;
  normalized: string;
  operatorName: string;
  error?: string;
} {
  let digits = normalizeDigits(raw);
  if (digits.startsWith('0098') && digits.length === 14) {
    digits = '0' + digits.slice(4);
  } else if (digits.startsWith('98') && digits.length === 12) {
    digits = '0' + digits.slice(2);
  } else if (digits.startsWith('9') && digits.length === 10) {
    digits = '0' + digits;
  }

  if (!/^09\d{9}$/.test(digits)) {
    return {
      valid: false,
      normalized: digits,
      operatorName: '',
      error: 'شماره موبایل باید ۱۱ رقم و با ۰۹ شروع شود (مثلاً 09123456789).',
    };
  }
  return {
    valid: true,
    normalized: digits,
    operatorName: detectIranianOperator(digits),
  };
}

function maskMobile(mobile: string): string {
  return `${mobile.slice(0, 4)}***${mobile.slice(-4)}`;
}

function maskNationalId(nationalId: string): string {
  return `${nationalId.slice(0, 3)}****${nationalId.slice(-3)}`;
}

const RUNTIME_PEPPER =
  process.env.SHAHKAR_HASH_PEPPER || crypto.randomBytes(32).toString('hex');

function hashNationalId(nationalId: string, uid: string): string {
  return crypto
    .createHmac('sha256', RUNTIME_PEPPER)
    .update(`${uid}:${nationalId}`)
    .digest('hex');
}

function buildTrackingCode(): string {
  const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const randPart = crypto.randomBytes(4).toString('hex').toUpperCase();
  return `SHK_${datePart}_${randPart}`;
}

function isSafeExternalHttpsUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '::1' ||
      host.startsWith('10.') ||
      host.startsWith('192.168.') ||
      host.startsWith('169.254.') ||
      /^172\.(1[6-9]|2\d|3[0-1])\./.test(host)
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

interface ShahkarCheckResult {
  matched: boolean;
  status: 'verified' | 'rejected';
  trackingCode: string;
  providerMode: 'mock_shahkar' | 'live_shahkar';
  responseCode: string;
  responseMessage: string;
  operatorName: string;
  maskedMobile: string;
  maskedNationalId: string;
  nationalIdHash: string;
  checkedAtIso: string;
}

// Built-in Mock Shahkar Engine (simulates Iran CRA / Shahkar mobile-to-national-ID ownership check)
async function executeMockShahkarCheck(
  uid: string,
  nationalId: string,
  mobile: string,
  operatorName: string,
): Promise<ShahkarCheckResult> {
  // Realistic network roundtrip latency (~500ms)
  await new Promise((resolve) => setTimeout(resolve, 500));

  const trackingCode = buildTrackingCode();
  const maskedMob = maskMobile(mobile);
  const maskedNid = maskNationalId(nationalId);
  const nidHash = hashNationalId(nationalId, uid);

  // Deterministic mismatch scenarios for comprehensive testing:
  // 1) Mobile ending in '0000' (e.g. 09120000000)
  // 2) Specific mismatch test national ID '0010000003' (valid mod-11 checksum)
  // 3) National ID starting with '9' paired with mobile ending in '9'
  const isDeterministicMismatch =
    mobile.endsWith('0000') ||
    nationalId === '0010000003' ||
    (nationalId.startsWith('9') && mobile.endsWith('9'));

  if (isDeterministicMismatch) {
    return {
      matched: false,
      status: 'rejected',
      trackingCode,
      providerMode: 'mock_shahkar',
      responseCode: 'SHAHKAR_422_MISMATCH',
      responseMessage:
        'مالکیت شماره موبایل واردشده با کد ملی ثبت‌شده در سامانه شاهکار تطابق ندارد. لطفاً سیم‌کارتی را وارد کنید که به نام خودتان ثبت شده است.',
      operatorName,
      maskedMobile: maskedMob,
      maskedNationalId: maskedNid,
      nationalIdHash: nidHash,
      checkedAtIso: new Date().toISOString(),
    };
  }

  return {
    matched: true,
    status: 'verified',
    trackingCode,
    providerMode: 'mock_shahkar',
    responseCode: 'SHAHKAR_200_MATCH',
    responseMessage:
      'تطابق مالکیت شماره موبایل با کد ملی در استعلام سامانه شاهکار با موفقیت تایید شد.',
    operatorName,
    maskedMobile: maskedMob,
    maskedNationalId: maskedNid,
    nationalIdHash: nidHash,
    checkedAtIso: new Date().toISOString(),
  };
}

// Optional Live Shahkar Proxy (activates only when SHAHKAR_API_URL & SHAHKAR_API_KEY are set in server env)
async function executeLiveShahkarCheck(
  uid: string,
  nationalId: string,
  mobile: string,
  operatorName: string,
): Promise<ShahkarCheckResult> {
  const apiUrl = (process.env.SHAHKAR_API_URL || '').trim();
  const apiKey = (process.env.SHAHKAR_API_KEY || '').trim();

  if (!isSafeExternalHttpsUrl(apiUrl)) {
    throw new Error('پیکربندی نشانی سرویس شاهکار نامعتبر است.');
  }

  const resp = await fetch(apiUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      nationalCode: nationalId,
      mobile,
    }),
  });

  const data = (await resp.json().catch(() => ({}))) as {
    matched?: boolean;
    isValid?: boolean;
    trackId?: string;
    message?: string;
  };
  const matched = Boolean(resp.ok && (data.matched === true || data.isValid === true));
  const rawTrack =
    typeof data.trackId === 'string' && /^[a-zA-Z0-9_\-]{6,64}$/.test(data.trackId)
      ? data.trackId
      : buildTrackingCode();

  return {
    matched,
    status: matched ? 'verified' : 'rejected',
    trackingCode: rawTrack,
    providerMode: 'live_shahkar',
    responseCode: matched ? 'SHAHKAR_200_MATCH' : 'SHAHKAR_422_MISMATCH',
    responseMessage: matched
      ? 'تطابق مالکیت شماره موبایل با کد ملی در سامانه شاهکار تایید شد.'
      : typeof data.message === 'string' && data.message.trim().length >= 5
        ? data.message.trim().slice(0, 280)
        : 'شماره موبایل واردشده با کد ملی تطابق ندارد.',
    operatorName,
    maskedMobile: maskMobile(mobile),
    maskedNationalId: maskNationalId(nationalId),
    nationalIdHash: hashNationalId(nationalId, uid),
    checkedAtIso: new Date().toISOString(),
  };
}

// --- Server-Side Gemini AI Client (AI Job & Service Matcher) ---
function createServerGeminiClient(): GoogleGenAI | null {
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

interface MatcherCandidateProject {
  id: string;
  title: string;
  category: string;
  description: string;
  skills: string[];
  budgetMin: number;
  budgetMax: number;
  deadlineDays: number;
}

interface MatcherCandidateService {
  id: string;
  title: string;
  category: string;
  summary: string;
  deliverables: string[];
  basicPrice: number;
  basicDays: number;
  rating: number;
}

interface MatcherHistoryEntry {
  title: string;
  category: string;
  role: string;
  status: string;
  skills?: string[];
}

interface MatcherRequestBody {
  userContext?: {
    isAuthenticated?: boolean;
    displayName?: string;
    accountRole?: string;
    headline?: string;
    primaryCategory?: string;
    skills?: string[];
    bio?: string;
    experienceYears?: number;
    personalitySummary?: string;
    previousProjects?: MatcherHistoryEntry[];
  };
  candidateProjects?: MatcherCandidateProject[];
  candidateServices?: MatcherCandidateService[];
}

function cleanStr(val: unknown, maxLen: number): string {
  if (typeof val !== 'string') return '';
  return val.replace(/[\r\n\t]+/g, ' ').trim().slice(0, maxLen);
}

function cleanStrArray(val: unknown, maxItems: number, maxLen: number): string[] {
  if (!Array.isArray(val)) return [];
  return val
    .map((item) => cleanStr(item, maxLen))
    .filter(Boolean)
    .slice(0, maxItems);
}

async function callGeminiWithRetry<T>(fn: () => Promise<T>, maxAttempts = 2): Promise<T> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      const status =
        typeof err === 'object' && err !== null && 'status' in err
          ? Number((err as { status?: unknown }).status)
          : 0;
      // Do not retry non-transient client/auth/quota errors
      if (status === 400 || status === 401 || status === 403 || status === 404 || status === 429) {
        throw err;
      }
      if (attempt < maxAttempts) {
        await new Promise((resolve) => setTimeout(resolve, 400 * attempt));
      }
    }
  }
  throw lastError;
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '128kb' }));

  // Public provider mode info (never leaks any keys or PII)
  app.get('/api/kyc/shahkar/info', (_req: Request, res: Response) => {
    const hasLiveConfig = Boolean(
      process.env.SHAHKAR_API_URL?.trim() && process.env.SHAHKAR_API_KEY?.trim(),
    );
    res.json({
      providerMode: hasLiveConfig ? 'live_shahkar' : 'mock_shahkar',
      serviceName: 'سامانه احراز هویت شاهکار (تطابق موبایل و کد ملی)',
    });
  });

  // Protected Shahkar Identity Verification Endpoint
  app.post('/api/kyc/shahkar/verify', async (req: Request, res: Response) => {
    try {
      const verifiedToken = await verifyFirebaseIdToken(req.headers.authorization);
      if (!verifiedToken || !verifiedToken.emailVerified) {
        res.status(401).json({
          error: 'برای انجام احراز هویت شاهکار باید با حساب کاربری تاییدشده وارد شوید.',
        });
        return;
      }

      const rate = checkRateLimit(verifiedToken.uid);
      if (!rate.allowed) {
        res.status(429).json({
          error: `تعداد درخواست‌های استعلام شما بیش از حد مجاز است. لطفاً ${rate.retryAfterSec} ثانیه دیگر تلاش کنید.`,
        });
        return;
      }

      const body = req.body as { nationalId?: unknown; mobileNumber?: unknown };
      if (typeof body?.nationalId !== 'string' || typeof body?.mobileNumber !== 'string') {
        res.status(400).json({
          error: 'کد ملی و شماره موبایل باید به‌صورت متن معتبر ارسال شوند.',
        });
        return;
      }

      const nidCheck = validateIranianNationalId(body.nationalId);
      if (!nidCheck.valid) {
        res.status(400).json({ error: nidCheck.error });
        return;
      }

      const mobileCheck = validateIranianMobile(body.mobileNumber);
      if (!mobileCheck.valid) {
        res.status(400).json({ error: mobileCheck.error });
        return;
      }

      const hasLiveConfig = Boolean(
        process.env.SHAHKAR_API_URL?.trim() && process.env.SHAHKAR_API_KEY?.trim(),
      );

      const result = hasLiveConfig
        ? await executeLiveShahkarCheck(
            verifiedToken.uid,
            nidCheck.normalized,
            mobileCheck.normalized,
            mobileCheck.operatorName,
          )
        : await executeMockShahkarCheck(
            verifiedToken.uid,
            nidCheck.normalized,
            mobileCheck.normalized,
            mobileCheck.operatorName,
          );

      res.status(200).json(result);
    } catch (err) {
      console.error(
        'Shahkar verification error:',
        err instanceof Error ? err.message : 'Unknown error',
      );
      res.status(502).json({
        error: 'ارتباط با سرویس استعلام شاهکار با خطا مواجه شد. لطفاً مجدداً تلاش کنید.',
      });
    }
  });

  // Server-Side AI Job & Service Matcher Endpoint (powered by Gemini 4 Hydrogen)
  app.post('/api/ai/job-matcher', async (req: Request, res: Response) => {
    try {
      const ai = createServerGeminiClient();
      if (!ai) {
        res.status(503).json({
          error:
            'کلید API سرویس هوش مصنوعی در تنظیمات سرور پیکربندی نشده است. لطفاً در بخش Settings > Secrets کلید GEMINI_API_KEY را بررسی کنید.',
        });
        return;
      }

      // Optional auth verification for per-user rate-limiting (guests are also supported cleanly)
      const verifiedToken = await verifyFirebaseIdToken(req.headers.authorization).catch(() => null);
      const clientKey = verifiedToken?.uid
        ? `ai_match_u_${verifiedToken.uid}`
        : `ai_match_ip_${req.ip || 'anon'}`;
      const rate = checkRateLimit(clientKey);
      if (!rate.allowed) {
        res.status(429).json({
          error: `تعداد درخواست‌های تحلیل هوشمند شما به سقف مجاز رسید. لطفاً ${rate.retryAfterSec} ثانیه دیگر دوباره تلاش کنید.`,
        });
        return;
      }

      const body = (req.body || {}) as MatcherRequestBody;
      const rawProjects = Array.isArray(body.candidateProjects) ? body.candidateProjects : [];
      const rawServices = Array.isArray(body.candidateServices) ? body.candidateServices : [];

      const candidateProjects = rawProjects
        .filter((p) => p && typeof p.id === 'string' && p.id.trim().length > 0)
        .slice(0, 24)
        .map((p) => ({
          id: cleanStr(p.id, 80),
          title: cleanStr(p.title, 140),
          category: cleanStr(p.category, 40),
          description: cleanStr(p.description, 320),
          skills: cleanStrArray(p.skills, 8, 50),
          budgetMin: Number(p.budgetMin) || 0,
          budgetMax: Number(p.budgetMax) || 0,
          deadlineDays: Number(p.deadlineDays) || 7,
        }));

      const candidateServices = rawServices
        .filter((s) => s && typeof s.id === 'string' && s.id.trim().length > 0)
        .slice(0, 24)
        .map((s) => ({
          id: cleanStr(s.id, 80),
          title: cleanStr(s.title, 140),
          category: cleanStr(s.category, 40),
          summary: cleanStr(s.summary, 240),
          deliverables: cleanStrArray(s.deliverables, 6, 60),
          basicPrice: Number(s.basicPrice) || 0,
          basicDays: Number(s.basicDays) || 3,
          rating: Number(s.rating) || 5,
        }));

      if (candidateProjects.length === 0 && candidateServices.length === 0) {
        res.status(400).json({
          error: 'هیچ پروژه یا بسته خدماتی برای تحلیل و پیشنهاد وجود ندارد.',
        });
        return;
      }

      const ctx = body.userContext || {};
      const userSkills = cleanStrArray(ctx.skills, 18, 60);
      const previousProjects = (Array.isArray(ctx.previousProjects) ? ctx.previousProjects : [])
        .slice(0, 12)
        .map((item) => ({
          title: cleanStr(item?.title, 120),
          category: cleanStr(item?.category, 40),
          role: cleanStr(item?.role, 30),
          status: cleanStr(item?.status, 30),
          skills: cleanStrArray(item?.skills, 6, 40),
        }))
        .filter((item) => item.title.length > 0);

      const userProfilePayload = {
        isAuthenticated: Boolean(ctx.isAuthenticated),
        displayName: cleanStr(ctx.displayName, 80),
        accountRole: cleanStr(ctx.accountRole, 30) || 'both',
        headline: cleanStr(ctx.headline, 120),
        primaryCategory: cleanStr(ctx.primaryCategory, 40),
        skills: userSkills,
        bio: cleanStr(ctx.bio, 400),
        experienceYears: Number(ctx.experienceYears) || 0,
        personalitySummary: cleanStr(ctx.personalitySummary, 220),
        previousProjects,
      };

      const prompt = [
        'پروفایل کاربر و سابقه پروژه‌ها:',
        JSON.stringify(userProfilePayload),
        '',
        'فهرست پروژه‌های باز موجود (candidateProjects):',
        JSON.stringify(candidateProjects),
        '',
        'فهرست بسته‌های خدماتی شاپ (candidateServices):',
        JSON.stringify(candidateServices),
        '',
        'وظیفه:',
        '۱) بر اساس مهارت‌ها، عنوان تخصصی، تیپ کاری و سابقه پروژه‌های قبلی کاربر، حداکثر ۳ مورد از مرتبط‌ترین پروژه‌ها را از candidateProjects انتخاب و رتبه‌بندی کن.',
        '۲) حداکثر ۳ مورد از مرتبط‌ترین بسته‌های خدماتی را از candidateServices انتخاب کن (برای کارفرما بسته‌هایی که مکمل نیاز پروژه‌های قبلی اوست و برای فریلنسر بسته‌هایی که هم‌راستا یا مکمل مسیر تخصصی اوست).',
        '۳) فقط شناسه‌های دقیق موجود در لیست‌های ورودی را برگردان و هیچ شناسه ساختگی تولید نکن.',
        '۴) تمامی متن‌ها به زبان فارسی روان، دقیق، تخصصی و کوتاه باشند.',
      ].join('\n');

      const response = await callGeminiWithRetry(() =>
        ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: prompt,
          config: {
            systemInstruction:
              'تو موتور هوشمند تطبیق پروژه و خدمات در بازارکار فریلنسری پروژه‌لینکس (prozhalinx.ir) هستی. با تحلیل دقیق مهارت‌ها و تاریخچه پروژه‌های قبلی کاربر، مرتبط‌ترین پروژه‌های جدید و بسته‌های خدماتی را با امتیاز تطابق واقعی و دلیل مشخص به فارسی پیشنهاد بده. خروجی باید دقیقاً مطابق اسکیمای JSON باشد.',
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                profileSummary: {
                  type: Type.STRING,
                  description:
                    'خلاصه ۱ تا ۲ جمله‌ای فارسی درباره الگوی مهارت‌ها و سابقه کاربر و جهت پیشنهادهای انتخاب‌شده.',
                },
                matchedSkillsFocus: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                  description: 'حداکثر ۴ مهارت یا حوزه کلیدی استخراج‌شده از پروفایل و تاریخچه کاربر.',
                },
                projectMatches: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      id: {
                        type: Type.STRING,
                        description: 'شناسه دقیق پروژه از فهرست candidateProjects',
                      },
                      matchScore: {
                        type: Type.INTEGER,
                        description: 'درصد تطابق بین ۵۵ تا ۹۹',
                      },
                      reason: {
                        type: Type.STRING,
                        description:
                          'دلیل مشخص و کوتاه به فارسی (حداکثر ۲ جمله) درباره ارتباط پروژه با مهارت‌ها یا سابقه پروژه‌های کاربر.',
                      },
                      alignedSkills: {
                        type: Type.ARRAY,
                        items: { type: Type.STRING },
                        description: 'حداکثر ۳ مهارت یا محور همسو',
                      },
                    },
                    required: ['id', 'matchScore', 'reason', 'alignedSkills'],
                  },
                },
                serviceMatches: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      id: {
                        type: Type.STRING,
                        description: 'شناسه دقیق بسته خدماتی از فهرست candidateServices',
                      },
                      matchScore: {
                        type: Type.INTEGER,
                        description: 'درصد تطابق بین ۵۵ تا ۹۹',
                      },
                      reason: {
                        type: Type.STRING,
                        description:
                          'دلیل مشخص و کوتاه به فارسی (حداکثر ۲ جمله) درباره تناسب این بسته خدماتی با مسیر یا نیاز کاربر.',
                      },
                      alignedSkills: {
                        type: Type.ARRAY,
                        items: { type: Type.STRING },
                        description: 'حداکثر ۳ محور مرتبط',
                      },
                    },
                    required: ['id', 'matchScore', 'reason', 'alignedSkills'],
                  },
                },
              },
              required: [
                'profileSummary',
                'matchedSkillsFocus',
                'projectMatches',
                'serviceMatches',
              ],
            },
          },
        }),
      );

      const rawText = (response.text ?? '').trim();
      if (!rawText) {
        res.status(502).json({
          error: 'پاسخ معتبری از مدل هوش مصنوعی دریافت نشد. لطفاً دوباره تلاش کنید.',
        });
        return;
      }

      const parsed = JSON.parse(rawText) as {
        profileSummary?: unknown;
        matchedSkillsFocus?: unknown;
        projectMatches?: unknown[];
        serviceMatches?: unknown[];
      };

      const validProjectIds = new Set(candidateProjects.map((p) => p.id));
      const validServiceIds = new Set(candidateServices.map((s) => s.id));

      const seenProj = new Set<string>();
      const projectMatches = (Array.isArray(parsed.projectMatches) ? parsed.projectMatches : [])
        .map((item) => {
          const rec = item as Record<string, unknown>;
          const id = cleanStr(rec?.id, 80);
          if (!validProjectIds.has(id) || seenProj.has(id)) return null;
          seenProj.add(id);
          return {
            id,
            matchScore: Math.max(50, Math.min(99, Math.round(Number(rec?.matchScore) || 75))),
            reason: cleanStr(rec?.reason, 320),
            alignedSkills: cleanStrArray(rec?.alignedSkills, 3, 50),
          };
        })
        .filter((x): x is NonNullable<typeof x> => Boolean(x))
        .sort((a, b) => b.matchScore - a.matchScore)
        .slice(0, 3);

      const seenSvc = new Set<string>();
      const serviceMatches = (Array.isArray(parsed.serviceMatches) ? parsed.serviceMatches : [])
        .map((item) => {
          const rec = item as Record<string, unknown>;
          const id = cleanStr(rec?.id, 80);
          if (!validServiceIds.has(id) || seenSvc.has(id)) return null;
          seenSvc.add(id);
          return {
            id,
            matchScore: Math.max(50, Math.min(99, Math.round(Number(rec?.matchScore) || 75))),
            reason: cleanStr(rec?.reason, 320),
            alignedSkills: cleanStrArray(rec?.alignedSkills, 3, 50),
          };
        })
        .filter((x): x is NonNullable<typeof x> => Boolean(x))
        .sort((a, b) => b.matchScore - a.matchScore)
        .slice(0, 3);

      res.status(200).json({
        profileSummary: cleanStr(parsed.profileSummary, 360),
        matchedSkillsFocus: cleanStrArray(parsed.matchedSkillsFocus, 4, 50),
        projectMatches,
        serviceMatches,
        generatedAtIso: new Date().toISOString(),
      });
    } catch (err) {
      const status =
        typeof err === 'object' && err !== null && 'status' in err
          ? Number((err as { status?: unknown }).status)
          : 502;
      const errMsg = err instanceof Error ? err.message : 'Unknown Gemini API error';
      console.error('AI Job Matcher error:', errMsg);

      if (status === 400 || status === 401 || status === 403) {
        res.status(status).json({
          error:
            'کلید دسترسی سرویس هوش مصنوعی نامعتبر یا فاقد مجوز است. لطفاً کلید GEMINI_API_KEY را در بخش Settings > Secrets بررسی کنید.',
        });
        return;
      }
      if (status === 429) {
        res.status(429).json({
          error:
            'سهمیه فراخوانی سرویس هوش مصنوعی تکمیل شده است. دقایقی دیگر تلاش کنید یا کلید دارای اعتبار را در Settings > Secrets تنظیم نمایید.',
        });
        return;
      }
      res.status(502).json({
        error: 'در تحلیل هوشمند پروژه‌ها و خدمات خطایی رخ داد. لطفاً مجدداً تلاش کنید.',
      });
    }
  });

  if (!IS_PRODUCTION) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('/{*path}', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Prozhalinx server listening on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
