"use client";

import { forwardRef, useEffect, useImperativeHandle, useState } from "react";

export interface MentionItem {
  id: string;
  label: string;
}

interface Props {
  items: MentionItem[];
  command: (item: { id: string; label: string }) => void;
}

export const MentionList = forwardRef<
  { onKeyDown: (e: KeyboardEvent) => boolean },
  Props
>(function MentionList({ items, command }, ref) {
  const [selectedIndex, setSelectedIndex] = useState(0);

  useEffect(() => setSelectedIndex(0), [items]);

  function select(index: number) {
    const item = items[index];
    if (item) command({ id: item.id, label: item.label });
  }

  useImperativeHandle(ref, () => ({
    onKeyDown(e: KeyboardEvent) {
      if (e.key === "ArrowUp") {
        setSelectedIndex((i) => (i + items.length - 1) % items.length);
        return true;
      }
      if (e.key === "ArrowDown") {
        setSelectedIndex((i) => (i + 1) % items.length);
        return true;
      }
      if (e.key === "Enter") {
        select(selectedIndex);
        return true;
      }
      return false;
    },
  }));

  if (!items.length) {
    return (
      <div className="bg-white border border-gray-200 rounded-lg shadow-lg py-2 px-3 text-sm text-gray-400 min-w-36">
        멤버 없음
      </div>
    );
  }

  return (
    <div className="bg-white border border-gray-200 rounded-lg shadow-lg py-1 min-w-48 max-h-52 overflow-y-auto">
      {items.map((item, index) => (
        <button
          key={item.id}
          type="button"
          onMouseDown={(e) => {
            e.preventDefault(); // editor focus 유지
            select(index);
          }}
          className={`w-full text-left px-3 py-1.5 text-sm flex items-center gap-2 transition-colors ${
            index === selectedIndex
              ? "bg-purple-50 text-purple-900"
              : "hover:bg-gray-50"
          }`}
        >
          <span className="w-6 h-6 rounded-full bg-purple-600 text-white text-xs flex items-center justify-center font-bold flex-shrink-0">
            {item.label.charAt(0).toUpperCase()}
          </span>
          <span>{item.label}</span>
        </button>
      ))}
    </div>
  );
});
