BEGIN;

-- Existing rows predate draft tracking, so preserve their current visibility.
-- Future inserts fail closed unless explicitly published.
ALTER TABLE public.parts ADD COLUMN is_published boolean NOT NULL DEFAULT true;
ALTER TABLE public.parts ALTER COLUMN is_published SET DEFAULT false;

DROP POLICY IF EXISTS "parts_select_visible" ON public.parts;
CREATE POLICY "parts_select_visible"
  ON public.parts FOR SELECT
  TO anon, authenticated
  USING (
    (is_published AND visibility = 'PUBLIC')
    OR author_id = auth.uid()
    OR public.is_admin()
  );

-- Media, comments and memories Storage SELECT policies already call this
-- helper. Owner/admin access remains available for editing and uploading.
CREATE OR REPLACE FUNCTION public.can_view_part(p_part_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.parts p
    WHERE p.id = p_part_id
      AND (
        (p.is_published AND p.visibility = 'PUBLIC')
        OR p.author_id = auth.uid()
        OR public.is_admin()
      )
  );
$$;

-- Even viewers who can edit drafts shouldn't count them as published stories.
-- SECURITY INVOKER still applies the caller's RLS to published private rows.
CREATE OR REPLACE FUNCTION public.get_month_counts()
RETURNS TABLE(month integer, part_count bigint)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
  SELECT m.month, count(p.id)::bigint AS part_count
  FROM generate_series(1, 12) AS m(month)
  LEFT JOIN public.parts p ON p.month = m.month AND p.is_published
  GROUP BY m.month
  ORDER BY m.month;
$$;

COMMENT ON POLICY "memories_storage_select" ON storage.objects IS
  'Checks access when issuing signed URLs; previously issued signed URLs are not revoked by a visibility change.';

COMMIT;
