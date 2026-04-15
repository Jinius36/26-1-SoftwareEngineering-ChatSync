"use client";

import { useEffect, useRef } from "react";
import { useChannelStream } from "@/features/realtime/useChannelStream";
import type { MessageWithProfile } from "../schema";

interface Props {
  channelId: string;
  initialMessages: MessageWithProfile[];
}

export function MessageList({ channelId, initialMessages }: Props) {
  const { messages } = useChannelStream(channelId, initialMessages);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length]);

  if (messages.length === 0) {
    return (
      <div className="flex-1 flex items-center justify-center text-gray-400 text-sm">
        <div className="text-center">
          <p className="text-4xl mb-3">👋</p>
          <p className="font-medium text-gray-600">이 채널의 시작입니다!</p>
          <p className="text-xs mt-1">아래에서 첫 메시지를 보내보세요.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 overflow-y-auto px-4 py-2 space-y-1">
      {messages.map((msg, idx) => {
        const prev = messages[idx - 1];
        const sameSender = prev && prev.user_id === msg.user_id;
        const displayName =
          msg.user_profiles?.display_name || msg.user_id.slice(0, 8);
        const bodyText =
          typeof msg.body === "object" && msg.body !== null && "text" in msg.body
            ? (msg.body as { text: string }).text
            : String(msg.body);

        const time = new Date(msg.created_at).toLocaleTimeString("ko-KR", {
          hour: "2-digit",
          minute: "2-digit",
        });

        return (
          <div
            key={msg.id}
            className={`group flex items-start gap-2 px-2 py-0.5 rounded hover:bg-gray-50 ${
              sameSender ? "mt-0" : "mt-3"
            }`}
          >
            {/* 아바타 */}
            <div className="w-8 flex-shrink-0 mt-0.5">
              {!sameSender && (
                <div className="w-8 h-8 rounded-full bg-purple-600 flex items-center justify-center text-white text-xs font-bold select-none">
                  {displayName.charAt(0).toUpperCase()}
                </div>
              )}
            </div>

            <div className="flex-1 min-w-0">
              {/* 이름 + 시간 */}
              {!sameSender && (
                <div className="flex items-baseline gap-2 mb-0.5">
                  <span className="font-semibold text-sm text-gray-900">
                    {displayName}
                  </span>
                  <span className="text-xs text-gray-400">{time}</span>
                </div>
              )}

              {/* 본문 */}
              <p className="text-sm text-gray-800 whitespace-pre-wrap break-words leading-relaxed">
                {bodyText}
              </p>
            </div>

            {/* 호버 시 시간 (같은 발신자 연속 메시지) */}
            {sameSender && (
              <span className="text-xs text-gray-300 opacity-0 group-hover:opacity-100 transition-opacity mt-1 flex-shrink-0">
                {time}
              </span>
            )}
          </div>
        );
      })}
      <div ref={bottomRef} />
    </div>
  );
}
