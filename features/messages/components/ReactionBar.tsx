"use client";

import { useState } from "react";
import type { Reaction } from "../schema";

const EMOJI_PICKER = ["👍", "❤️", "😂", "🎉", "🤔", "😮", "😢", "🔥"];

interface Props {
  messageId: string;
  reactions: Reaction[];
  currentUserId: string;
  onToggle: (messageId: string, emoji: string) => void;
}

export function ReactionBar({
  messageId,
  reactions,
  currentUserId,
  onToggle,
}: Props) {
  const [showPicker, setShowPicker] = useState(false);

  // 이모지별 집계: emoji → { count, reacted }
  const grouped = reactions.reduce<
    Record<string, { count: number; reacted: boolean }>
  >((acc, r) => {
    if (!acc[r.emoji]) acc[r.emoji] = { count: 0, reacted: false };
    acc[r.emoji].count++;
    if (r.user_id === currentUserId) acc[r.emoji].reacted = true;
    return acc;
  }, {});

  return (
    <div className="flex flex-wrap items-center gap-1 mt-1">
      {/* 기존 리액션 버튼 */}
      {Object.entries(grouped).map(([emoji, { count, reacted }]) => (
        <button
          key={emoji}
          type="button"
          onClick={() => onToggle(messageId, emoji)}
          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs border transition-all ${
            reacted
              ? "bg-purple-100 border-purple-300 text-purple-800"
              : "bg-gray-100 border-gray-200 text-gray-600 hover:bg-gray-200"
          }`}
        >
          <span>{emoji}</span>
          <span className="font-medium">{count}</span>
        </button>
      ))}

      {/* 리액션 추가 버튼 */}
      <div className="relative">
        <button
          type="button"
          onClick={() => setShowPicker((v) => !v)}
          className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full text-xs border border-gray-200 bg-gray-50 text-gray-400 hover:bg-gray-100 hover:text-gray-600 transition-all"
          title="리액션 추가"
        >
          <span>+</span>
          <span className="text-base leading-none">☺</span>
        </button>

        {showPicker && (
          <>
            {/* 바깥 클릭 닫기 */}
            <div
              className="fixed inset-0 z-40"
              onClick={() => setShowPicker(false)}
            />
            <div className="absolute bottom-full left-0 mb-1 bg-white border border-gray-200 rounded-lg shadow-lg p-2 flex gap-1 z-50">
              {EMOJI_PICKER.map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  onClick={() => {
                    onToggle(messageId, emoji);
                    setShowPicker(false);
                  }}
                  className="text-xl hover:scale-125 transition-transform p-0.5"
                  title={emoji}
                >
                  {emoji}
                </button>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
