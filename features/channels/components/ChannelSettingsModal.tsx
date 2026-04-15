"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { updateChannel, archiveChannel } from "../actions";
import type { Channel } from "../schema";

interface Props {
  channel: Channel;
  workspaceSlug: string;
  canManage: boolean; // owner or admin
  onClose: () => void;
}

function toChannelName(value: string) {
  return value
    .toLowerCase()
    .replace(/\s+/g, "-")
    .replace(/[^a-z0-9가-힣ㄱ-ㅎㅏ-ㅣ-]/g, "")
    .replace(/-+/g, "-");
}

export function ChannelSettingsModal({ channel, workspaceSlug, canManage, onClose }: Props) {
  const [name, setName] = useState(channel.name);
  const [topic, setTopic] = useState(channel.topic ?? "");
  const [description, setDescription] = useState(channel.description ?? "");
  const [error, setError] = useState<string | null>(null);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [showArchiveConfirm, setShowArchiveConfirm] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [isArchiving, startArchiveTransition] = useTransition();
  const router = useRouter();

  function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSaveSuccess(false);

    startTransition(async () => {
      const result = await updateChannel(channel.id, workspaceSlug, {
        name: name || undefined,
        topic: topic || null,
        description: description || null,
      });
      if (result?.error) {
        setError(result.error);
        return;
      }
      setSaveSuccess(true);
      router.refresh();
    });
  }

  function handleArchive() {
    startArchiveTransition(async () => {
      const result = await archiveChannel(channel.id, workspaceSlug);
      if (result?.error) {
        setError(result.error);
        return;
      }
      router.push(`/${workspaceSlug}`);
      router.refresh();
      onClose();
    });
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
      <div className="bg-white rounded-xl shadow-xl w-full max-w-lg mx-4 max-h-[90vh] flex flex-col">
        {/* 헤더 */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
          <h2 className="text-lg font-bold text-gray-900">
            # {channel.name} 설정
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 text-xl leading-none"
          >
            ×
          </button>
        </div>

        <div className="overflow-y-auto flex-1 px-6 py-4 space-y-5">
          {/* 기본 정보 편집 */}
          <form onSubmit={handleSave} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">채널 이름</label>
              <div className="flex items-center border border-gray-300 rounded-lg px-3 py-2 focus-within:ring-2 focus-within:ring-purple-500 focus-within:border-transparent">
                <span className="text-gray-400 mr-1">#</span>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(toChannelName(e.target.value))}
                  disabled={!canManage || isPending}
                  className="flex-1 text-sm text-gray-900 outline-none disabled:text-gray-400"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">토픽</label>
              <input
                type="text"
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                placeholder="이 채널은 무엇에 관한 것인가요?"
                maxLength={250}
                disabled={!canManage || isPending}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent disabled:text-gray-400 disabled:bg-gray-50"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">설명</label>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="채널 설명을 입력하세요"
                rows={3}
                maxLength={1000}
                disabled={!canManage || isPending}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent disabled:text-gray-400 disabled:bg-gray-50 resize-none"
              />
            </div>

            {error && <p className="text-xs text-red-500">{error}</p>}
            {saveSuccess && <p className="text-xs text-green-600">저장됐습니다</p>}

            {canManage && (
              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={isPending}
                  className="px-4 py-2 text-sm font-medium bg-purple-700 text-white rounded-lg disabled:opacity-40 hover:bg-purple-800 transition-colors"
                >
                  {isPending ? "저장 중…" : "저장"}
                </button>
              </div>
            )}
          </form>

          {/* 위험 구역 (owner/admin만) */}
          {canManage && (
            <div className="border-t border-gray-100 pt-4">
              <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-3">위험 구역</p>
              {!showArchiveConfirm ? (
                <button
                  type="button"
                  onClick={() => setShowArchiveConfirm(true)}
                  className="text-sm text-red-500 hover:text-red-700 transition-colors"
                >
                  채널 아카이브
                </button>
              ) : (
                <div className="bg-red-50 rounded-lg p-3 space-y-2">
                  <p className="text-sm text-red-700">
                    채널을 아카이브하면 사이드바에서 숨겨지고 새 메시지를 보낼 수 없습니다.
                    메시지는 보존됩니다.
                  </p>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setShowArchiveConfirm(false)}
                      disabled={isArchiving}
                      className="text-xs text-gray-500 hover:text-gray-700"
                    >
                      취소
                    </button>
                    <button
                      type="button"
                      onClick={handleArchive}
                      disabled={isArchiving}
                      className="px-3 py-1 text-xs font-medium bg-red-600 text-white rounded disabled:opacity-40 hover:bg-red-700 transition-colors"
                    >
                      {isArchiving ? "처리 중…" : "아카이브 확인"}
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
