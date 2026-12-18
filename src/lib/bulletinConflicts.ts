import {
  TRUST_LEVEL_LABELS,
  TRUST_LEVEL_RANK,
  type Bulletin,
  type BulletinConflict,
} from '../types/bulletin';

type Stance = 'positive' | 'negative' | 'neutral';

const NEGATED_POSITIVE_RE =
  /\b(not\s+(open|safe|passable|clear|drinkable|potable|operating|available)|no\s+longer\s+(open|safe|passable))\b/i;

const NEGATIVE_RE =
  /\b(closed|shut|impassable|collapsed|blocked|unsafe|evacuate|contaminated|boil|do not drink|outage|suspended|flooded|submerged|damaged|full|warning)\b/i;

const POSITIVE_RE =
  /\b(open|reopened|passable|clear|safe|drinkable|potable|operating|restored|available|normal|cleared|accessible)\b/i;

function normalizeKey(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, ' ');
}

/**
 * Classifies a bulletin's operational stance using simple keyword rules.
 */
export function detectStance(bulletin: Pick<Bulletin, 'title' | 'body'>): Stance {
  const text = `${bulletin.title} ${bulletin.body}`;
  if (NEGATED_POSITIVE_RE.test(text) || NEGATIVE_RE.test(text)) {
    // If both positive and negative words appear, treat explicit negative warnings as dominant
    // unless it clearly says "now open" without negative terms.
    if (NEGATIVE_RE.test(text) && !/\b(now open|reopened|declared safe)\b/i.test(text)) {
      return 'negative';
    }
    if (NEGATED_POSITIVE_RE.test(text)) {
      return 'negative';
    }
  }
  if (POSITIVE_RE.test(text)) {
    return 'positive';
  }
  if (NEGATIVE_RE.test(text)) {
    return 'negative';
  }
  return 'neutral';
}

/**
 * Sorts bulletins by trust authority first (Official > Verified > Unverified),
 * then by recency (newest first).
 */
export function sortBulletins(bulletins: Bulletin[]): Bulletin[] {
  return [...bulletins].sort((a, b) => {
    const rankDiff = TRUST_LEVEL_RANK[b.trust_level] - TRUST_LEVEL_RANK[a.trust_level];
    if (rankDiff !== 0) return rankDiff;
    return b.created_at.localeCompare(a.created_at);
  });
}

function formatShortTime(iso: string): string {
  try {
    return new Date(iso).toLocaleTimeString(undefined, {
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

function pickRecommended(a: Bulletin, b: Bulletin): {
  recommended: Bulletin;
  other: Bulletin;
  reason: string;
} {
  const rankA = TRUST_LEVEL_RANK[a.trust_level];
  const rankB = TRUST_LEVEL_RANK[b.trust_level];

  if (rankA !== rankB) {
    const recommended = rankA > rankB ? a : b;
    const other = rankA > rankB ? b : a;
    return {
      recommended,
      other,
      reason: `Follow ${recommended.source} (${TRUST_LEVEL_LABELS[recommended.trust_level]}) over ${other.source} (${TRUST_LEVEL_LABELS[other.trust_level]}) — higher source authority.`,
    };
  }

  const timeA = Date.parse(a.created_at) || 0;
  const timeB = Date.parse(b.created_at) || 0;
  const recommended = timeA >= timeB ? a : b;
  const other = timeA >= timeB ? b : a;
  return {
    recommended,
    other,
    reason: `Follow ${recommended.source} (${formatShortTime(recommended.created_at)}) over ${other.source} (${formatShortTime(other.created_at)}) — same trust level, more recent update.`,
  };
}

/**
 * Rule-based conflict detector: finds pairs with matching topic + area
 * whose stances directly contradict (positive vs negative).
 */
export function detectBulletinConflicts(bulletins: Bulletin[]): BulletinConflict[] {
  const groups = new Map<string, Bulletin[]>();

  for (const item of bulletins) {
    const topic = normalizeKey(item.topic);
    const area = normalizeKey(item.area);
    if (!topic || !area) continue;
    const key = `${topic}::${area}`;
    const bucket = groups.get(key) ?? [];
    bucket.push(item);
    groups.set(key, bucket);
  }

  const conflicts: BulletinConflict[] = [];

  for (const [key, group] of groups.entries()) {
    if (group.length < 2) continue;

    // Sort newest first inside each group so the most relevant pair surfaces first
    const ordered = sortBulletins(group);
    const positives = ordered.filter((b) => detectStance(b) === 'positive');
    const negatives = ordered.filter((b) => detectStance(b) === 'negative');

    if (positives.length === 0 || negatives.length === 0) continue;

    // Pair the top positive and top negative bulletin for this topic+area
    const first = positives[0];
    const second = negatives[0];
    const { recommended, reason } = pickRecommended(first, second);

    conflicts.push({
      id: `conflict:${key}:${first.id}:${second.id}`,
      topic: first.topic,
      area: first.area,
      first,
      second,
      recommended,
      reason,
    });
  }

  return conflicts;
}

/**
 * Generates a realistic contradicting bulletin against the current bulletin list
 * so the user/judge can demonstrate live conflict detection with one click.
 */
export function buildInjectedConflictBulletin(
  existing: Bulletin[],
  createId: () => string,
): Omit<Bulletin, 'id'> & { id: string } {
  const nowIso = new Date().toISOString();

  // Look for a clear positive or negative bulletin that does NOT yet have a conflict
  const existingConflicts = new Set(
    detectBulletinConflicts(existing).map(
      (c) => `${normalizeKey(c.topic)}::${normalizeKey(c.area)}`,
    ),
  );

  const target = existing.find((b) => {
    const key = `${normalizeKey(b.topic)}::${normalizeKey(b.area)}`;
    const stance = detectStance(b);
    return !existingConflicts.has(key) && (stance === 'positive' || stance === 'negative');
  });

  if (target) {
    const targetStance = detectStance(target);
    const oppositeIsNegative = targetStance === 'positive';
    return {
      id: createId(),
      title: oppositeIsNegative
        ? `${target.area}: ${target.topic.replace(/_/g, ' ')} Reported Closed / Unsafe`
        : `${target.area}: ${target.topic.replace(/_/g, ' ')} Reported Open & Safe`,
      body: oppositeIsNegative
        ? `Unverified forward claims ${target.area} is now closed and unsafe despite earlier ${target.source} guidance.`
        : `Unverified social post claims ${target.area} is now open and safe for regular travel.`,
      source: 'Unverified social forward',
      trust_level: 'unverified',
      topic: target.topic,
      area: target.area,
      created_at: nowIso,
    };
  }

  // Fallback if all existing topics already conflict or list is empty
  return {
    id: createId(),
    title: 'East Relief Shelter Closed — Gate Locked',
    body: 'Rumors circulating in messaging groups claim East Relief Shelter is closed and turning people away.',
    source: 'Unverified social forward',
    trust_level: 'unverified',
    topic: 'shelter_status',
    area: 'East Relief Shelter',
    created_at: nowIso,
  };
}
