"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { createOrGetDmChannel } from "../actions";
import { fetchMembersForDmPicker } from "@/features/workspace/actions";

interface Member {
  id: string;
  display_name: string;
  avatar_url: string | null;
}

interface Props {
  workspaceId: string;
  workspaceSlug: string;
  onClose: () => void;
  onCreated?: () => void;
}

export function NewDmModal({ workspaceId, workspaceSlug, onClose, onCreated }: Props) {
  const router = useRouter();
  const [members, setMembers] = useState<Member[]>([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");

  useEffect(() => {
    fetchMembersForDmPicker(workspaceId)
      .then((data) => setMembers(data))
      .finally(() => setLoading(false));
  }, [workspaceId]);

  const filtered = members.filter((m) =>
    m.display_name.toLowerCase().includes(query.toLowerCase())
  );

  async function handleSelect(memberId: string) {
    setCreating(memberId);
    setError(null);
    const result = await createOrGetDmChannel(workspaceId, memberId);
    if (result.error) {
      setError(result.error);
      setCreating(null);
      return;
    }
    // Sidebar의 안정적인 broadcast 채널로 모든 사용자에게 갱신 알림
    onCreated?.();
    onClose();
    router.push(`/${workspaceSlug}/dm/${result.channelId}`);
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
      <div className="bg-white rounded-xl shadow-xl w-full max-w-sm mx-4">
        <div className="flex items-center justify-between px-5 pt-5 pb-3">
          <h2 className="text-base font-bold text-gray-900">새 다이렉트 메시지</h2>
          <button
            type="button"
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 text-xl leading-none"
          >
            ×
          </button>
        </div>

        <div className="px-4 pb-2">
          <input
            type="text"
            placeholder="이름으로 검색"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm text-gray-900 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-purple-500"
            autoFocus
          />
        </div>

        {error && (
          <p className="px-4 py-1 text-xs text-red-500">{error}</p>
        )}

        <div className="max-h-64 overflow-y-auto px-2 pb-3">
          {loading ? (
            <p className="text-center text-sm text-gray-400 py-6">불러오는 중...</p>
          ) : filtered.length === 0 ? (
            <p className="text-center text-sm text-gray-400 py-6">멤버가 없습니다</p>
          ) : (
            filtered.map((member) => (
              <button
                key={member.id}
                type="button"
                disabled={creating === member.id}
                onClick={() => handleSelect(member.id)}
                className="w-full flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-gray-50 transition-colors disabled:opacity-50 text-left"
              >
                <div className="w-8 h-8 rounded-full bg-purple-600 flex items-center justify-center text-white text-xs font-semibold flex-shrink-0">
                  {member.display_name.charAt(0).toUpperCase()}
                </div>
                <span className="text-sm text-gray-900 font-medium">
                  {member.display_name}
                </span>
                {creating === member.id && (
                  <span className="ml-auto text-xs text-gray-400">연결 중...</span>
                )}
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
