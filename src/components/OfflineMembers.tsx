import { useCallback, useEffect, useMemo, useState } from "react";
import { labels } from "../content/labels";
import { OFFLINE_MEMBERS_KEY, OFFLINE_MEMBERS_TTL_MS, readOfflineMembers } from "../lib/offlineMembers";
import { authStorageKey } from "../lib/supabase";
import { compareMemberNumbers, normalizeSearch } from "../utils/formatters";
import { getSearchRank, isExactMemberNumberMatch } from "../utils/memberSearch";
import { ChevronIcon } from "./Icons";
import { SearchBar } from "./SearchBar";

const searchFields = "이름·닉네임·회원번호";
const updateDate = new Intl.DateTimeFormat("ko-KR", { dateStyle: "long", timeStyle: "short" });

export function OfflineMembers({ onRetry }: { onRetry?: () => void }) {
  const [snapshot, setSnapshot] = useState<ReturnType<typeof readOfflineMembers> | undefined>();
  const [query, setQuery] = useState("");
  const refreshSnapshot = useCallback(() => setSnapshot(readOfflineMembers(authStorageKey)), []);

  useEffect(() => {
    refreshSnapshot();
    const handleStorage = (event: StorageEvent) => {
      if (event.key === null || event.key === OFFLINE_MEMBERS_KEY || event.key === authStorageKey) {
        refreshSnapshot();
      }
    };
    window.addEventListener("storage", handleStorage);
    document.addEventListener("visibilitychange", refreshSnapshot);
    return () => {
      window.removeEventListener("storage", handleStorage);
      document.removeEventListener("visibilitychange", refreshSnapshot);
    };
  }, [refreshSnapshot]);

  const savedAt = snapshot?.savedAt;
  useEffect(() => {
    if (savedAt === undefined) return;
    const expiration = window.setTimeout(refreshSnapshot, Math.max(0, savedAt + OFFLINE_MEMBERS_TTL_MS - Date.now()));
    return () => window.clearTimeout(expiration);
  }, [refreshSnapshot, savedAt]);

  const normalizedQuery = normalizeSearch(query);
  const results = useMemo(() => {
    if (!snapshot || !normalizedQuery) return [];
    return snapshot.members
      .map((member) => ({ member, rank: getSearchRank(member, query, normalizedQuery) }))
      .filter(({ rank }) => rank < 99)
      .sort((a, b) => a.rank - b.rank || compareMemberNumbers(a.member.memberNumber, b.member.memberNumber))
      .map(({ member }) => member);
  }, [normalizedQuery, query, snapshot]);

  return (
    <main className="app-shell offline-directory">
      <h1>{labels.app.title}</h1>
      <div className="data-error-banner offline-notice">
        <div>
          <strong>인터넷 연결 없이 보는 중</strong>
          {snapshot ? <span>마지막 갱신 {updateDate.format(snapshot.savedAt)}</span> : null}
        </div>
        {onRetry ? <button type="button" onClick={onRetry}>연결 다시 확인</button> : null}
      </div>
      {snapshot === undefined ? null : snapshot ? (
        <>
          <SearchBar value={query} onChange={setQuery} placeholder={searchFields} />
          {!normalizedQuery ? (
            <p className="offline-search-hint">찾을 회원의 이름, 닉네임 또는 회원번호를 입력해주세요.</p>
          ) : results.length === 0 ? (
            <p className="offline-search-hint" role="status">검색 결과가 없습니다. 검색어를 다시 확인해주세요.</p>
          ) : (
            <section className="member-list" aria-label="검색 결과">
              {results.map((member) => (
                <details
                  className="member-card offline-member"
                  key={member.id}
                  open={results.length === 1 && isExactMemberNumberMatch(member, normalizedQuery)}
                >
                  <summary className="member-summary">
                    <span className="member-summary-copy">
                      <strong className="member-summary-name">{member.name || member.nickname || "이름 미확인"}</strong>
                      <span className="member-summary-meta">
                        {member.name && member.nickname ? <span>{member.nickname}</span> : null}
                        {member.memberNumber ? <span className="member-summary-number">{member.memberNumber}</span> : null}
                      </span>
                    </span>
                    <ChevronIcon className="member-chevron" />
                  </summary>
                  <dl className="member-details offline-affiliation">
                    <div className="relationship-block">
                      <dt className="relationship-label">스폰서</dt>
                      <dd className="relationship-value">{member.sponsor || "확인된 스폰서 없음"}</dd>
                    </div>
                    {member.line ? (
                      <div className="relationship-block">
                        <dt className="relationship-label">라인</dt>
                        <dd className="relationship-value">{member.line}</dd>
                      </div>
                    ) : null}
                  </dl>
                </details>
              ))}
            </section>
          )}
        </>
      ) : (
        <section className="member-data-state">
          <strong>휴대폰에 저장된 회원 목록이 없습니다.</strong>
          <span>인터넷에 연결한 뒤 회원 앱을 열어주세요.</span>
        </section>
      )}
    </main>
  );
}
