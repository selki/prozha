import type { User } from 'firebase/auth';

export interface AiMatcherHistoryEntry {
  title: string;
  category: string;
  role: 'freelancer' | 'employer' | 'buyer' | 'seller' | 'bookmarked';
  status: string;
  skills?: string[];
}

export interface AiMatcherCandidateProject {
  id: string;
  title: string;
  category: string;
  description: string;
  skills: string[];
  budgetMin: number;
  budgetMax: number;
  deadlineDays: number;
}

export interface AiMatcherCandidateService {
  id: string;
  title: string;
  category: string;
  summary: string;
  deliverables: string[];
  basicPrice: number;
  basicDays: number;
  rating: number;
}

export interface AiMatcherRequestPayload {
  userContext: {
    isAuthenticated: boolean;
    displayName?: string;
    accountRole?: string;
    headline?: string;
    primaryCategory?: string;
    skills: string[];
    bio?: string;
    experienceYears?: number;
    personalitySummary?: string;
    previousProjects: AiMatcherHistoryEntry[];
  };
  candidateProjects: AiMatcherCandidateProject[];
  candidateServices: AiMatcherCandidateService[];
}

export interface AiProjectMatch {
  id: string;
  matchScore: number;
  reason: string;
  alignedSkills: string[];
}

export interface AiServiceMatch {
  id: string;
  matchScore: number;
  reason: string;
  alignedSkills: string[];
}

export interface AiMatcherResponse {
  profileSummary: string;
  matchedSkillsFocus: string[];
  projectMatches: AiProjectMatch[];
  serviceMatches: AiServiceMatch[];
  generatedAtIso: string;
}

const sessionMatchCache = new Map<string, AiMatcherResponse>();

export function getCachedAiMatch(fingerprint: string): AiMatcherResponse | null {
  return sessionMatchCache.get(fingerprint) || null;
}

export function clearCachedAiMatch(fingerprint: string): void {
  sessionMatchCache.delete(fingerprint);
}

export async function requestAiJobMatches(
  payload: AiMatcherRequestPayload,
  fingerprint: string,
  user: User | null,
  forceRefresh = false,
): Promise<AiMatcherResponse> {
  if (!forceRefresh) {
    const cached = sessionMatchCache.get(fingerprint);
    if (cached) return cached;
  }

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };

  if (user) {
    try {
      const token = await user.getIdToken();
      if (token) {
        headers.Authorization = `Bearer ${token}`;
      }
    } catch {
      // Proceed cleanly even if token refresh temporarily fails
    }
  }

  const response = await fetch('/api/ai/job-matcher', {
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
  });

  const data = (await response.json().catch(() => ({}))) as Partial<AiMatcherResponse> & {
    error?: string;
  };

  if (!response.ok) {
    throw new Error(
      data.error || 'امکان دریافت پیشنهادهای هوشمند در این لحظه وجود ندارد. لطفاً دوباره تلاش کنید.',
    );
  }

  const result: AiMatcherResponse = {
    profileSummary: data.profileSummary || '',
    matchedSkillsFocus: Array.isArray(data.matchedSkillsFocus) ? data.matchedSkillsFocus : [],
    projectMatches: Array.isArray(data.projectMatches) ? data.projectMatches : [],
    serviceMatches: Array.isArray(data.serviceMatches) ? data.serviceMatches : [],
    generatedAtIso: data.generatedAtIso || new Date().toISOString(),
  };

  sessionMatchCache.set(fingerprint, result);
  return result;
}
