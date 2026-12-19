export type Visibility = 'PUBLIC' | 'PRIVATE';
export type MediaType = 'IMAGE' | 'VIDEO';

export interface Profile {
  id: string;
  display_name: string;
  created_at: string;
  updated_at: string;
}

export interface PartRow {
  id: string;
  author_id: string;
  title: string;
  content: string;
  month: number;
  event_date: string | null;
  visibility: Visibility;
  is_published: boolean;
  cover_media_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface MediaRow {
  id: string;
  part_id: string;
  uploader_id: string;
  storage_path: string;
  thumb_path: string | null;
  media_type: MediaType;
  mime_type: string | null;
  file_name: string;
  file_size: number;
  width: number | null;
  height: number | null;
  duration_sec: number | null;
  display_order: number;
  caption: string | null;
  created_at: string;
}

export interface CommentRow {
  id: string;
  part_id: string;
  author_id: string;
  content: string;
  visibility: Visibility;
  created_at: string;
  updated_at: string;
}

export interface PartWithMeta extends PartRow {
  author_name: string;
  cover_media?: MediaRow | null;
  media_count?: number;
}

export interface CommentWithAuthor extends CommentRow {
  author_name: string;
}

export interface MonthCount {
  month: number;
  part_count: number;
}
