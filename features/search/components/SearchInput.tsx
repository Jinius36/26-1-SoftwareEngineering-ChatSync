"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { SearchResult } from "../schema";

interface Props {
  workspaceSlug: string;
  initialQuery: string;
  initialResults: SearchResult[];
}

/** 채널 타입별 아이콘 */
function channelPrefix(type: string) {
  if (type === "dm") return "@";
  if (type === "private") return "🔒";
  return "#";
}

/** 메시지 본문 미리보기: 최대 120자 */
function preview(text: string) {
  return text.length > 120 ? text.slice(0, 120) + "…" : text;
}

/** 날짜 포맷 */
function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString("ko-KR", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function SearchInput({ workspaceSlug, initialQuery, initialResults }: Props) {
  const router = useRouter();
  const [query, setQuery] = useState(initialQuery);
  const [isPending, startTransition] = useTransition();

  function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    if (!query.trim()) return;
    startTransition(() => {
      router.push(`/${workspaceSlug}/search?q=${encodeURIComponent(query.trim())}`);
    });
  }

  // query prop이 바뀌면 results도 초기값으로 재설정됨 (서버에서 새 결과 내려옴)
  // — 이 컴포넌트는 page.tsx에서 key={q}로 마운트하므로 재마운트 = 상태 초기화

  return (
    <div className="max-w-2xl mx-auto w-full px-4 py-8">
      <h1 className="text-xl font-bold text-gray-900 mb-6">검색</h1>

      {/* 검색 폼 */}
      <form onSubmit={handleSearch} className="flex gap-2 mb-8">
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="메시지 내용 검색..."
          className="flex-1 border border-gray-300 rounded-lg px-4 py-2 text-sm text-gray-900 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-purple-500"
          autoFocus
        />
        <button
          type="submit"
          disabled={isPending || !query.trim()}
          className="bg-purple-600 text-white text-sm rounded-lg px-5 py-2 font-medium hover:bg-purple-700 disabled:opacity-50 transition-colors"
        >
          {isPending ? "검색 중..." : "검색"}
        </button>
      </form>

      {/* 결과 */}
      {initialQuery && (
        <div>
          <p className="text-xs text-gray-500 mb-3">
            &ldquo;{initialQuery}&rdquo; 검색 결과 {initialResults.length}건
          </p>
          {initialResults.length === 0 ? (
            <div className="text-center py-16 text-gray-400">
              <p className="text-4xl mb-3">🔍</p>
              <p className="text-sm">일치하는 메시지가 없습니다</p>
            </div>
          ) : (
            <div className="space-y-3">
              {initialResults.map((r) => {
                const href =
                  r.channel_type === "dm"
                    ? `/${workspaceSlug}/dm/${r.channel_id}`
                    : `/${workspaceSlug}/c/${r.channel_id}`;
                return (
                  <Link
                    key={r.message_id}
                    href={href}
                    className="block border border-gray-200 rounded-xl px-5 py-4 hover:bg-gray-50 transition-colors group"
                  >
                    <div className="flex items-center gap-2 mb-1.5">
                      <span className="text-xs font-semibold text-purple-700">
                        {channelPrefix(r.channel_type)}{r.channel_name}
                      </span>
                      <span className="text-gray-300 text-xs">·</span>
                      <span className="text-xs text-gray-500">{r.user_name}</span>
                      <span className="ml-auto text-[11px] text-gray-400">
                        {formatDate(r.created_at)}
                      </span>
                    </div>
                    <p className="text-sm text-gray-700 group-hover:text-gray-900 leading-snug">
                      {preview(r.body_text)}
                    </p>
                  </Link>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
