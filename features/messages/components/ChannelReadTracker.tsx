"use client";

import { useEffect } from "react";
import { markChannelRead } from "@/features/channels/actions";

/** 채널 진입 시 last_read_at 갱신 — 렌더 결과 없음 */
export function ChannelReadTracker({ channelId }: { channelId: string }) {
  useEffect(() => {
    markChannelRead(channelId);
  }, [channelId]);
  return null;
}
