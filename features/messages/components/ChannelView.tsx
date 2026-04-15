"use client";

import { useState, useTransition, useEffect, useRef } from "react";
import {
  useChannelStream,
  buildReactionUpdater,
} from "@/features/realtime/useChannelStream";
import { useWorkspaceBroadcast } from "@/features/realtime/WorkspaceEventsContext";
import { createClient } from "@/lib/supabase/client";
import { uploadFilesToStorage } from "@/features/files/client";
import { insertFileRecords } from "@/features/files/actions";
import { sendMessage, toggleReaction } from "../actions";
import { MessageItem } from "./MessageItem";
import { RichEditor } from "./RichEditor";
import { ThreadPanel } from "./ThreadPanel";
import { ChannelSettingsModal } from "@/features/channels/components/ChannelSettingsModal";
import type { MessageWithProfile } from "../schema";
import type { Channel } from "@/features/channels/schema";
import type { JSONContent } from "@tiptap/core";

interface Props {
  channel: Channel;
  initialMessages: MessageWithProfile[];
  currentUserId: string;
  workspaceSlug: string;
  role: "owner" | "admin" | "member" | "guest" | null;
  /** DM 채널인 경우 상대방 이름 */
  displayName?: string;
  isDm?: boolean;
}

export function ChannelView({
  channel,
  initialMessages,
  currentUserId,
  workspaceSlug,
  role,
  displayName,
  isDm = false,
}: Props) {
  const { messages, addMessage, patchMessage, broadcastNewMessage, broadcastReactionToggle } = useChannelStream(
    channel.id,
    initialMessages
  );
  // 워크스페이스 레벨 broadcast: 메시지 전송 시 다른 사용자 Sidebar의 unread +1
  const broadcastWorkspace = useWorkspaceBroadcast();
  // DM 채널에서 첫 메시지 전송 시 DM 탭 표시용 broadcast 1 회만 전송
  const dmFirstMessageRef = useRef(isDm && initialMessages.length === 0);
  const [openThreadId, setOpenThreadId] = useState<string | null>(null);
  const [showSettings, setShowSettings] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const [, startTransition] = useTransition();
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length]);

  async function handleSend(body: JSONContent, files: File[]) {
    setSendError(null);

    // 1. 서버 액션으로 메시지 INSERT
    const result = await sendMessage(channel.id, body as Record<string, unknown>);

    if (result?.error) {
      setSendError(result.error);
      return;
    }

    if (result?.messageId) {
      // 2. 파일이 있으면 Storage 업로드 후 DB 레코드 저장
      if (files.length > 0) {
        const uploaded = await uploadFilesToStorage(files, channel.id);
        if (uploaded.length < files.length) {
          setSendError(`파일 업로드 실패: ${files.length - uploaded.length}개 파일을 올릴 수 없었습니다. (버킷이 없거나 권한 오류)`);
        }
        if (uploaded.length > 0) {
          const fileResult = await insertFileRecords(result.messageId, uploaded);
          if (fileResult.error) {
            setSendError(`파일 저장 실패: ${fileResult.error}`);
          }
        }
      }

      // 3. SELECT → 송신자 화면에 즉시 표시 (realtime 누락 대비)
      const supabase = createClient();
      const { data } = await supabase
        .from("messages")
        .select("*, user_profiles(display_name, avatar_url), reactions(emoji, user_id), files(id, storage_path, filename, mime_type, size_bytes, created_at)")
        .eq("id", result.messageId)
        .single();
      if (data) {
        const msg = data as unknown as MessageWithProfile;
        addMessage(msg);
        broadcastNewMessage(msg);
        broadcastWorkspace("new_message", {
          channelId: channel.id,
          senderId: currentUserId,
        });
        if (dmFirstMessageRef.current) {
          dmFirstMessageRef.current = false;
          broadcastWorkspace("new_dm", {});
        }
      }
    }
  }

  function handleToggleReaction(messageId: string, emoji: string) {
    patchMessage(messageId, buildReactionUpdater(emoji, currentUserId));
    broadcastReactionToggle(messageId, emoji, currentUserId);
    startTransition(async () => {
      await toggleReaction(messageId, emoji);
    });
  }

  const openThreadMessage = openThreadId
    ? messages.find((m) => m.id === openThreadId)
    : null;

  return (
    <div className="flex h-full overflow-hidden">
      {/* 메인 채널 영역 */}
      <div className="flex flex-col flex-1 min-w-0 overflow-hidden">
        {/* 채널 헤더 */}
        <div className="flex items-center gap-2 px-4 py-3 border-b border-gray-200 bg-white flex-shrink-0">
          {isDm ? (
            <>
              <span className="text-gray-400 font-medium">@</span>
              <h1 className="font-semibold text-gray-900 text-sm">{displayName ?? channel.name}</h1>
            </>
          ) : (
            <>
              <span className="text-gray-500 font-medium">#</span>
              <h1 className="font-semibold text-gray-900 text-sm">{channel.name}</h1>
              {channel.topic && (
                <>
                  <span className="text-gray-300">|</span>
                  <span className="text-xs text-gray-500 truncate">{channel.topic}</span>
                </>
              )}
              <button
                type="button"
                onClick={() => setShowSettings(true)}
                title="채널 설정"
                className="ml-auto text-gray-400 hover:text-gray-700 transition-colors p-1 rounded hover:bg-gray-100"
              >
                <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
                  <path fillRule="evenodd" d="M11.49 3.17c-.38-1.56-2.6-1.56-2.98 0a1.532 1.532 0 01-2.286.948c-1.372-.836-2.942.734-2.106 2.106.54.886.061 2.042-.947 2.287-1.561.379-1.561 2.6 0 2.978a1.532 1.532 0 01.947 2.287c-.836 1.372.734 2.942 2.106 2.106a1.532 1.532 0 012.287.947c.379 1.561 2.6 1.561 2.978 0a1.533 1.533 0 012.287-.947c1.372.836 2.942-.734 2.106-2.106a1.533 1.533 0 01.947-2.287c1.561-.379 1.561-2.6 0-2.978a1.532 1.532 0 01-.947-2.287c.836-1.372-.734-2.942-2.106-2.106a1.532 1.532 0 01-2.287-.947zM10 13a3 3 0 100-6 3 3 0 000 6z" clipRule="evenodd" />
                </svg>
              </button>
            </>
          )}
        </div>

        {/* 메시지 목록 */}
        <div className="flex-1 overflow-y-auto px-2 py-2">
          {messages.length === 0 && (
            <div className="flex items-center justify-center h-full text-gray-400 text-sm">
              <div className="text-center">
                <p className="text-4xl mb-3">👋</p>
                <p className="font-medium text-gray-600">이 채널의 시작입니다!</p>
                <p className="text-xs mt-1">아래에서 첫 메시지를 보내보세요.</p>
              </div>
            </div>
          )}
          {messages.map((msg, i) => (
            <MessageItem
              key={msg.id}
              message={msg}
              prevMessage={messages[i - 1]}
              currentUserId={currentUserId}
              workspaceId={channel.workspace_id}
              onReply={(id) => setOpenThreadId(id)}
              onToggleReaction={handleToggleReaction}
            />
          ))}
          <div ref={bottomRef} />
        </div>

        {/* 메시지 입력창 */}
        <div className="px-4 pb-4 pt-2 flex-shrink-0">
          {sendError && (
            <p className="text-xs text-red-500 mb-1 px-1">전송 실패: {sendError}</p>
          )}
          <RichEditor
            workspaceId={channel.workspace_id}
            placeholder={isDm ? `@${displayName ?? channel.name}에 메시지 보내기` : `#${channel.name}에 메시지 보내기`}
            onSubmit={handleSend}
            enableFiles
          />
        </div>
      </div>

      {/* 스레드 패널 */}
      {openThreadId && openThreadMessage && (
        <ThreadPanel
          parentMessage={openThreadMessage}
          channelId={channel.id}
          workspaceId={channel.workspace_id}
          currentUserId={currentUserId}
          onClose={() => setOpenThreadId(null)}
        />
      )}

      {/* 채널 설정 모달 */}
      {showSettings && (
        <ChannelSettingsModal
          channel={channel}
          workspaceSlug={workspaceSlug}
          canManage={role === "owner" || role === "admin"}
          onClose={() => setShowSettings(false)}
        />
      )}
    </div>
  );
}
