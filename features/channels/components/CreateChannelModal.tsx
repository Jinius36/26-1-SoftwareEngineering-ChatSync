"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { createChannel } from "../actions";
import type { ChannelSummary } from "@/features/workspace/schema";

interface Props {
  workspaceId: string;
  workspaceSlug: string;
  onClose: () => void;
  onCreated?: (channel: ChannelSummary) => void;
}

function toChannelName(value: string) {
  return value
    .toLowerCase()
    .replace(/\s+/g, "-")
    .replace(/[^a-z0-9가-힣ㄱ-ㅎㅏ-ㅣ-]/g, "")
    .replace(/-+/g, "-");
}

export function CreateChannelModal({ workspaceId, workspaceSlug, onClose, onCreated }: Props) {
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const router = useRouter();

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const formData = new FormData();
    formData.set("name", name);
    formData.set("type", "public");

    startTransition(async () => {
      const result = await createChannel(workspaceId, formData);
      if (result?.error || !result?.channelId) {
        setError(result?.error ?? "채널 생성에 실패했습니다");
        return;
      }
      onCreated?.({ id: result.channelId, name, type: "public", is_archived: false });
      router.push(`/${workspaceSlug}/c/${result.channelId}`);
      onClose();
    });
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
      <div className="bg-white rounded-xl shadow-xl p-6 w-full max-w-md mx-4">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-bold text-gray-900">채널 만들기</h2>
          <button
            type="button"
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 text-xl leading-none"
          >
            ×
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              채널 이름 <span className="text-red-500">*</span>
            </label>
            <div className="flex items-center border border-gray-300 rounded-lg px-3 py-2 focus-within:ring-2 focus-within:ring-purple-500 focus-within:border-transparent">
              <span className="text-gray-400 mr-1">#</span>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(toChannelName(e.target.value))}
                placeholder="예: 프로젝트-알림"
                className="flex-1 text-sm text-gray-900 outline-none placeholder:text-gray-400"
                autoFocus
                required
              />
            </div>
            <p className="text-xs text-gray-400 mt-1">소문자, 숫자, 한글, 하이픈 사용 가능</p>
          </div>

          {error && <p className="text-xs text-red-500">{error}</p>}

          <div className="flex gap-3 justify-end pt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={isPending}
              className="px-4 py-2 text-sm text-gray-600 hover:text-gray-900 transition-colors"
            >
              취소
            </button>
            <button
              type="submit"
              disabled={!name || isPending}
              className="px-4 py-2 text-sm font-medium bg-purple-700 text-white rounded-lg disabled:opacity-40 hover:bg-purple-800 transition-colors"
            >
              {isPending ? "생성 중…" : "채널 만들기"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
