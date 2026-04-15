"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { logout } from "@/features/auth/actions";
import { InviteModal } from "./InviteModal";
import { WorkspaceSwitcher } from "./WorkspaceSwitcher";
import { DeleteWorkspaceModal } from "./DeleteWorkspaceModal";
import { CreateChannelModal } from "@/features/channels/components/CreateChannelModal";
import { NewDmModal } from "@/features/channels/components/NewDmModal";
import {
  useWorkspaceBroadcast,
  useWorkspaceEventListener,
} from "@/features/realtime/WorkspaceEventsContext";
import { createClient } from "@/lib/supabase/client";
import type {
  Workspace,
  ChannelSummary,
  WorkspaceWithRole,
  DmChannelSummary,
} from "@/features/workspace/schema";

interface Props {
  workspace: Workspace;
  workspaces: WorkspaceWithRole[];
  channels: ChannelSummary[];
  dmChannels: DmChannelSummary[];
  unreadCounts: Record<string, number>;
  userId: string;
  role: "owner" | "admin" | "member" | "guest" | null;
}

export function Sidebar({
  workspace,
  workspaces,
  channels,
  dmChannels,
  unreadCounts,
  userId,
  role,
}: Props) {
  const pathname = usePathname();
  const router = useRouter();
  const [showInvite, setShowInvite] = useState(false);
  const [showCreateChannel, setShowCreateChannel] = useState(false);
  const [showNewDm, setShowNewDm] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<WorkspaceWithRole | null>(null);

  // 서버 props → 로컬 state 동기화 (props 변경 시에만)
  const [channelList, setChannelList] = useState<ChannelSummary[]>(channels);
  const [dmList, setDmList] = useState<DmChannelSummary[]>(dmChannels);
  const [localUnread, setLocalUnread] = useState<Record<string, number>>(unreadCounts);

  useEffect(() => { setChannelList(channels); }, [channels]);
  useEffect(() => { setDmList(dmChannels); }, [dmChannels]);
  useEffect(() => { setLocalUnread(unreadCounts); }, [unreadCounts]);

  // 현재 열린 채널 ID (pathname 에서 추출)
  const activeChannelId =
    pathname.match(/\/c\/([^/]+)$/)?.[1] ??
    pathname.match(/\/dm\/([^/]+)$/)?.[1] ??
    null;

  // 채널 방문 시 해당 채널 unread 즉시 0
  const prevActiveRef = useRef<string | null>(null);
  useEffect(() => {
    if (activeChannelId && activeChannelId !== prevActiveRef.current) {
      setLocalUnread((prev) =>
        prev[activeChannelId] ? { ...prev, [activeChannelId]: 0 } : prev
      );
      prevActiveRef.current = activeChannelId;
    }
  }, [activeChannelId]);

  // 새 채널을 로컬 state 에 머지 (broadcast + postgres_changes 양쪽에서 호출되어도 dedup)
  const upsertChannel = useCallback((ch: ChannelSummary) => {
    setChannelList((prev) => {
      if (prev.some((c) => c.id === ch.id)) return prev;
      return [...prev, ch].sort((a, b) => a.name.localeCompare(b.name));
    });
  }, []);

  // DM 목록을 클라이언트 Supabase 로 직접 갱신
  const refreshDmList = useCallback(async () => {
    const supabase = createClient();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { data } = await (supabase as any).rpc("get_dm_channels_for_sidebar", {
      p_workspace_id: workspace.id,
    });
    if (data) setDmList(data as DmChannelSummary[]);
  }, [workspace.id]);

  // ── 워크스페이스 이벤트 구독 (Context 를 통해 단일 채널 공유) ──
  const broadcast = useWorkspaceBroadcast();

  useWorkspaceEventListener("new_channel", ({ channel }) => {
    upsertChannel(channel);
  });
  useWorkspaceEventListener("new_dm", () => {
    refreshDmList();
  });
  useWorkspaceEventListener("sidebar_refresh", () => {
    refreshDmList();
  });
  useWorkspaceEventListener("new_message", ({ channelId, senderId }) => {
    if (senderId === userId) return;          // 내가 보낸 메시지 무시
    if (channelId === activeChannelId) return; // 지금 보고 있는 채널 무시
    setLocalUnread((prev) => ({
      ...prev,
      [channelId]: (prev[channelId] ?? 0) + 1,
    }));
  });

  const canInvite = role === "owner" || role === "admin";
  const publicChannels = channelList.filter((c) => c.type === "public");
  const privateChannels = channelList.filter((c) => c.type === "private");

  return (
    <aside className="w-60 flex-shrink-0 flex flex-col bg-[#3f0e40] text-purple-100 overflow-y-auto">
      {/* 워크스페이스 전환 드롭다운 */}
      <WorkspaceSwitcher
        workspaces={workspaces}
        currentSlug={workspace.slug}
        onDeleteRequest={setDeleteTarget}
      />

      {/* 검색 */}
      <div className="px-3 py-1">
        <button
          type="button"
          onClick={() => router.push(`/${workspace.slug}/search`)}
          className="w-full flex items-center gap-2 bg-purple-900/40 hover:bg-purple-900/60 text-purple-300 text-xs rounded px-3 py-1.5 transition-colors"
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            className="h-3.5 w-3.5"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={2}
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M21 21l-4.35-4.35M17 11A6 6 0 1 1 5 11a6 6 0 0 1 12 0z"
            />
          </svg>
          검색
        </button>
      </div>

      {/* 채널 섹션 */}
      <nav className="flex-1 py-2 space-y-1">
        <SidebarSection
          title="채널"
          onAdd={() => setShowCreateChannel(true)}
          items={publicChannels.map((ch) => ({
            id: ch.id,
            label: `# ${ch.name}`,
            href: `/${workspace.slug}/c/${ch.id}`,
            active: pathname === `/${workspace.slug}/c/${ch.id}`,
            unread: localUnread[ch.id] ?? 0,
          }))}
        />

        {privateChannels.length > 0 && (
          <SidebarSection
            title="비공개 채널"
            items={privateChannels.map((ch) => ({
              id: ch.id,
              label: `🔒 ${ch.name}`,
              href: `/${workspace.slug}/c/${ch.id}`,
              active: pathname === `/${workspace.slug}/c/${ch.id}`,
              unread: localUnread[ch.id] ?? 0,
            }))}
          />
        )}

        <SidebarSection
          title="다이렉트 메시지"
          onAdd={() => setShowNewDm(true)}
          items={dmList.map((dm) => ({
            id: dm.channel_id,
            label: dm.partner_name,
            href: `/${workspace.slug}/dm/${dm.channel_id}`,
            active: pathname === `/${workspace.slug}/dm/${dm.channel_id}`,
            unread: localUnread[dm.channel_id] ?? 0,
          }))}
          emptyLabel="DM이 없습니다"
        />
      </nav>

      {/* 하단: 초대 버튼 + 로그아웃 */}
      <div className="px-4 py-3 border-t border-purple-900/50 space-y-2">
        {canInvite && (
          <button
            type="button"
            onClick={() => setShowInvite(true)}
            className="w-full text-left text-xs text-purple-300 hover:text-white transition-colors flex items-center gap-1"
          >
            <span>+</span> 멤버 초대
          </button>
        )}
        <form action={logout}>
          <button
            type="submit"
            className="text-xs text-purple-300 hover:text-white transition-colors"
          >
            로그아웃
          </button>
        </form>
      </div>

      {showCreateChannel && (
        <CreateChannelModal
          workspaceId={workspace.id}
          workspaceSlug={workspace.slug}
          onClose={() => setShowCreateChannel(false)}
          onCreated={(ch) => {
            // 1. 생성자 사이드바: 즉시 추가
            upsertChannel(ch);
            // 2. 다른 사용자: broadcast 로 전체 채널 데이터 전달 (postgres_changes 백업)
            broadcast("new_channel", { channel: ch });
          }}
        />
      )}
      {showNewDm && (
        <NewDmModal
          workspaceId={workspace.id}
          workspaceSlug={workspace.slug}
          onClose={() => setShowNewDm(false)}
          onCreated={() => {
            // 1. 생성자: 즉시 DM 목록 갱신
            refreshDmList();
            // 2. 상대방 사이드바도 갱신
            broadcast("new_dm", {});
          }}
        />
      )}
      {showInvite && (
        <InviteModal
          workspaceId={workspace.id}
          onClose={() => setShowInvite(false)}
        />
      )}
      {deleteTarget && (
        <DeleteWorkspaceModal
          workspace={deleteTarget}
          onClose={() => setDeleteTarget(null)}
        />
      )}
    </aside>
  );
}

function SidebarSection({
  title,
  items,
  onAdd,
  emptyLabel,
}: {
  title: string;
  items: { id: string; label: string; href: string; active: boolean; unread: number }[];
  onAdd?: () => void;
  emptyLabel?: string;
}) {
  return (
    <div>
      <div className="px-4 py-1 flex items-center justify-between">
        <p className="text-xs font-semibold text-purple-300 uppercase tracking-wide">
          {title}
        </p>
        {onAdd && (
          <button
            type="button"
            onClick={onAdd}
            title={title === "다이렉트 메시지" ? "새 DM" : "채널 만들기"}
            className="text-purple-300 hover:text-white transition-colors leading-none"
          >
            +
          </button>
        )}
      </div>

      {items.length === 0 && emptyLabel && (
        <p className="px-4 py-1 text-xs text-purple-400">{emptyLabel}</p>
      )}

      {items.map((item) => (
        <Link
          key={item.id}
          href={item.href}
          className={`flex items-center px-4 py-1 text-sm rounded mx-1 transition-colors ${
            item.active
              ? "bg-[#1164A3] text-white"
              : item.unread > 0
              ? "text-white font-semibold hover:bg-purple-900/40"
              : "text-purple-200 hover:bg-purple-900/40 hover:text-white"
          }`}
        >
          <span className="truncate">{item.label}</span>
          {item.unread > 0 && !item.active && (
            <span className="ml-auto bg-red-500 text-white text-[10px] font-bold rounded-full min-w-[16px] h-4 flex items-center justify-center px-1 flex-shrink-0">
              {item.unread > 99 ? "99+" : item.unread}
            </span>
          )}
        </Link>
      ))}
    </div>
  );
}
