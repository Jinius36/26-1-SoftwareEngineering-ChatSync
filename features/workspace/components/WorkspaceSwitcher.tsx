"use client";

import { useState, useRef, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import type { WorkspaceWithRole } from "../schema";

interface Props {
  workspaces: WorkspaceWithRole[];
  currentSlug: string;
  onDeleteRequest: (workspace: WorkspaceWithRole) => void;
}

export function WorkspaceSwitcher({ workspaces, currentSlug, onDeleteRequest }: Props) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const router = useRouter();
  const current = workspaces.find((w) => w.slug === currentSlug);

  useEffect(() => {
    function handleOutsideClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, []);

  return (
    <div className="relative" ref={ref}>
      {/* 트리거 버튼 */}
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="w-full px-4 py-3 border-b border-purple-900/50 flex items-center justify-between hover:bg-purple-900/20 transition-colors text-left"
      >
        <div className="min-w-0">
          <h2 className="font-bold text-white text-sm leading-tight truncate">
            {current?.name ?? currentSlug}
          </h2>
          <p className="text-purple-300 text-xs">/{currentSlug}</p>
        </div>
        <span className="text-purple-300 ml-2 text-xs flex-shrink-0">
          {open ? "▲" : "▼"}
        </span>
      </button>

      {/* 드롭다운 */}
      {open && (
        <div className="absolute left-0 top-full z-50 w-full bg-white rounded-lg shadow-xl border border-gray-200 py-2 mt-1">
          <p className="px-3 py-1 text-xs font-semibold text-gray-400 uppercase tracking-wide">
            워크스페이스
          </p>

          {workspaces.map((ws) => (
            <div key={ws.id} className="flex items-center px-2">
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  router.push(`/${ws.slug}`);
                }}
                className="flex-1 flex items-center gap-2 px-2 py-2 rounded hover:bg-gray-100 text-sm text-gray-800 transition-colors min-w-0"
              >
                {/* 이니셜 아이콘 */}
                <span className="w-6 h-6 rounded bg-purple-600 flex items-center justify-center text-white text-xs font-bold flex-shrink-0">
                  {ws.name.charAt(0).toUpperCase()}
                </span>
                <span className="truncate">{ws.name}</span>
                {ws.slug === currentSlug && (
                  <span className="ml-auto text-purple-600 flex-shrink-0">✓</span>
                )}
              </button>

              {/* owner만 삭제 버튼 표시 — 항상 보임, hover 시 빨간색 */}
              {ws.role === "owner" && (
                <button
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    onDeleteRequest(ws);
                  }}
                  title="워크스페이스 삭제"
                  className="p-1.5 text-gray-300 hover:text-red-500 hover:bg-red-50 transition-colors rounded flex-shrink-0"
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
                      d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                    />
                  </svg>
                </button>
              )}
            </div>
          ))}

          {/* 새 워크스페이스 만들기 */}
          <div className="border-t border-gray-100 mt-2 pt-2 px-2">
            <Link
              href="/onboarding"
              onClick={() => setOpen(false)}
              className="flex items-center gap-2 px-2 py-2 rounded hover:bg-gray-100 text-sm text-gray-600 transition-colors"
            >
              <span className="w-6 h-6 rounded bg-gray-200 flex items-center justify-center text-gray-600 text-sm font-bold flex-shrink-0">
                +
              </span>
              새 워크스페이스 만들기
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
