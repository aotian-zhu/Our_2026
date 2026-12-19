-- Enforce the range on new writes without scanning or changing existing rows.
ALTER TABLE public.parts
  ADD CONSTRAINT parts_event_date_2026_check
  CHECK (event_date IS NULL OR event_date BETWEEN DATE '2026-01-01' AND DATE '2026-12-31')
  NOT VALID;
