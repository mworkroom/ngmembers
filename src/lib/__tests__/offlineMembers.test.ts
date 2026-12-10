import assert from "node:assert/strict";
import test from "node:test";
import { fakeMemberRow } from "../../test-fixtures/members";
import { buildRelationIndex } from "../../utils/relations";
import { memberFromRow } from "../memberMapper";
import {
  OFFLINE_MEMBERS_KEY,
  OFFLINE_MEMBERS_TTL_MS,
  readOfflineMembers,
  writeOfflineMembers
} from "../offlineMembers";

const authKey = "test-auth-session";

test("offline directory persists a narrow lookup, tied to its authenticated account", (t) => {
  const items = new Map<string, string>();
  const originalWindow = Object.getOwnPropertyDescriptor(globalThis, "window");
  Object.defineProperty(globalThis, "window", {
    configurable: true,
    value: { localStorage: {
      getItem: (key: string) => items.get(key) ?? null,
      setItem: (key: string, value: string) => items.set(key, value),
      removeItem: (key: string) => items.delete(key)
    } }
  });
  t.after(() => {
    if (originalWindow) Object.defineProperty(globalThis, "window", originalWindow);
    else Reflect.deleteProperty(globalThis, "window");
  });

  const anchor = fakeMemberRow(1, { is_anchor_member: true });
  const sponsor = fakeMemberRow(2, { affiliation_id: anchor.id });
  const hidden = fakeMemberRow(3, { is_hidden: true });
  const member = fakeMemberRow(4, {
    affiliation_id: sponsor.id,
    phone: "offline-test-phone",
    cpf: "offline-test-cpf",
    notes: "offline-test-memo",
    birth_date: "2000-01-01"
  });
  const unlinked = fakeMemberRow(5, { sponsor_name_raw: "미연결 스폰서" });
  const members = [anchor, sponsor, hidden, member, unlinked].map(memberFromRow);
  const relations = buildRelationIndex(members);
  const setOwner = (id: string) => items.set(authKey, JSON.stringify({ user: { id } }));

  setOwner("first-admin");
  writeOfflineMembers(authKey, "second-admin", members, relations);
  assert.equal(items.has(OFFLINE_MEMBERS_KEY), false);
  writeOfflineMembers(authKey, "first-admin", members, relations);
  const snapshot = readOfflineMembers(authKey);
  assert.ok(snapshot);
  assert.deepEqual(snapshot.members.map(({ id }) => id), [anchor.id, sponsor.id, member.id, unlinked.id]);
  assert.deepEqual(snapshot.members.find(({ id }) => id === member.id), {
    id: member.id,
    memberNumber: member.member_number,
    name: member.name,
    nickname: member.nickname,
    sponsor: sponsor.nickname,
    line: anchor.nickname
  });
  assert.equal(snapshot.members.find(({ id }) => id === unlinked.id)?.sponsor, "미연결 스폰서");
  for (const excluded of ["offline-test-phone", "offline-test-cpf", "offline-test-memo", "2000-01-01"]) {
    assert.equal(items.get(OFFLINE_MEMBERS_KEY)?.includes(excluded), false);
  }

  setOwner("second-admin");
  assert.equal(readOfflineMembers(authKey), null);
  assert.equal(items.has(OFFLINE_MEMBERS_KEY), false);
  writeOfflineMembers(authKey, "second-admin", members, relations);
  assert.equal(readOfflineMembers(authKey)?.ownerId, "second-admin");

  items.set(OFFLINE_MEMBERS_KEY, JSON.stringify({ ...snapshot,
    ownerId: "second-admin", savedAt: Date.now() - OFFLINE_MEMBERS_TTL_MS }));
  assert.equal(readOfflineMembers(authKey), null);
  assert.equal(items.has(OFFLINE_MEMBERS_KEY), false);

  writeOfflineMembers(authKey, "second-admin", members, relations);
  items.delete(authKey);
  assert.equal(readOfflineMembers(authKey), null);
  assert.equal(items.has(OFFLINE_MEMBERS_KEY), false);
});
