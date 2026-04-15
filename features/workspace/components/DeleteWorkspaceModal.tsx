"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { deleteWorkspace } from "../actions";
import type { WorkspaceWithRole } from "../schema";

interface Props {
  workspace: WorkspaceWithRole;
  onClose: () => void;
}

export function DeleteWorkspaceModal({ workspace, onClose }: Props) {
  const [inputValue, setInputValue] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const router = useRouter();

  const confirmed = inputValue === workspace.name;

  function handleDelete() {
    if (!confirmed) return;
    setError(null);
    startTransition(async () => {
      const result = await deleteWorkspace(workspace.id);
      if (result?.error) {
        setError(result.error);
        return;
      }
      router.push("/");
    });
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
      <div className="bg-white rounded-xl shadow-xl p-6 w-full max-w-md mx-4">
        <h2 className="text-lg font-bold text-gray-900 mb-1">워크스페이스 삭제</h2>
        <p className="text-sm text-gray-500 mb-4">
          이 작업은 취소할 수 없습니다. 모든 채널, 메시지, 파일이 영구 삭제됩니다.
        </p>
        <p className="text-sm text-gray-700 mb-2">
          확인을 위해 워크스페이스 이름{" "}
          <strong className="text-gray-900">{workspace.name}</strong>을(를) 정확히
          입력하세요.
        </p>
        <input
          type="text"
          value={inputValue}
          onChange={(e) => setInputValue(e.target.value)}
          placeholder={workspace.name}
          className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm mb-4 focus:outline-none focus:ring-2 focus:ring-red-500"
          autoFocus
        />
        {error && <p className="text-xs text-red-500 mb-3">{error}</p>}
        <div className="flex gap-3 justify-end">
          <button
            type="button"
            onClick={onClose}
            disabled={isPending}
            className="px-4 py-2 text-sm text-gray-600 hover:text-gray-900 transition-colors disabled:opacity-50"
          >
            취소
          </button>
          <button
            type="button"
            onClick={handleDelete}
            disabled={!confirmed || isPending}
            className="px-4 py-2 text-sm font-medium bg-red-600 text-white rounded-lg disabled:opacity-40 hover:bg-red-700 transition-colors"
          >
            {isPending ? "삭제 중…" : "삭제"}
          </button>
        </div>
      </div>
    </div>
  );
}
