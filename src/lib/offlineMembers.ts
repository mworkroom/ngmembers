import type { MemberRecord, RelationIndex } from "../types";
import { displayName } from "../utils/formatters";
import { getAnchorPath } from "../utils/relations";

export const OFFLINE_MEMBERS_KEY = "ngmembers-offline-directory-v1";
export const OFFLINE_MEMBERS_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export interface OfflineMember {
  id: string;
  memberNumber: string;
  name: string;
  nickname: string;
  sponsor: string;
  line: string;
}

interface OfflineMemberSnapshot {
  ownerId: string;
  savedAt: number;
  members: OfflineMember[];
}

export function writeOfflineMembers(
  authKey: string | null,
  ownerId: string,
  members: MemberRecord[],
  relations: RelationIndex
): void {
  const directory = members.filter((member) => !member.isHidden).map((member) => {
    const sponsorId = relations.resolvedAffiliationById.get(member.id);
    const sponsor = sponsorId ? relations.memberById.get(sponsorId) : undefined;
    const anchors = getAnchorPath(member.id, relations).filter((anchor) => !anchor.isHidden);
    const showLine = anchors.length > 1 || (anchors.length === 1 && anchors[0].id !== sponsorId);

    return {
      id: member.id,
      memberNumber: member.memberNumber,
      name: member.name,
      nickname: member.nickname,
      sponsor: sponsor
        ? (sponsor.isHidden ? "" : sponsor.nickname || displayName(sponsor))
        : member.sponsorNameRaw,
      line: showLine ? anchors.map((anchor) => anchor.nickname || displayName(anchor)).join(" › ") : ""
    } satisfies OfflineMember;
  });

  try {
    if (readStoredUserId(authKey) !== ownerId) return;
    window.localStorage.setItem(OFFLINE_MEMBERS_KEY, JSON.stringify({
      ownerId,
      savedAt: Date.now(),
      members: directory
    } satisfies OfflineMemberSnapshot));
  } catch {
    // A full or disabled browser store must leave the online screen usable.
  }
}

export function readOfflineMembers(authKey: string | null): OfflineMemberSnapshot | null {
  if (!authKey) return null;
  try {
    const snapshot = JSON.parse(window.localStorage.getItem(OFFLINE_MEMBERS_KEY) ?? "null");
    if (!snapshot) return null;

    // The local login only identifies whose previously authorized copy this is.
    const age = Date.now() - snapshot.savedAt;
    if (
      typeof snapshot.ownerId !== "string" || snapshot.ownerId !== readStoredUserId(authKey) ||
      !Number.isFinite(snapshot.savedAt) || age < 0 || age >= OFFLINE_MEMBERS_TTL_MS ||
      !Array.isArray(snapshot.members) || !snapshot.members.every(isOfflineMember)
    ) {
      clearOfflineMembers();
      return null;
    }
    return snapshot as OfflineMemberSnapshot;
  } catch {
    clearOfflineMembers();
    return null;
  }
}

export function clearOfflineMembers(): void {
  try {
    window.localStorage.removeItem(OFFLINE_MEMBERS_KEY);
  } catch {
    // Storage can be unavailable even while the app is open.
  }
}

function readStoredUserId(authKey: string | null): string | null {
  if (!authKey) return null;
  const login = JSON.parse(window.localStorage.getItem(authKey) ?? "null");
  return typeof login?.user?.id === "string" ? login.user.id : null;
}

function isOfflineMember(value: unknown): value is OfflineMember {
  if (!value || typeof value !== "object") return false;
  const member = value as Record<string, unknown>;
  return Object.keys(member).length === 6 &&
    typeof member.id === "string" &&
    typeof member.memberNumber === "string" &&
    typeof member.name === "string" &&
    typeof member.nickname === "string" &&
    typeof member.sponsor === "string" &&
    typeof member.line === "string";
}
