"use client";

import { getPublicUrl, formatFileSize } from "@/features/files/client";
import type { FileRecord } from "@/features/files/schema";

interface Props {
  files: FileRecord[];
}

export function FileAttachments({ files }: Props) {
  if (files.length === 0) return null;

  return (
    <div className="mt-1.5 flex flex-wrap gap-2">
      {files.map((file) => {
        const url = getPublicUrl(file.storage_path);
        const isImage = file.mime_type.startsWith("image/");

        if (isImage) {
          return (
            <a
              key={file.id}
              href={url}
              target="_blank"
              rel="noopener noreferrer"
              className="block rounded-lg overflow-hidden border border-gray-200 hover:opacity-90 transition-opacity"
              style={{ maxWidth: 320 }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={url}
                alt={file.filename}
                className="max-w-full max-h-64 object-contain bg-gray-50"
                loading="lazy"
              />
              <div className="px-2 py-1 bg-white border-t border-gray-100">
                <p className="text-xs text-gray-500 truncate">
                  {file.filename} · {formatFileSize(file.size_bytes)}
                </p>
              </div>
            </a>
          );
        }

        return (
          <a
            key={file.id}
            href={url}
            download={file.filename}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-2 bg-gray-50 hover:bg-gray-100 border border-gray-200 rounded-lg px-3 py-2 max-w-xs transition-colors"
          >
            <FileIcon mimeType={file.mime_type} />
            <div className="flex-1 min-w-0">
              <p className="text-xs font-medium text-gray-800 truncate">{file.filename}</p>
              <p className="text-[10px] text-gray-400">{formatFileSize(file.size_bytes)}</p>
            </div>
            <svg xmlns="http://www.w3.org/2000/svg" className="h-3.5 w-3.5 text-gray-400 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
            </svg>
          </a>
        );
      })}
    </div>
  );
}

function FileIcon({ mimeType }: { mimeType: string }) {
  const colorClass =
    mimeType === "application/pdf"
      ? "text-red-500"
      : mimeType.startsWith("text/") || mimeType === "application/json"
      ? "text-blue-500"
      : mimeType.startsWith("video/")
      ? "text-purple-500"
      : "text-gray-500";

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      className={`h-8 w-8 flex-shrink-0 ${colorClass}`}
      fill="none"
      viewBox="0 0 24 24"
      stroke="currentColor"
      strokeWidth={1.5}
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
      />
    </svg>
  );
}
