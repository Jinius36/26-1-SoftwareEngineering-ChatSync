"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import { createClient } from "@/lib/supabase/client";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { RichEditor } from "./RichEditor";
import { MessageItem } from "./MessageItem";
import { sendThreadReply, toggleReaction } from "../actions";
import type { MessageWithProfile, Reaction } from "../schema";
import type { JSONContent } from "@tiptap/core";

interface Props {
  parentMessage: MessageWithProfile;
  channelId: string;
  workspaceId: string;
  currentUserId: string;
  onClose: () => void;
}

export function ThreadPanel({
  parentMessage,
  channelId,
  workspaceId,
  currentUserId,
  onClose,
}: Props) {
  const [replies, setReplies] = useState<MessageWithProfile[]>([]);
  const [sending, setSending] = useState(false);
  const channelRef = useRef<RealtimeChannel | null>(null);

  const addReply = useCallback((msg: MessageWithProfile) => {
    setReplies((prev) => {
      const idx = prev.findIndex((m) => m.id === msg.id);
      if (idx === -1) return [...prev, msg];
      const existing = prev[idx];
      const merged: MessageWithProfile = {
        ...existing,
        ...msg,
        user_profiles: msg.user_profiles ?? existing.user_profiles,
        reactions:
          (msg.reactions?.length ?? 0) > 0 ? msg.reactions : existing.reactions,
        files: (msg.files?.length ?? 0) > 0 ? msg.files : existing.files,
      };
      const next = [...prev];
      next[idx] = merged;
      return next;
    });
  }, []);

  // 초기 로드 + 구독
  useEffect(() => {
    const supabase = createClient();

    // 초기 스레드 메시지 로드
    supabase
      .from("messages")
      .select("*, user_profiles(display_name, avatar_url), reactions(emoji, user_id), files(id, storage_path, filename, mime_type, size_bytes, created_at)")
      .eq("parent_id", parentMessage.id)
      .is("deleted_at", null)
      .order("created_at", { ascending: true })
      .then(({ data }) => {
        if (data) setReplies(data as unknown as MessageWithProfile[]);
      });

    // Broadcast (주 경로) + Postgres Changes (폴백)
    const channel = supabase
      .channel(`thread:${parentMessage.id}`, {
        config: { broadcast: { self: false } },
      })
      .on("broadcast", { event: "new_reply" }, (evt) => {
        const msg = evt.payload as MessageWithProfile;
        if (msg) addReply(msg);
      })
      .on("broadcast", { event: "reaction_toggle" }, (evt) => {
        const { messageId, emoji, userId } = evt.payload as {
          messageId: string;
          emoji: string;
          userId: string;
        };
        if (!messageId || !emoji || !userId) return;
        setReplies((prev) =>
          prev.map((msg) => {
            if (msg.id !== messageId) return msg;
            const existing = (msg.reactions ?? []).find(
              (r: Reaction) => r.emoji === emoji && r.user_id === userId
            );
            const reactions = existing
              ? (msg.reactions ?? []).filter(
                  (r: Reaction) => !(r.emoji === emoji && r.user_id === userId)
                )
              : [...(msg.reactions ?? []), { emoji, user_id: userId }];
            return { ...msg, reactions };
          })
        );
      })
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "messages" },
        async (payload) => {
          if (payload.new.parent_id !== parentMessage.id) return;
          const { data } = await supabase
            .from("messages")
            .select("*, user_profiles(display_name, avatar_url), reactions(emoji, user_id), files(id, storage_path, filename, mime_type, size_bytes, created_at)")
            .eq("id", payload.new.id)
            .single();
          if (data) addReply(data as unknown as MessageWithProfile);
        }
      )
      .subscribe();

    channelRef.current = channel;

    return () => {
      supabase.removeChannel(channel);
      channelRef.current = null;
    };
  }, [parentMessage.id, addReply]);

  async function handleReply(body: JSONContent, _files: File[]) {
    setSending(true);
    const result = await sendThreadReply(
      channelId,
      parentMessage.id,
      body as Record<string, unknown>
    );
    setSending(false);

    if (result?.error || !result?.messageId) return;

    // 송신자 화면에 즉시 표시
    const supabase = createClient();
    const { data } = await supabase
      .from("messages")
      .select("*, user_profiles(display_name, avatar_url), reactions(emoji, user_id), files(id, storage_path, filename, mime_type, size_bytes, created_at)")
      .eq("id", result.messageId)
      .single();

    if (data) {
      const msg = data as unknown as MessageWithProfile;
      addReply(msg);
      channelRef.current?.send({
        type: "broadcast",
        event: "new_reply",
        payload: msg,
      });
    }
  }

  function handleToggleReaction(messageId: string, emoji: string) {
    toggleReaction(messageId, emoji);
    // 로컬 낙관적 업데이트
    setReplies((prev) =>
      prev.map((msg) => {
        if (msg.id !== messageId) return msg;
        const existing = (msg.reactions ?? []).find(
          (r: Reaction) => r.emoji === emoji && r.user_id === currentUserId
        );
        const reactions = existing
          ? (msg.reactions ?? []).filter(
              (r: Reaction) => !(r.emoji === emoji && r.user_id === currentUserId)
            )
          : [...(msg.reactions ?? []), { emoji, user_id: currentUserId }];
        return { ...msg, reactions };
      })
    );
    // 다른 스레드 구독자에게 broadcast
    channelRef.current?.send({
      type: "broadcast",
      event: "reaction_toggle",
      payload: { messageId, emoji, userId: currentUserId },
    });
  }

  return (
    <div className="w-80 flex flex-col border-l border-gray-200 bg-white h-full flex-shrink-0">
      {/* 헤더 */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-gray-200">
        <span className="font-semibold text-sm text-gray-900">스레드</span>
        <button
          type="button"
          onClick={onClose}
          className="text-gray-400 hover:text-gray-600 text-lg leading-none"
        >
          ×
        </button>
      </div>

      <div className="flex-1 overflow-y-auto">
        {/* 원본 메시지 */}
        <div className="px-4 py-3 border-b border-gray-100 bg-gray-50">
          <MessageItem
            message={parentMessage}
            prevMessage={undefined}
            currentUserId={currentUserId}
            workspaceId={workspaceId}
            onReply={() => {}}
            onToggleReaction={handleToggleReaction}
            isThread
          />
        </div>

        {/* 답글 목록 */}
        <div className="px-2 py-2">
          {replies.length === 0 && (
            <p className="text-xs text-gray-400 text-center py-4">
              아직 답글이 없습니다
            </p>
          )}
          {replies.map((reply, i) => (
            <MessageItem
              key={reply.id}
              message={reply}
              prevMessage={replies[i - 1]}
              currentUserId={currentUserId}
              workspaceId={workspaceId}
              onReply={() => {}}
              onToggleReaction={handleToggleReaction}
              isThread
            />
          ))}
        </div>
      </div>

      {/* 답글 입력창 */}
      <div className="px-3 pb-3 pt-2 border-t border-gray-100">
        <RichEditor
          workspaceId={workspaceId}
          placeholder="답글 달기…"
          onSubmit={handleReply}
          submitLabel={sending ? "전송 중…" : "답글"}
        />
      </div>
    </div>
  );
}
