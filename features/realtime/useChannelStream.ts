"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import { createClient } from "@/lib/supabase/client";
import type { RealtimeChannel } from "@supabase/supabase-js";
import type { MessageWithProfile, Reaction } from "@/features/messages/schema";

/**
 * 채널 메시지 스트림을 구독한다.
 *
 * 실시간 전달 경로:
 *  1. Broadcast (주 경로) — 송신자가 메시지 insert 후 직접 broadcast.
 *     WAL/RLS 설정 없이 WebSocket으로 즉시 전달. 로컬 dev에서 가장 안정적.
 *  2. Postgres Changes (폴백) — 서버 사이드 insert나 broadcast 누락 시 보조.
 */
export function useChannelStream(
  channelId: string,
  initialMessages: MessageWithProfile[]
) {
  const [messages, setMessages] =
    useState<MessageWithProfile[]>(initialMessages);
  const channelRef = useRef<RealtimeChannel | null>(null);

  // 채널 전환 시 메시지 리셋
  useEffect(() => {
    setMessages(initialMessages);
  }, [channelId]); // eslint-disable-line react-hooks/exhaustive-deps

  /**
   * 메시지를 추가하거나, 이미 있으면 더 풍부한 데이터로 병합.
   * Postgres Changes(파일 없는 stub)와 Broadcast(파일 포함) 경주에서
   * 후자가 도착해도 파일·프로필이 사라지지 않도록 merge.
   */
  const addMessage = useCallback((msg: MessageWithProfile) => {
    setMessages((prev) => {
      const idx = prev.findIndex((m) => m.id === msg.id);
      if (idx === -1) return [...prev, msg];
      const existing = prev[idx];
      const merged: MessageWithProfile = {
        ...existing,
        ...msg,
        user_profiles: msg.user_profiles ?? existing.user_profiles,
        reactions:
          (msg.reactions?.length ?? 0) > 0
            ? msg.reactions
            : existing.reactions,
        files:
          (msg.files?.length ?? 0) > 0 ? msg.files : existing.files,
      };
      const next = [...prev];
      next[idx] = merged;
      return next;
    });
  }, []);

  const patchMessage = useCallback(
    (
      messageId: string,
      updater: (msg: MessageWithProfile) => MessageWithProfile
    ) => {
      setMessages((prev) =>
        prev.map((m) => (m.id === messageId ? updater(m) : m))
      );
    },
    []
  );

  useEffect(() => {
    const supabase = createClient();

    const channel = supabase
      .channel(`channel:${channelId}`, {
        config: { broadcast: { self: false } }, // 자신의 broadcast는 수신하지 않음
      })
      // ── 주 경로: Broadcast ──────────────────────────────────
      .on("broadcast", { event: "new_message" }, (evt) => {
        const msg = evt.payload as MessageWithProfile;
        if (!msg || msg.parent_id) return;
        addMessage(msg);
      })
      .on("broadcast", { event: "reaction_toggle" }, (evt) => {
        const { messageId, emoji, userId } = evt.payload as {
          messageId: string;
          emoji: string;
          userId: string;
        };
        if (!messageId || !emoji || !userId) return;
        patchMessage(messageId, buildReactionUpdater(emoji, userId));
      })
      // ── 폴백: Postgres Changes ──────────────────────────────
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "messages" },
        async (payload) => {
          if (payload.new.channel_id !== channelId) return;
          if (payload.new.parent_id) return;

          const baseMsg: MessageWithProfile = {
            ...(payload.new as unknown as MessageWithProfile),
            user_profiles: null,
            reactions: [],
          };
          addMessage(baseMsg);

          const { data } = await supabase
            .from("messages")
            .select(
              "*, user_profiles(display_name, avatar_url), reactions(emoji, user_id), files(id, storage_path, filename, mime_type, size_bytes, created_at)"
            )
            .eq("id", payload.new.id)
            .single();

          if (data) {
            addMessage(data as unknown as MessageWithProfile);
          }
        }
      )
      .subscribe();

    channelRef.current = channel;

    return () => {
      supabase.removeChannel(channel);
      channelRef.current = null;
    };
  }, [channelId, addMessage]);

  /** 메시지를 같은 채널의 다른 구독자에게 broadcast */
  const broadcastNewMessage = useCallback((msg: MessageWithProfile) => {
    channelRef.current?.send({
      type: "broadcast",
      event: "new_message",
      payload: msg,
    });
  }, []);

  /** 리액션 토글을 다른 구독자에게 broadcast */
  const broadcastReactionToggle = useCallback(
    (messageId: string, emoji: string, userId: string) => {
      channelRef.current?.send({
        type: "broadcast",
        event: "reaction_toggle",
        payload: { messageId, emoji, userId },
      });
    },
    []
  );

  return { messages, addMessage, patchMessage, broadcastNewMessage, broadcastReactionToggle };
}

/** 리액션 낙관적 업데이트 헬퍼 */
export function buildReactionUpdater(
  emoji: string,
  userId: string
): (msg: MessageWithProfile) => MessageWithProfile {
  return (msg) => {
    const existing = (msg.reactions ?? []).find(
      (r: Reaction) => r.emoji === emoji && r.user_id === userId
    );
    const reactions = existing
      ? (msg.reactions ?? []).filter(
          (r: Reaction) => !(r.emoji === emoji && r.user_id === userId)
        )
      : [...(msg.reactions ?? []), { emoji, user_id: userId }];
    return { ...msg, reactions };
  };
}
