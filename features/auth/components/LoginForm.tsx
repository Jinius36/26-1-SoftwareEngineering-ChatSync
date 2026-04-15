"use client";

import { useState, use } from "react";
import { loginWithMagicLink } from "@/features/auth/actions";

interface Props {
  searchParams: Promise<{ error?: string; success?: string; next?: string }>;
}

export function LoginForm({ searchParams }: Props) {
  const params = use(searchParams);
  const next = params.next ?? "/";
  const [email, setEmail] = useState("");
  const [pending, setPending] = useState(false);
  const [result, setResult] = useState<{ error?: string; success?: boolean } | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setPending(true);
    setResult(null);

    const fd = new FormData();
    fd.set("email", email);
    fd.set("next", next);
    const res = await loginWithMagicLink(fd);
    setResult(res);
    setPending(false);
  }

  if (result?.success) {
    return (
      <div className="text-center py-4">
        <div className="text-4xl mb-3">📬</div>
        <p className="font-semibold text-gray-800 mb-1">이메일을 확인하세요</p>
        <p className="text-sm text-gray-500">
          <span className="font-medium text-[#4A154B]">{email}</span>로<br />
          로그인 링크를 발송했습니다.
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div>
        <h2 className="text-xl font-bold text-gray-900 mb-1">로그인</h2>
        <p className="text-sm text-gray-500">이메일로 링크를 받아 로그인하세요</p>
      </div>

      {(result?.error || params.error) && (
        <div className="bg-red-50 border border-red-200 text-red-700 text-sm rounded-lg px-3 py-2">
          {result?.error ?? "인증에 실패했습니다. 다시 시도해주세요."}
        </div>
      )}

      <div className="space-y-1">
        <label htmlFor="email" className="text-sm font-medium text-gray-700">
          이메일
        </label>
        <input
          id="email"
          type="email"
          name="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="you@example.com"
          className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#4A154B] focus:border-transparent"
        />
      </div>

      <button
        type="submit"
        disabled={pending || !email}
        className="w-full bg-[#4A154B] text-white rounded-lg py-2 text-sm font-medium hover:bg-[#3d1140] disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
      >
        {pending ? "전송 중..." : "이메일로 링크 받기"}
      </button>

      <p className="text-xs text-center text-gray-400">
        계정이 없으면 자동으로 생성됩니다
      </p>
    </form>
  );
}
