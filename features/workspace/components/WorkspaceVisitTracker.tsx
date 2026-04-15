"use client";

import { useEffect } from "react";
import { recordVisit } from "../actions";

export function WorkspaceVisitTracker({ workspaceId }: { workspaceId: string }) {
  useEffect(() => {
    recordVisit(workspaceId);
  }, [workspaceId]);
  return null;
}
