-- Bootstrap admin role for the configured admin phone.
--
-- This is meant for small, single-admin deployments.
-- It allows the configured admin (by phone) to self-promote using a shared secret.

CREATE OR REPLACE FUNCTION public.bootstrap_admin(secret text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  telefone_db text;
  telefone_norm text;
  admin_norm text;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'not authenticated';
  END IF;

  IF secret IS NULL OR secret <> '14082012' THEN
    RAISE EXCEPTION 'invalid secret';
  END IF;

  SELECT telefone INTO telefone_db
  FROM public.profiles
  WHERE user_id = auth.uid();

  telefone_norm := regexp_replace(coalesce(telefone_db, ''), '\\D', '', 'g');
  admin_norm := regexp_replace('1998908-3955', '\\D', '', 'g');

  IF telefone_norm <> admin_norm THEN
    RAISE EXCEPTION 'invalid phone';
  END IF;

  INSERT INTO public.user_roles (user_id, role)
  VALUES (auth.uid(), 'admin')
  ON CONFLICT (user_id, role) DO NOTHING;
END;
$$;

REVOKE ALL ON FUNCTION public.bootstrap_admin(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.bootstrap_admin(text) TO authenticated;
