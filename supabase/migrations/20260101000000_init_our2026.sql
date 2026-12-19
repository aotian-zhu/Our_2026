-- ============================================================================
-- Our 2026 — A Year We Shared
-- Complete Initial Database Schema, RLS Policies, RPCs & Storage Policies
-- ============================================================================
-- How to run:
--   1. Create a Supabase project (https://supabase.com/dashboard).
--   2. Enable Anonymous Sign-Ins: Authentication -> Sign In / Providers -> Anonymous Sign-Ins -> ON.
--   3. Open SQL Editor -> New Query -> paste this entire file -> Run.
--   4. Create your admin user in Authentication -> Users (email + password),
--      copy the User UUID, and insert it into public.admin_users:
--        INSERT INTO public.admin_users (user_id) VALUES ('YOUR-ADMIN-USER-UUID');
-- ============================================================================

-- Ensure pgcrypto is available for gen_random_uuid()
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ----------------------------------------------------------------------------
-- 1. Admin Users Table (strictly managed via SQL Editor / Service Role ONLY)
-- ----------------------------------------------------------------------------
-- Regular users (anon & authenticated) CANNOT read, insert, update, or delete
-- rows in this table. Client code only calls public.is_admin() which returns
-- a boolean for the current auth.uid().
CREATE TABLE IF NOT EXISTS public.admin_users (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.admin_users ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.admin_users FROM PUBLIC, anon, authenticated;

-- Helper: check if the current authenticated user is a site creator / admin
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(
    EXISTS (
      SELECT 1
      FROM public.admin_users
      WHERE user_id = auth.uid()
    ),
    false
  );
$$;

GRANT EXECUTE ON FUNCTION public.is_admin() TO anon, authenticated;

-- ----------------------------------------------------------------------------
-- 2. Shared updated_at Trigger Function
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

-- ----------------------------------------------------------------------------
-- 3. Contributors Profiles (minimal display_name only — NO personal homepages)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name text NOT NULL CHECK (char_length(btrim(display_name)) BETWEEN 1 AND 50),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

DROP TRIGGER IF EXISTS trg_profiles_updated_at ON public.profiles;
CREATE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

-- Anyone can read display_name (no emails/private data are stored here)
DROP POLICY IF EXISTS "profiles_select_all" ON public.profiles;
CREATE POLICY "profiles_select_all"
  ON public.profiles FOR SELECT
  TO anon, authenticated
  USING (true);

-- Authenticated (including anonymous auth) users can create only their own profile
DROP POLICY IF EXISTS "profiles_insert_own" ON public.profiles;
CREATE POLICY "profiles_insert_own"
  ON public.profiles FOR INSERT
  TO authenticated
  WITH CHECK (id = auth.uid());

-- Users can update only their own profile display_name
DROP POLICY IF EXISTS "profiles_update_own" ON public.profiles;
CREATE POLICY "profiles_update_own"
  ON public.profiles FOR UPDATE
  TO authenticated
  USING (id = auth.uid())
  WITH CHECK (id = auth.uid());

-- ----------------------------------------------------------------------------
-- 4. Parts (Independent Memory Stories)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.parts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  author_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title text NOT NULL CHECK (char_length(btrim(title)) BETWEEN 1 AND 120),
  content text NOT NULL DEFAULT '' CHECK (char_length(content) <= 10000),
  month integer NOT NULL CHECK (month BETWEEN 1 AND 12),
  event_date date,
  visibility text NOT NULL DEFAULT 'PUBLIC' CHECK (visibility IN ('PUBLIC', 'PRIVATE')),
  cover_media_id uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_parts_month_visibility_date
  ON public.parts (month, visibility, event_date DESC NULLS LAST, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_parts_author_id
  ON public.parts (author_id);
CREATE INDEX IF NOT EXISTS idx_parts_created_at
  ON public.parts (created_at DESC);

DROP TRIGGER IF EXISTS trg_parts_updated_at ON public.parts;
CREATE TRIGGER trg_parts_updated_at
  BEFORE UPDATE ON public.parts
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- Prevent non-admin users from reassigning author_id on update
CREATE OR REPLACE FUNCTION public.protect_author_id()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.author_id <> OLD.author_id AND NOT public.is_admin() THEN
    RAISE EXCEPTION 'Cannot change author_id';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_parts_protect_author ON public.parts;
CREATE TRIGGER trg_parts_protect_author
  BEFORE UPDATE ON public.parts
  FOR EACH ROW
  EXECUTE FUNCTION public.protect_author_id();

-- ----------------------------------------------------------------------------
-- 5. Media (Photos & Videos belonging to a Part)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.media (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  part_id uuid NOT NULL REFERENCES public.parts(id) ON DELETE CASCADE,
  uploader_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  storage_path text NOT NULL UNIQUE,
  thumb_path text,
  media_type text NOT NULL CHECK (media_type IN ('IMAGE', 'VIDEO')),
  mime_type text,
  file_name text NOT NULL CHECK (char_length(file_name) BETWEEN 1 AND 255),
  file_size bigint NOT NULL CHECK (file_size > 0 AND file_size <= 52428800),
  width integer,
  height integer,
  duration_sec numeric,
  display_order integer NOT NULL DEFAULT 0,
  caption text CHECK (caption IS NULL OR char_length(caption) <= 500),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_media_part_order
  ON public.media (part_id, display_order ASC, created_at ASC);
CREATE INDEX IF NOT EXISTS idx_media_uploader_id
  ON public.media (uploader_id);

-- Add cover_media_id FK on parts after media table exists
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'fk_parts_cover_media'
  ) THEN
    ALTER TABLE public.parts
      ADD CONSTRAINT fk_parts_cover_media
      FOREIGN KEY (cover_media_id)
      REFERENCES public.media(id)
      ON DELETE SET NULL;
  END IF;
END $$;

-- Ensure cover_media_id actually belongs to the same Part
CREATE OR REPLACE FUNCTION public.validate_part_cover_media()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.cover_media_id IS NOT NULL THEN
    IF NOT EXISTS (
      SELECT 1 FROM public.media
      WHERE id = NEW.cover_media_id AND part_id = NEW.id
    ) THEN
      RAISE EXCEPTION 'cover_media_id must belong to the same part';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_parts_validate_cover ON public.parts;
CREATE TRIGGER trg_parts_validate_cover
  BEFORE INSERT OR UPDATE OF cover_media_id ON public.parts
  FOR EACH ROW
  EXECUTE FUNCTION public.validate_part_cover_media();

-- ----------------------------------------------------------------------------
-- 6. Comments (Supports PUBLIC and PRIVATE visibility)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.comments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  part_id uuid NOT NULL REFERENCES public.parts(id) ON DELETE CASCADE,
  author_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  content text NOT NULL CHECK (char_length(btrim(content)) BETWEEN 1 AND 2000),
  visibility text NOT NULL DEFAULT 'PUBLIC' CHECK (visibility IN ('PUBLIC', 'PRIVATE')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_comments_part_created
  ON public.comments (part_id, created_at ASC);
CREATE INDEX IF NOT EXISTS idx_comments_author_id
  ON public.comments (author_id);

DROP TRIGGER IF EXISTS trg_comments_updated_at ON public.comments;
CREATE TRIGGER trg_comments_updated_at
  BEFORE UPDATE ON public.comments
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_comments_protect_author ON public.comments;
CREATE TRIGGER trg_comments_protect_author
  BEFORE UPDATE ON public.comments
  FOR EACH ROW
  EXECUTE FUNCTION public.protect_author_id();

-- ----------------------------------------------------------------------------
-- 7. Permission Helper Functions (Used by RLS & Storage Policies)
-- ----------------------------------------------------------------------------
-- Safely parses a Part UUID from storage object path: "{part_uuid}/{filename}"
CREATE OR REPLACE FUNCTION public.try_parse_part_uuid(object_name text)
RETURNS uuid
LANGUAGE plpgsql
IMMUTABLE
AS $$
DECLARE
  first_segment text;
BEGIN
  first_segment := split_part(object_name, '/', 1);
  IF first_segment ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN
    RETURN first_segment::uuid;
  END IF;
  RETURN NULL;
END;
$$;

-- Check whether current user can VIEW a given Part
CREATE OR REPLACE FUNCTION public.can_view_part(p_part_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT CASE
    WHEN p_part_id IS NULL THEN false
    ELSE EXISTS (
      SELECT 1
      FROM public.parts p
      WHERE p.id = p_part_id
        AND (
          p.visibility = 'PUBLIC'
          OR p.author_id = auth.uid()
          OR public.is_admin()
        )
    )
  END;
$$;

-- Check whether current user can EDIT/DELETE a given Part
CREATE OR REPLACE FUNCTION public.can_edit_part(p_part_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT CASE
    WHEN p_part_id IS NULL THEN false
    ELSE EXISTS (
      SELECT 1
      FROM public.parts p
      WHERE p.id = p_part_id
        AND (
          p.author_id = auth.uid()
          OR public.is_admin()
        )
    )
  END;
$$;

GRANT EXECUTE ON FUNCTION public.try_parse_part_uuid(text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.can_view_part(uuid) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.can_edit_part(uuid) TO anon, authenticated;

-- ----------------------------------------------------------------------------
-- 8. Row Level Security — public.parts
-- ----------------------------------------------------------------------------
ALTER TABLE public.parts ENABLE ROW LEVEL SECURITY;

-- Public parts are visible to everyone; Private parts only to author & admin
DROP POLICY IF EXISTS "parts_select_visible" ON public.parts;
CREATE POLICY "parts_select_visible"
  ON public.parts FOR SELECT
  TO anon, authenticated
  USING (
    visibility = 'PUBLIC'
    OR author_id = auth.uid()
    OR public.is_admin()
  );

-- Authenticated (including anonymous auth) users create Parts only under their own auth.uid()
DROP POLICY IF EXISTS "parts_insert_own" ON public.parts;
CREATE POLICY "parts_insert_own"
  ON public.parts FOR INSERT
  TO authenticated
  WITH CHECK (author_id = auth.uid());

-- Author or admin can update
DROP POLICY IF EXISTS "parts_update_own_or_admin" ON public.parts;
CREATE POLICY "parts_update_own_or_admin"
  ON public.parts FOR UPDATE
  TO authenticated
  USING (author_id = auth.uid() OR public.is_admin())
  WITH CHECK (author_id = auth.uid() OR public.is_admin());

-- Author or admin can delete
DROP POLICY IF EXISTS "parts_delete_own_or_admin" ON public.parts;
CREATE POLICY "parts_delete_own_or_admin"
  ON public.parts FOR DELETE
  TO authenticated
  USING (author_id = auth.uid() OR public.is_admin());

-- ----------------------------------------------------------------------------
-- 9. Row Level Security — public.media
-- ----------------------------------------------------------------------------
ALTER TABLE public.media ENABLE ROW LEVEL SECURITY;

-- Media strictly inherits its parent Part's visibility
DROP POLICY IF EXISTS "media_select_visible" ON public.media;
CREATE POLICY "media_select_visible"
  ON public.media FOR SELECT
  TO anon, authenticated
  USING (public.can_view_part(part_id));

-- Only users who can edit the Part can attach media (and uploader_id must be auth.uid())
DROP POLICY IF EXISTS "media_insert_own_part" ON public.media;
CREATE POLICY "media_insert_own_part"
  ON public.media FOR INSERT
  TO authenticated
  WITH CHECK (
    uploader_id = auth.uid()
    AND public.can_edit_part(part_id)
  );

-- Only Part owner or admin can reorder / update captions
DROP POLICY IF EXISTS "media_update_own_part" ON public.media;
CREATE POLICY "media_update_own_part"
  ON public.media FOR UPDATE
  TO authenticated
  USING (public.can_edit_part(part_id))
  WITH CHECK (public.can_edit_part(part_id));

-- Only Part owner or admin can delete media
DROP POLICY IF EXISTS "media_delete_own_part" ON public.media;
CREATE POLICY "media_delete_own_part"
  ON public.media FOR DELETE
  TO authenticated
  USING (public.can_edit_part(part_id));

-- ----------------------------------------------------------------------------
-- 10. Row Level Security — public.comments
-- ----------------------------------------------------------------------------
ALTER TABLE public.comments ENABLE ROW LEVEL SECURITY;

-- Comments are visible ONLY if:
--   1. The viewer is allowed to view the parent Part (no leakage from Private Parts!)
--   2. The comment is PUBLIC, OR authored by current user, OR current user is admin.
DROP POLICY IF EXISTS "comments_select_visible" ON public.comments;
CREATE POLICY "comments_select_visible"
  ON public.comments FOR SELECT
  TO anon, authenticated
  USING (
    public.can_view_part(part_id)
    AND (
      visibility = 'PUBLIC'
      OR author_id = auth.uid()
      OR public.is_admin()
    )
  );

-- Authenticated users can comment ONLY on Parts they have permission to view
DROP POLICY IF EXISTS "comments_insert_visible_part" ON public.comments;
CREATE POLICY "comments_insert_visible_part"
  ON public.comments FOR INSERT
  TO authenticated
  WITH CHECK (
    author_id = auth.uid()
    AND public.can_view_part(part_id)
  );

-- Only comment author or admin can edit a comment
DROP POLICY IF EXISTS "comments_update_own_or_admin" ON public.comments;
CREATE POLICY "comments_update_own_or_admin"
  ON public.comments FOR UPDATE
  TO authenticated
  USING (author_id = auth.uid() OR public.is_admin())
  WITH CHECK (author_id = auth.uid() OR public.is_admin());

-- Only comment author or admin can delete a comment
DROP POLICY IF EXISTS "comments_delete_own_or_admin" ON public.comments;
CREATE POLICY "comments_delete_own_or_admin"
  ON public.comments FOR DELETE
  TO authenticated
  USING (author_id = auth.uid() OR public.is_admin());

-- ----------------------------------------------------------------------------
-- 11. Month Bubble Counts RPC (SECURITY INVOKER -> respects Parts RLS!)
-- ----------------------------------------------------------------------------
-- Ordinary visitors only count Public Parts.
-- Anonymous participants count Public Parts + their own Private Parts.
-- Site creator counts ALL Parts.
-- Private Parts are NEVER leaked via bubble size or totals.
CREATE OR REPLACE FUNCTION public.get_month_counts()
RETURNS TABLE(month integer, part_count bigint)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
  SELECT m.month, count(p.id)::bigint AS part_count
  FROM generate_series(1, 12) AS m(month)
  LEFT JOIN public.parts p ON p.month = m.month
  GROUP BY m.month
  ORDER BY m.month;
$$;

GRANT EXECUTE ON FUNCTION public.get_month_counts() TO anon, authenticated;

-- ----------------------------------------------------------------------------
-- 12. Batch Reorder Media RPC (persists gallery order atomically)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.reorder_part_media(p_part_id uuid, p_media_ids uuid[])
RETURNS void
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_idx integer := 0;
  v_media_id uuid;
BEGIN
  IF NOT public.can_edit_part(p_part_id) THEN
    RAISE EXCEPTION 'Permission denied';
  END IF;

  FOREACH v_media_id IN ARRAY p_media_ids LOOP
    UPDATE public.media
    SET display_order = v_idx
    WHERE id = v_media_id AND part_id = p_part_id;
    v_idx := v_idx + 1;
  END LOOP;
END;
$$;

GRANT EXECUTE ON FUNCTION public.reorder_part_media(uuid, uuid[]) TO authenticated;

-- ----------------------------------------------------------------------------
-- 13. Private Storage Bucket & Storage RLS Policies
-- ----------------------------------------------------------------------------
-- IMPORTANT: Bucket is PRIVATE (public = false).
-- Direct unauthenticated /object/public/ URLs are ALWAYS blocked.
-- Access uses short-lived Signed URLs verified against storage.objects SELECT RLS.
-- When a Part switches from PUBLIC to PRIVATE, media immediately becomes
-- inaccessible to unauthorized visitors.
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'memories',
  'memories',
  false,
  52428800, -- 50 MB max per file
  ARRAY[
    'image/jpeg',
    'image/png',
    'image/webp',
    'image/gif',
    'image/heic',
    'image/heif',
    'video/mp4',
    'video/webm',
    'video/quicktime'
  ]
)
ON CONFLICT (id) DO UPDATE SET
  public = false,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- Storage SELECT: inherit parent Part's visibility
DROP POLICY IF EXISTS "memories_storage_select" ON storage.objects;
CREATE POLICY "memories_storage_select"
  ON storage.objects FOR SELECT
  TO anon, authenticated
  USING (
    bucket_id = 'memories'
    AND public.can_view_part(public.try_parse_part_uuid(name))
  );

-- Storage INSERT: only Part owner or admin can upload into "{part_id}/..."
DROP POLICY IF EXISTS "memories_storage_insert" ON storage.objects;
CREATE POLICY "memories_storage_insert"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'memories'
    AND public.can_edit_part(public.try_parse_part_uuid(name))
  );

-- Storage UPDATE: only Part owner or admin can replace files in "{part_id}/..."
DROP POLICY IF EXISTS "memories_storage_update" ON storage.objects;
CREATE POLICY "memories_storage_update"
  ON storage.objects FOR UPDATE
  TO authenticated
  USING (
    bucket_id = 'memories'
    AND public.can_edit_part(public.try_parse_part_uuid(name))
  )
  WITH CHECK (
    bucket_id = 'memories'
    AND public.can_edit_part(public.try_parse_part_uuid(name))
  );

-- Storage DELETE: only Part owner or admin can delete files in "{part_id}/..."
DROP POLICY IF EXISTS "memories_storage_delete" ON storage.objects;
CREATE POLICY "memories_storage_delete"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'memories'
    AND public.can_edit_part(public.try_parse_part_uuid(name))
  );
