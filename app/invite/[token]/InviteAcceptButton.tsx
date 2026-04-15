"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { joinViaInvite } from "@/features/workspace/actions";

interface Props {
  token: string;
  workspaceName: string;
}

export function InviteAcceptButton({ token, workspaceName }: Props) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleJoin() {
    setPending(true);
    setError(null);
    const result = await joinViaInvite(token);
    // redirect() on success is handled by Next.js — only errors return here
    if (result?.error) {
      setError(result.error);
      setPending(false);
    }
  }

  return (
    <div className="space-y-3">
      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 text-sm rounded-lg px-3 py-2">
          {error}
        </div>
      )}
      <button
        type="button"
        onClick={handleJoin}
        disabled={pending}
        className="w-full bg-purple-600 text-white rounded-lg py-3 font-semibold hover:bg-purple-700 disabled:opacity-50 transition-colors"
      >
        {pending ? "참여 중..." : `${workspaceName} 참여하기`}
      </button>
    </div>
  );
}
