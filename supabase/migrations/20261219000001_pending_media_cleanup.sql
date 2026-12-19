BEGIN;

-- These jobs survive the parent delete. Only database-derived paths are queued.
CREATE TABLE public.pending_media_cleanup (
  part_id uuid PRIMARY KEY,
  author_id uuid NOT NULL,
  paths text[] NOT NULL,
  part_deleted boolean NOT NULL DEFAULT false
);
ALTER TABLE public.pending_media_cleanup ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.pending_media_cleanup FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.pending_media_cleanup TO authenticated;
CREATE POLICY pending_media_cleanup_select ON public.pending_media_cleanup
  FOR SELECT TO authenticated USING (
    CASE WHEN part_deleted THEN author_id = auth.uid() OR public.is_admin()
      ELSE public.can_edit_part(part_id) END
  );

-- Preserve the original bucket policies; this only restores SELECT/DELETE for
-- exact queued paths after a parent is gone (never INSERT or UPDATE).
CREATE POLICY memories_pending_cleanup_select ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'memories' AND EXISTS (
    SELECT 1 FROM public.pending_media_cleanup q
    WHERE q.part_deleted AND q.part_id = public.try_parse_part_uuid(name) AND name = ANY(q.paths)
  ));
CREATE POLICY memories_pending_cleanup_delete ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'memories' AND EXISTS (
    SELECT 1 FROM public.pending_media_cleanup q
    WHERE q.part_deleted AND q.part_id = public.try_parse_part_uuid(name) AND name = ANY(q.paths)
  ));

CREATE FUNCTION public.queue_media_delete(p_part_id uuid, p_media_id uuid DEFAULT NULL)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  owner_id uuid;
  main_path text;
  preview_path text;
  pending_paths text[];
BEGIN
  IF auth.uid() IS NULL THEN RETURN false; END IF;
  SELECT author_id INTO owner_id FROM public.parts
    WHERE id = p_part_id AND (author_id = auth.uid() OR public.is_admin()) FOR UPDATE;
  IF NOT FOUND THEN
    IF p_media_id IS NULL AND EXISTS (
      SELECT 1 FROM public.pending_media_cleanup
      WHERE part_id = p_part_id AND part_deleted AND (author_id = auth.uid() OR public.is_admin())
    ) THEN RETURN true; END IF;
    RETURN false;
  END IF;
  IF auth.uid() IS NULL OR (owner_id <> auth.uid() AND NOT public.is_admin()) THEN
    RETURN false;
  END IF;

  IF p_media_id IS NULL THEN
    -- Include unreferenced objects already present, not the client's stale media list.
    SELECT ARRAY(SELECT name FROM storage.objects
      WHERE bucket_id = 'memories' AND name LIKE p_part_id::text || '/%') INTO pending_paths;
    DELETE FROM public.parts WHERE id = p_part_id;
  ELSE
    DELETE FROM public.media WHERE id = p_media_id AND part_id = p_part_id
      RETURNING storage_path, thumb_path INTO main_path, preview_path;
    IF NOT FOUND THEN RETURN false; END IF;
    SELECT ARRAY(SELECT DISTINCT path FROM unnest(ARRAY[main_path, preview_path]) AS paths(path)
      WHERE path LIKE p_part_id::text || '/%' AND NOT EXISTS (
        SELECT 1 FROM public.media m WHERE m.part_id = p_part_id
          AND (m.storage_path = path OR m.thumb_path = path)
      )) INTO pending_paths;
  END IF;

  INSERT INTO public.pending_media_cleanup AS q(part_id, author_id, paths, part_deleted)
  VALUES (p_part_id, owner_id, pending_paths, p_media_id IS NULL)
  ON CONFLICT (part_id) DO UPDATE SET
    paths = ARRAY(SELECT DISTINCT unnest(q.paths || EXCLUDED.paths)),
    part_deleted = EXCLUDED.part_deleted;
  RETURN true;
END;
$$;

CREATE FUNCTION public.finish_media_cleanup(p_part_id uuid)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  job public.pending_media_cleanup%ROWTYPE;
BEGIN
  SELECT * INTO job FROM public.pending_media_cleanup WHERE part_id = p_part_id FOR UPDATE;
  IF NOT FOUND THEN RETURN true; END IF;
  IF auth.uid() IS NULL OR NOT (CASE WHEN job.part_deleted THEN
    job.author_id = auth.uid() OR public.is_admin()
    ELSE public.can_edit_part(p_part_id) END) THEN RETURN false; END IF;
  -- Storage remove may report success for missing or RLS-filtered objects.
  IF EXISTS (SELECT 1 FROM storage.objects
    WHERE bucket_id = 'memories' AND name = ANY(job.paths)) THEN RETURN false; END IF;
  DELETE FROM public.pending_media_cleanup WHERE part_id = p_part_id;
  RETURN true;
END;
$$;

REVOKE ALL ON FUNCTION public.queue_media_delete(uuid, uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.finish_media_cleanup(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.queue_media_delete(uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.finish_media_cleanup(uuid) TO authenticated;

COMMIT;
