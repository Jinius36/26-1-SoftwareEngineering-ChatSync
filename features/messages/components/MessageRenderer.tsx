import React, { Fragment } from "react";

interface TextMark {
  type: string;
}

interface ContentNode {
  type: string;
  text?: string;
  marks?: TextMark[];
  content?: ContentNode[];
  attrs?: Record<string, unknown>;
}

function renderNode(node: ContentNode, key: number): React.ReactNode {
  switch (node.type) {
    case "doc":
      return (
        <Fragment key={key}>
          {node.content?.map((n, i) => renderNode(n, i))}
        </Fragment>
      );
    case "paragraph": {
      const children = node.content?.map((n, i) => renderNode(n, i)) ?? [];
      return (
        <p key={key} className="mb-0.5 last:mb-0 min-h-[1.25rem]">
          {children.length ? children : <br />}
        </p>
      );
    }
    case "text": {
      let el: React.ReactNode = node.text;
      const marks = node.marks ?? [];
      if (marks.some((m) => m.type === "bold"))
        el = <strong className="font-semibold">{el}</strong>;
      if (marks.some((m) => m.type === "italic"))
        el = <em className="italic">{el}</em>;
      if (marks.some((m) => m.type === "strike"))
        el = <s className="line-through">{el}</s>;
      if (marks.some((m) => m.type === "code"))
        el = (
          <code className="bg-gray-100 text-red-600 rounded px-1 text-[0.85em] font-mono">
            {el}
          </code>
        );
      return <Fragment key={key}>{el}</Fragment>;
    }
    case "hardBreak":
      return <br key={key} />;
    case "codeBlock": {
      const code = node.content?.map((n) => n.text ?? "").join("") ?? "";
      return (
        <pre
          key={key}
          className="bg-gray-900 text-gray-100 rounded-lg px-4 py-3 my-1 overflow-x-auto text-sm font-mono leading-relaxed"
        >
          <code>{code}</code>
        </pre>
      );
    }
    case "blockquote":
      return (
        <blockquote
          key={key}
          className="border-l-4 border-gray-300 pl-3 my-0.5 text-gray-600 italic"
        >
          {node.content?.map((n, i) => renderNode(n, i))}
        </blockquote>
      );
    case "bulletList":
      return (
        <ul key={key} className="list-disc pl-5 my-0.5 space-y-0.5">
          {node.content?.map((n, i) => renderNode(n, i))}
        </ul>
      );
    case "orderedList":
      return (
        <ol key={key} className="list-decimal pl-5 my-0.5 space-y-0.5">
          {node.content?.map((n, i) => renderNode(n, i))}
        </ol>
      );
    case "listItem":
      return (
        <li key={key}>{node.content?.map((n, i) => renderNode(n, i))}</li>
      );
    case "mention":
      return (
        <span
          key={key}
          className="bg-purple-100 text-purple-800 rounded px-1 font-medium cursor-pointer hover:bg-purple-200"
        >
          @{node.attrs?.label as string}
        </span>
      );
    default:
      return null;
  }
}

interface Props {
  body: unknown;
}

/**
 * Renders a message body — supports both:
 *  - legacy plain text  { text: "..." }
 *  - tiptap JSONContent { type: "doc", content: [...] }
 */
export function MessageRenderer({ body }: Props) {
  // Legacy plain text
  if (
    typeof body === "object" &&
    body !== null &&
    "text" in body &&
    typeof (body as { text: unknown }).text === "string"
  ) {
    return (
      <p className="text-sm text-gray-800 whitespace-pre-wrap break-words leading-relaxed">
        {(body as { text: string }).text}
      </p>
    );
  }

  // Tiptap JSONContent
  if (
    typeof body === "object" &&
    body !== null &&
    "type" in body &&
    (body as { type: string }).type === "doc"
  ) {
    return (
      <div className="text-sm text-gray-800 leading-relaxed">
        {renderNode(body as ContentNode, 0)}
      </div>
    );
  }

  return null;
}
