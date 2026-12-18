export type TrustLevel = 'official' | 'verified' | 'unverified';

export interface Bulletin {
  id: string;
  title: string;
  body: string;
  source: string;
  trust_level: TrustLevel;
  topic: string;
  area: string;
  created_at: string;
}

export interface BulletinConflict {
  id: string;
  topic: string;
  area: string;
  first: Bulletin;
  second: Bulletin;
  recommended: Bulletin;
  reason: string;
}

export const TRUST_LEVEL_LABELS: Record<TrustLevel, string> = {
  official: 'Official',
  verified: 'Verified',
  unverified: 'Unverified',
};

export const TRUST_LEVEL_RANK: Record<TrustLevel, number> = {
  official: 3,
  verified: 2,
  unverified: 1,
};
