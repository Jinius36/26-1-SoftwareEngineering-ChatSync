"use client";

import { useTransition } from "react";
import { sendMessage } from "../actions";
import { RichEditor } from "./RichEditor";
import type { JSONContent } from "@tiptap/core";

interface Props {
  channelId: string;
  channelName: string;
  workspaceId: string;
}

/**
 * 독립형 메시지 컴포저 (ChannelView 외부에서 쓸 때 사용).
 * ChannelView 내부에서는 RichEditor를 직접 사용한다.
 */
export function MessageComposer({ channelId, channelName, workspaceId }: Props) {
  const [, startTransition] = useTransition();

  function handleSubmit(body: JSONContent) {
    startTransition(async () => {
      await sendMessage(channelId, body as Record<string, unknown>);
    });
  }

  return (
    <RichEditor
      workspaceId={workspaceId}
      placeholder={`#${channelName}에 메시지 보내기`}
      onSubmit={handleSubmit}
    />
  );
}
