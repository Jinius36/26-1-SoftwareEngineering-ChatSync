"use client";

import { useState } from "react";
import { createWorkspace } from "@/features/workspace/actions";

export function CreateWorkspaceForm() {
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function handleNameChange(e: React.ChangeEvent<HTMLInputElement>) {
    const val = e.target.value;
    setName(val);
    // 이름에서 슬러그 자동 생성
    setSlug(val.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 50));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setPending(true);
    setError(null);
    const fd = new FormData();
    fd.set("name", name);
    fd.set("slug", slug);
    const res = await createWorkspace(fd);
    if (res?.error) {
      setError(res.error);
      setPending(false);
    }
    // 성공 시 Server Action이 redirect 처리
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <div>
        <h2 className="text-xl font-bold text-gray-900 mb-1">새 워크스페이스</h2>
        <p className="text-sm text-gray-500">팀 이름과 URL을 설정하세요</p>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 text-sm rounded-lg px-3 py-2">
          {error}
        </div>
      )}

      <div className="space-y-1">
        <label className="text-sm font-medium text-gray-700">워크스페이스 이름</label>
        <input
          type="text"
          required
          value={name}
          onChange={handleNameChange}
          placeholder="Acme Inc."
          className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#4A154B]"
        />
      </div>

      <div className="space-y-1">
        <label className="text-sm font-medium text-gray-700">URL 슬러그</label>
        <div className="flex items-center border border-gray-300 rounded-lg overflow-hidden focus-within:ring-2 focus-within:ring-[#4A154B]">
          <span className="px-3 py-2 bg-gray-50 text-gray-400 text-sm border-r border-gray-300 select-none">
            /
          </span>
          <input
            type="text"
            required
            value={slug}
            onChange={(e) => setSlug(e.target.value)}
            placeholder="acme-inc"
            className="flex-1 px-3 py-2 text-sm focus:outline-none"
          />
        </div>
        <p className="text-xs text-gray-400">소문자, 숫자, 하이픈만 사용 가능</p>
      </div>

      <button
        type="submit"
        disabled={pending || !name || !slug}
        className="w-full bg-[#4A154B] text-white rounded-lg py-2 text-sm font-medium hover:bg-[#3d1140] disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
      >
        {pending ? "생성 중..." : "워크스페이스 만들기"}
      </button>
    </form>
  );
}
