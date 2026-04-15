"use client";

import { useState } from "react";
import { createInvite } from "../actions";

interface Props {
  workspaceId: string;
  onClose: () => void;
}

export function InviteModal({ workspaceId, onClose }: Props) {
  const [link, setLink] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleGenerate() {
    setLoading(true);
    setError(null);
    const result = await createInvite(workspaceId);
    setLoading(false);

    if (result.error) {
      setError(result.error);
      return;
    }
    const url = `${window.location.origin}/invite/${result.token}`;
    setLink(url);
  }

  async function handleCopy() {
    if (!link) return;
    await navigator.clipboard.writeText(link);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
      <div className="bg-white rounded-xl shadow-xl w-full max-w-md mx-4 p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-bold text-gray-900">멤버 초대</h2>
          <button
            type="button"
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 text-xl leading-none"
          >
            ×
          </button>
        </div>

        <p className="text-sm text-gray-500 mb-4">
          초대 링크를 생성하여 팀원과 공유하세요. 링크는 7일간 유효합니다.
        </p>

        {error && (
          <div className="bg-red-50 border border-red-200 text-red-700 text-sm rounded-lg px-3 py-2 mb-3">
            {error}
          </div>
        )}

        {link ? (
          <div className="space-y-3">
            <div className="flex items-center gap-2 bg-gray-50 border border-gray-200 rounded-lg px-3 py-2">
              <span className="text-xs text-gray-600 flex-1 truncate">{link}</span>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={handleCopy}
                className="flex-1 bg-purple-600 text-white text-sm rounded-lg py-2 font-medium hover:bg-purple-700 transition-colors"
              >
                {copied ? "복사됨 ✓" : "링크 복사"}
              </button>
              <button
                type="button"
                onClick={() => { setLink(null); setCopied(false); }}
                className="text-sm text-gray-500 hover:text-gray-700 px-3 py-2 border border-gray-200 rounded-lg transition-colors"
              >
                새로 생성
              </button>
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={handleGenerate}
            disabled={loading}
            className="w-full bg-purple-600 text-white text-sm rounded-lg py-2 font-medium hover:bg-purple-700 disabled:opacity-50 transition-colors"
          >
            {loading ? "생성 중..." : "초대 링크 생성"}
          </button>
        )}
      </div>
    </div>
  );
}
