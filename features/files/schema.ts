import { z } from "zod";

export const FileRecordSchema = z.object({
  id: z.string().uuid(),
  message_id: z.string().uuid().nullable(),
  uploaded_by: z.string().uuid(),
  storage_path: z.string(),
  filename: z.string(),
  mime_type: z.string(),
  size_bytes: z.number(),
  created_at: z.string(),
});

export type FileRecord = z.infer<typeof FileRecordSchema>;

/** 업로드 완료 후 DB insert 에 필요한 데이터 */
export type FileInsertData = {
  storage_path: string;
  filename: string;
  mime_type: string;
  size_bytes: number;
};
