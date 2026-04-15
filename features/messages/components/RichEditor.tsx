"use client";

import { useRef, useState, useCallback, useMemo, useEffect } from "react";
import { useEditor, EditorContent } from "@tiptap/react";
import { Extension } from "@tiptap/core";
import StarterKit from "@tiptap/starter-kit";
import Placeholder from "@tiptap/extension-placeholder";
import MentionExt from "@tiptap/extension-mention";
import type { JSONContent } from "@tiptap/core";
import type { SuggestionProps, SuggestionKeyDownProps } from "@tiptap/suggestion";
import { createClient } from "@/lib/supabase/client";
import { MentionList, type MentionItem } from "./MentionList";

interface Props {
  workspaceId: string;
  placeholder?: string;
  initialContent?: JSONContent;
  /** files 는 파일 첨부가 활성화된 경우에만 채워진다 (스레드/편집 모드는 빈 배열) */
  onSubmit: (body: JSONContent, files: File[]) => void;
  submitLabel?: string;
  autoFocus?: boolean;
  /** false 면 파일 첨부 버튼과 드래그앤드롭 비활성 */
  enableFiles?: boolean;
}

const ACCEPTED_TYPES = [
  "image/",
  "video/",
  "application/pdf",
  "text/",
  "application/json",
  "application/zip",
  "application/x-tar",
];

function isAccepted(type: string) {
  return ACCEPTED_TYPES.some((prefix) => type.startsWith(prefix));
}

export function RichEditor({
  workspaceId,
  placeholder,
  initialContent,
  onSubmit,
  submitLabel = "전송",
  autoFocus = false,
  enableFiles = false,
}: Props) {
  const [suggestion, setSuggestion] = useState<{
    items: MentionItem[];
    command: (item: { id: string; label: string }) => void;
    position: { left: number; top: number };
  } | null>(null);

  const [pendingFiles, setPendingFiles] = useState<File[]>([]);
  const [dragging, setDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // refs: extension closure 내에서 항상 최신 값 참조
  const setSuggestionRef = useRef(setSuggestion);
  setSuggestionRef.current = setSuggestion;

  const onSubmitRef = useRef(onSubmit);
  onSubmitRef.current = onSubmit;

  const pendingFilesRef = useRef(pendingFiles);
  pendingFilesRef.current = pendingFiles;

  // suggestion이 열려 있는지 동기적으로 추적 (Enter 키 판단용)
  const suggestionActiveRef = useRef(false);
  suggestionActiveRef.current = !!suggestion;

  const mentionListRef = useRef<{ onKeyDown: (e: KeyboardEvent) => boolean }>(null);

  const fetchMembers = useCallback(
    async (query: string): Promise<MentionItem[]> => {
      const supabase = createClient();
      const { data: members } = await supabase
        .from("workspace_members")
        .select("user_id")
        .eq("workspace_id", workspaceId);

      if (!members?.length) return [];
      const userIds = members.map((m) => m.user_id);

      const { data: profiles } = await supabase
        .from("user_profiles")
        .select("id, display_name")
        .in("id", userIds)
        .ilike("display_name", `%${query}%`)
        .limit(10);

      return (profiles ?? []).map((p) => ({ id: p.id, label: p.display_name }));
    },
    [workspaceId]
  );

  const submitExtension = useMemo(
    () =>
      Extension.create({
        name: "submit_on_enter",
        addKeyboardShortcuts() {
          return {
            Enter: ({ editor }) => {
              if (suggestionActiveRef.current) return false;
              if (editor.isEmpty && pendingFilesRef.current.length === 0) return false;
              onSubmitRef.current(editor.getJSON(), pendingFilesRef.current);
              editor.commands.clearContent(true);
              editor.commands.focus();
              setPendingFiles([]);
              return true;
            },
          };
        },
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  const editor = useEditor({
    extensions: [
      StarterKit,
      Placeholder.configure({
        placeholder: placeholder ?? "메시지를 입력하세요…  (@로 멘션)",
      }),
      MentionExt.configure({
        HTMLAttributes: { class: "mention" },
        suggestion: {
          items: async ({ query }: { query: string }) => fetchMembers(query),
          render: () => ({
            onStart(props: SuggestionProps<MentionItem>) {
              const rect = props.clientRect?.();
              setSuggestionRef.current({
                items: props.items,
                command: props.command,
                position: {
                  left: rect?.left ?? 0,
                  top: (rect?.bottom ?? 0) + 4,
                },
              });
            },
            onUpdate(props: SuggestionProps<MentionItem>) {
              const rect = props.clientRect?.();
              setSuggestionRef.current({
                items: props.items,
                command: props.command,
                position: {
                  left: rect?.left ?? 0,
                  top: (rect?.bottom ?? 0) + 4,
                },
              });
            },
            onExit() {
              setSuggestionRef.current(null);
            },
            onKeyDown({ event }: SuggestionKeyDownProps) {
              if (event.key === "Escape") {
                setSuggestionRef.current(null);
                return true;
              }
              return mentionListRef.current?.onKeyDown(event) ?? false;
            },
          }),
        },
      }),
      submitExtension,
    ],
    content: initialContent ?? "",
    immediatelyRender: false,
    autofocus: autoFocus,
  });

  function handleButtonSubmit() {
    if (!editor || (editor.isEmpty && pendingFiles.length === 0)) return;
    onSubmitRef.current(editor.getJSON(), pendingFiles);
    editor.commands.clearContent(true);
    editor.commands.focus();
    setPendingFiles([]);
  }

  function addFiles(newFiles: FileList | File[]) {
    const arr = Array.from(newFiles).filter(
      (f) => isAccepted(f.type) && f.size <= 50 * 1024 * 1024
    );
    setPendingFiles((prev) => {
      const existing = new Set(prev.map((f) => f.name + f.size));
      return [...prev, ...arr.filter((f) => !existing.has(f.name + f.size))];
    });
  }

  function removeFile(index: number) {
    setPendingFiles((prev) => prev.filter((_, i) => i !== index));
  }

  function handleDragOver(e: React.DragEvent) {
    if (!enableFiles) return;
    e.preventDefault();
    setDragging(true);
  }

  function handleDragLeave() {
    setDragging(false);
  }

  function handleDrop(e: React.DragEvent) {
    if (!enableFiles) return;
    e.preventDefault();
    setDragging(false);
    if (e.dataTransfer.files.length > 0) addFiles(e.dataTransfer.files);
  }

  return (
    <div
      className="relative"
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      <div
        className={`border rounded-lg overflow-hidden transition-all ${
          dragging
            ? "border-purple-500 ring-2 ring-purple-300 bg-purple-50"
            : "border-gray-300 focus-within:border-gray-400 focus-within:ring-1 focus-within:ring-gray-300"
        }`}
      >
        {/* 첨부 파일 미리보기 */}
        {pendingFiles.length > 0 && (
          <div className="flex flex-wrap gap-2 px-3 pt-2">
            {pendingFiles.map((file, i) => (
              <FilePill key={i} file={file} onRemove={() => removeFile(i)} />
            ))}
          </div>
        )}

        <EditorContent
          editor={editor}
          className="px-3 py-2.5 min-h-[40px] max-h-[200px] overflow-y-auto text-sm rich-editor"
        />

        {/* 툴바 */}
        <div className="flex items-center justify-between px-3 py-1.5 border-t border-gray-100 bg-gray-50">
          <div className="flex items-center gap-3 text-xs text-gray-400">
            <button
              type="button"
              title="굵게 (Ctrl+B)"
              className="font-bold hover:text-gray-700 transition-colors"
              onMouseDown={(e) => {
                e.preventDefault();
                editor?.chain().focus().toggleBold().run();
              }}
            >
              B
            </button>
            <button
              type="button"
              title="기울임 (Ctrl+I)"
              className="italic hover:text-gray-700 transition-colors"
              onMouseDown={(e) => {
                e.preventDefault();
                editor?.chain().focus().toggleItalic().run();
              }}
            >
              I
            </button>
            <button
              type="button"
              title="인라인 코드"
              className="font-mono hover:text-gray-700 transition-colors text-[11px]"
              onMouseDown={(e) => {
                e.preventDefault();
                editor?.chain().focus().toggleCode().run();
              }}
            >
              {"<>"}
            </button>
            <button
              type="button"
              title="코드 블록"
              className="font-mono hover:text-gray-700 transition-colors text-[11px]"
              onMouseDown={(e) => {
                e.preventDefault();
                editor?.chain().focus().toggleCodeBlock().run();
              }}
            >
              {"```"}
            </button>

            {enableFiles && (
              <>
                <span className="text-gray-300 select-none">|</span>
                <button
                  type="button"
                  title="파일 첨부"
                  className="hover:text-gray-700 transition-colors flex items-center gap-0.5"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    fileInputRef.current?.click();
                  }}
                >
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M15.172 7l-6.586 6.586a2 2 0 102.828 2.828l6.414-6.586a4 4 0 00-5.656-5.656l-6.415 6.585a6 6 0 108.486 8.486L20.5 13" />
                  </svg>
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  multiple
                  className="hidden"
                  onChange={(e) => {
                    if (e.target.files) addFiles(e.target.files);
                    e.target.value = "";
                  }}
                />
              </>
            )}

            <span className="hidden sm:inline text-gray-300 select-none">|</span>
            <span className="hidden sm:inline select-none">
              Enter 전송 · Shift+Enter 줄바꿈
            </span>
          </div>
          <button
            type="button"
            onClick={handleButtonSubmit}
            className="px-3 py-1 bg-purple-600 text-white text-xs rounded font-medium hover:bg-purple-700 disabled:opacity-50 transition-colors"
          >
            {submitLabel}
          </button>
        </div>
      </div>

      {/* 드래그 오버레이 */}
      {dragging && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <p className="text-purple-600 text-sm font-medium bg-purple-50/80 px-4 py-2 rounded-lg">
            파일을 여기에 놓으세요
          </p>
        </div>
      )}

      {/* @멘션 드롭다운 */}
      {suggestion && (
        <div
          style={{
            position: "fixed",
            left: suggestion.position.left,
            top: suggestion.position.top,
            zIndex: 9999,
          }}
        >
          <MentionList
            ref={mentionListRef}
            items={suggestion.items}
            command={(item) => {
              suggestion.command(item);
              setSuggestion(null);
            }}
          />
        </div>
      )}
    </div>
  );
}

function FilePill({ file, onRemove }: { file: File; onRemove: () => void }) {
  const isImage = file.type.startsWith("image/");
  const previewUrl = useMemo(
    () => (isImage ? URL.createObjectURL(file) : null),
    // file identity is stable per-attachment; re-running only when file changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [file]
  );
  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const sizeStr =
    file.size < 1024 * 1024
      ? `${(file.size / 1024).toFixed(0)} KB`
      : `${(file.size / 1024 / 1024).toFixed(1)} MB`;

  return (
    <div className="relative group flex items-center gap-1.5 bg-gray-100 border border-gray-200 rounded-lg overflow-hidden pr-2 max-w-[160px]">
      {isImage && previewUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={previewUrl}
          alt={file.name}
          className="w-10 h-10 object-cover flex-shrink-0"
        />
      ) : (
        <div className="w-10 h-10 flex items-center justify-center bg-gray-200 flex-shrink-0">
          <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-gray-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
          </svg>
        </div>
      )}
      <div className="flex-1 min-w-0 py-1">
        <p className="text-xs text-gray-700 truncate leading-tight">{file.name}</p>
        <p className="text-[10px] text-gray-400">{sizeStr}</p>
      </div>
      <button
        type="button"
        onClick={onRemove}
        className="flex-shrink-0 text-gray-400 hover:text-gray-600 leading-none"
      >
        ×
      </button>
    </div>
  );
}
