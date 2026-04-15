"use client";

/**
 * 워크스페이스 단위 실시간 이벤트 Provider.
 *
 * - 워크스페이스 진입 시 단 하나의 supabase 채널 (`workspace:{id}`) 만 구독한다.
 * - Sidebar / ChannelView 등 자식 컴포넌트는 useWorkspaceBroadcast 로 send,
 *   useWorkspaceEventListener 로 subscribe 한다.
 *
 * 한 클라이언트에서 동일 topic 에 여러 channel 을 만드는 supabase-js 의
 * 미묘한 동작을 피하기 위해 Provider 1 회 구독 → Context 로 공유하는 구조.
 */

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
} from "react";
import { createClient } from "@/lib/supabase/client";
import type { RealtimeChannel } from "@supabase/supabase-js";
import type { ChannelSummary } from "@/features/workspace/schema";

type EventName = "new_channel" | "new_dm" | "new_message" | "sidebar_refresh";

type EventPayload = {
  new_channel: { channel: ChannelSummary };
  new_dm: Record<string, never>;
  new_message: { channelId: string; senderId: string };
  sidebar_refresh: Record<string, never>;
};

type Listener<E extends EventName> = (payload: EventPayload[E]) => void;

interface WorkspaceEventsContextValue {
  broadcast: <E extends EventName>(event: E, payload?: EventPayload[E]) => void;
  subscribe: <E extends EventName>(event: E, listener: Listener<E>) => () => void;
}

const Ctx = createContext<WorkspaceEventsContextValue | null>(null);

export function WorkspaceEventsProvider({
  workspaceId,
  children,
}: {
  workspaceId: string;
  children: React.ReactNode;
}) {
  // 이벤트별 리스너 집합 (참조 안정)
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const listenersRef = useRef<Record<EventName, Set<Listener<any>>>>({
    new_channel: new Set(),
    new_dm: new Set(),
    new_message: new Set(),
    sidebar_refresh: new Set(),
  });

  const channelRef = useRef<RealtimeChannel | null>(null);

  useEffect(() => {
    const supabase = createClient();
    const ch = supabase.channel(`workspace:${workspaceId}`, {
      config: { broadcast: { self: true } },
    });

    const dispatch = <E extends EventName>(event: E, payload: EventPayload[E]) => {
      listenersRef.current[event].forEach((cb) => {
        try {
          cb(payload);
        } catch (err) {
          if (process.env.NODE_ENV !== "production") {
            console.error(`[workspace:${workspaceId}] listener error`, err);
          }
        }
      });
    };

    ch
      .on("broadcast", { event: "new_channel" }, ({ payload }) => {
        dispatch("new_channel", payload as EventPayload["new_channel"]);
      })
      .on("broadcast", { event: "new_dm" }, () => {
        dispatch("new_dm", {} as EventPayload["new_dm"]);
      })
      .on("broadcast", { event: "new_message" }, ({ payload }) => {
        dispatch("new_message", payload as EventPayload["new_message"]);
      })
      .on("broadcast", { event: "sidebar_refresh" }, () => {
        dispatch("sidebar_refresh", {} as EventPayload["sidebar_refresh"]);
      })
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "channels",
          filter: `workspace_id=eq.${workspaceId}`,
        },
        (payload) => {
          const row = payload.new as ChannelSummary;
          if (!row || row.is_archived || row.type !== "public") return;
          dispatch("new_channel", { channel: row });
        }
      )
      .subscribe((status) => {
        if (process.env.NODE_ENV !== "production") {
          console.log(`[workspace:${workspaceId}] status:`, status);
        }
      });

    channelRef.current = ch;
    return () => {
      supabase.removeChannel(ch);
      channelRef.current = null;
    };
  }, [workspaceId]);

  const broadcast = useCallback<WorkspaceEventsContextValue["broadcast"]>(
    (event, payload) => {
      channelRef.current?.send({
        type: "broadcast",
        event,
        payload: payload ?? {},
      });
    },
    []
  );

  const subscribe = useCallback<WorkspaceEventsContextValue["subscribe"]>(
    (event, listener) => {
      const set = listenersRef.current[event];
      set.add(listener);
      return () => {
        set.delete(listener);
      };
    },
    []
  );

  return (
    <Ctx.Provider value={{ broadcast, subscribe }}>{children}</Ctx.Provider>
  );
}

function useCtx() {
  const v = useContext(Ctx);
  if (!v) {
    throw new Error("useWorkspaceEvents hooks must be inside <WorkspaceEventsProvider>");
  }
  return v;
}

export function useWorkspaceBroadcast() {
  return useCtx().broadcast;
}

/**
 * 특정 이벤트를 구독한다. listener 클로저는 매 렌더 새로 생기므로
 * ref 에 저장해 stable 콜백으로 등록한다.
 */
export function useWorkspaceEventListener<E extends EventName>(
  event: E,
  listener: Listener<E>
) {
  const { subscribe } = useCtx();
  const ref = useRef(listener);
  useEffect(() => {
    ref.current = listener;
  });
  useEffect(() => {
    return subscribe(event, (payload) => ref.current(payload));
  }, [event, subscribe]);
}
