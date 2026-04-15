"use client";

import { useState, useTransition } from "react";
import { MessageRenderer } from "./MessageRenderer";
import { ReactionBar } from "./ReactionBar";
import { RichEditor } from "./RichEditor";
import { FileAttachments } from "./FileAttachments";
import { editMessage, deleteMessage } from "../actions";
import type { MessageWithProfile, Reaction } from "../schema";
import type { JSONContent } from "@tiptap/core";

interface Props {
  message: MessageWithProfile;
  prevMessage: MessageWithProfile | undefined;
  currentUserId: string;
  workspaceId: string;
  onReply: (messageId: string) => void;
  onToggleReaction: (messageId: string, emoji: string) => void;
  /** 스레드 패널에서 쓸 때 true → reply 버튼 숨김 */
  isThread?: boolean;
}

export function MessageItem({
  message,
  prevMessage,
  currentUserId,
  workspaceId,
  onReply,
  onToggleReaction,
  isThread = false,
}: Props) {
  const [isEditing, setIsEditing] = useState(false);
  const [, startTransition] = useTransition();
  const sameSender =
    prevMessage?.user_id === message.user_id &&
    // 5분 이내 연속 메시지만 그룹핑
    new Date(message.created_at).getTime() -
      new Date(prevMessage.created_at).getTime() <
      5 * 60 * 1000;

  const displayName =
    message.user_profiles?.display_name || message.user_id.slice(0, 8);

  // ISO UTC 시간 → "HH:MM" (서버·클라이언트 일치, hydration 안전)
  const time = new Date(message.created_at).toISOString().slice(11, 16);

  const isOwn = message.user_id === currentUserId;
  const reactions: Reaction[] = message.reactions ?? [];

  function handleEdit(body: JSONContent, _files: File[]) {
    startTransition(async () => {
      await editMessage(message.id, body as Record<string, unknown>);
      setIsEditing(false);
    });
  }

  function handleDelete() {
    if (!confirm("메시지를 삭제하시겠습니까?")) return;
    startTransition(async () => {
      await deleteMessage(message.id);
    });
  }

  return (
    <div
      className={`group relative flex items-start gap-2 px-2 py-0.5 rounded hover:bg-gray-50 ${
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
            {message.edited_at && (
              <span className="text-xs text-gray-300">(수정됨)</span>
            )}
          </div>
        )}

        {/* 본문 또는 인라인 편집기 */}
        {isEditing ? (
          <div className="mt-1">
            <RichEditor
              workspaceId={workspaceId}
              initialContent={message.body as JSONContent}
              onSubmit={handleEdit}
              submitLabel="저장"
              autoFocus
            />
            <button
              type="button"
              onClick={() => setIsEditing(false)}
              className="text-xs text-gray-400 hover:text-gray-600 mt-1"
            >
              취소 (Esc)
            </button>
          </div>
        ) : (
          <>
            <MessageRenderer body={message.body} />
            {(message.files ?? []).length > 0 && (
              <FileAttachments files={message.files ?? []} />
            )}
          </>
        )}

        {/* 리액션 */}
        {!isEditing && (
          <ReactionBar
            messageId={message.id}
            reactions={reactions}
            currentUserId={currentUserId}
            onToggle={onToggleReaction}
          />
        )}
      </div>

      {/* 호버 액션 버튼 */}
      {!isEditing && (
        <div className="absolute right-2 top-0 -translate-y-1/2 hidden group-hover:flex items-center gap-0.5 bg-white border border-gray-200 rounded-lg shadow-sm px-1 py-0.5">
          <ActionButton
            emoji="😊"
            title="리액션"
            onClick={() => onToggleReaction(message.id, "👍")}
          />
          {!isThread && (
            <ActionButton
              emoji="💬"
              title="스레드에서 답글"
              onClick={() => onReply(message.id)}
            />
          )}
          {isOwn && (
            <>
              <ActionButton
                emoji="✏️"
                title="편집"
                onClick={() => setIsEditing(true)}
              />
              <ActionButton
                emoji="🗑️"
                title="삭제"
                onClick={handleDelete}
              />
            </>
          )}
        </div>
      )}

      {/* 연속 메시지 시간 (같은 발신자) */}
      {sameSender && !isEditing && (
        <span className="text-xs text-gray-300 opacity-0 group-hover:opacity-100 transition-opacity mt-1 flex-shrink-0 absolute left-2 top-1 w-8 text-center text-[10px]">
          {time}
        </span>
      )}
    </div>
  );
}

function ActionButton({
  emoji,
  title,
  onClick,
}: {
  emoji: string;
  title: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      title={title}
      onClick={onClick}
      className="text-sm hover:bg-gray-100 rounded p-0.5 leading-none"
    >
      {emoji}
    </button>
  );
}
