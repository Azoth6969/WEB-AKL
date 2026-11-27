CREATE TYPE public.app_role AS ENUM ('admin', 'siswa');

CREATE TABLE public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  username TEXT UNIQUE NOT NULL,
  email TEXT NOT NULL,
  full_name TEXT NOT NULL DEFAULT '',
  kelas TEXT NOT NULL DEFAULT '',
  is_active BOOLEAN NOT NULL DEFAULT true,
  active_period TEXT NOT NULL DEFAULT to_char(now(), 'YYYY-MM'),
  company_name TEXT NOT NULL DEFAULT 'Perusahaan Jasa SMK AKL',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.user_roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role public.app_role NOT NULL DEFAULT 'siswa',
  UNIQUE (user_id, role)
);

GRANT SELECT ON public.user_roles TO authenticated;
GRANT ALL ON public.user_roles TO service_role;

ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.has_role(_user_id UUID, _role public.app_role)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles
    WHERE user_id = _user_id
      AND role = _role
  )
$$;

CREATE POLICY "Pengguna dapat melihat profil sendiri"
ON public.profiles FOR SELECT TO authenticated
USING (auth.uid() = id OR public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Pengguna dapat memperbarui profil sendiri"
ON public.profiles FOR UPDATE TO authenticated
USING (auth.uid() = id OR public.has_role(auth.uid(), 'admin'))
WITH CHECK (auth.uid() = id OR public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admin dapat menghapus profil"
ON public.profiles FOR DELETE TO authenticated
USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Pengguna dapat melihat perannya sendiri"
ON public.user_roles FOR SELECT TO authenticated
USING (auth.uid() = user_id OR public.has_role(auth.uid(), 'admin'));

CREATE TABLE public.accounts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL,
  code TEXT NOT NULL,
  name TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN ('aset', 'liabilitas', 'ekuitas', 'pendapatan', 'beban', 'prive')),
  normal_balance TEXT NOT NULL CHECK (normal_balance IN ('debit', 'kredit')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, code)
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.accounts TO authenticated;
GRANT ALL ON public.accounts TO service_role;

ALTER TABLE public.accounts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Pengguna mengelola akun sendiri"
ON public.accounts FOR ALL TO authenticated
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);

CREATE TABLE public.journal_entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL,
  entry_type TEXT NOT NULL CHECK (entry_type IN ('umum', 'penyesuaian')),
  entry_date DATE NOT NULL,
  period TEXT NOT NULL,
  reference_no TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.journal_entries TO authenticated;
GRANT ALL ON public.journal_entries TO service_role;

ALTER TABLE public.journal_entries ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Pengguna mengelola jurnal sendiri"
ON public.journal_entries FOR ALL TO authenticated
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);

CREATE INDEX idx_journal_entries_user_type_period
ON public.journal_entries (user_id, entry_type, period, entry_date);

CREATE TABLE public.journal_lines (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  entry_id UUID NOT NULL REFERENCES public.journal_entries(id) ON DELETE CASCADE,
  user_id UUID NOT NULL,
  account_code TEXT NOT NULL,
  account_name TEXT NOT NULL,
  debit NUMERIC(18, 2) NOT NULL DEFAULT 0 CHECK (debit >= 0),
  kredit NUMERIC(18, 2) NOT NULL DEFAULT 0 CHECK (kredit >= 0),
  line_order INT NOT NULL DEFAULT 0
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.journal_lines TO authenticated;
GRANT ALL ON public.journal_lines TO service_role;

ALTER TABLE public.journal_lines ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Pengguna mengelola baris jurnal sendiri"
ON public.journal_lines FOR ALL TO authenticated
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);

CREATE INDEX idx_journal_lines_entry ON public.journal_lines (entry_id, line_order);
CREATE INDEX idx_journal_lines_user ON public.journal_lines (user_id, account_code);

CREATE TABLE public.activity_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL,
  action TEXT NOT NULL,
  detail TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT ON public.activity_logs TO authenticated;
GRANT ALL ON public.activity_logs TO service_role;

ALTER TABLE public.activity_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Pengguna melihat aktivitas sendiri dan admin melihat semua"
ON public.activity_logs FOR SELECT TO authenticated
USING (auth.uid() = user_id OR public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Pengguna mencatat aktivitas sendiri"
ON public.activity_logs FOR INSERT TO authenticated
WITH CHECK (auth.uid() = user_id);

CREATE INDEX idx_activity_logs_user_created ON public.activity_logs (user_id, created_at DESC);

CREATE OR REPLACE FUNCTION public.seed_default_accounts(_user_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.accounts (user_id, code, name, category, normal_balance)
  VALUES
    (_user_id, '111', 'Kas', 'aset', 'debit'),
    (_user_id, '112', 'Piutang Usaha', 'aset', 'debit'),
    (_user_id, '113', 'Perlengkapan', 'aset', 'debit'),
    (_user_id, '114', 'Sewa Dibayar di Muka', 'aset', 'debit'),
    (_user_id, '115', 'Asuransi Dibayar di Muka', 'aset', 'debit'),
    (_user_id, '121', 'Peralatan', 'aset', 'debit'),
    (_user_id, '122', 'Akumulasi Penyusutan Peralatan', 'aset', 'kredit'),
    (_user_id, '211', 'Utang Usaha', 'liabilitas', 'kredit'),
    (_user_id, '212', 'Utang Gaji', 'liabilitas', 'kredit'),
    (_user_id, '213', 'Pendapatan Diterima di Muka', 'liabilitas', 'kredit'),
    (_user_id, '221', 'Utang Bank', 'liabilitas', 'kredit'),
    (_user_id, '311', 'Modal Pemilik', 'ekuitas', 'kredit'),
    (_user_id, '312', 'Prive Pemilik', 'prive', 'debit'),
    (_user_id, '411', 'Pendapatan Jasa', 'pendapatan', 'kredit'),
    (_user_id, '412', 'Pendapatan Lain-lain', 'pendapatan', 'kredit'),
    (_user_id, '511', 'Beban Gaji', 'beban', 'debit'),
    (_user_id, '512', 'Beban Sewa', 'beban', 'debit'),
    (_user_id, '513', 'Beban Listrik, Air & Telepon', 'beban', 'debit'),
    (_user_id, '514', 'Beban Perlengkapan', 'beban', 'debit'),
    (_user_id, '515', 'Beban Penyusutan Peralatan', 'beban', 'debit'),
    (_user_id, '516', 'Beban Asuransi', 'beban', 'debit'),
    (_user_id, '519', 'Beban Lain-lain', 'beban', 'debit')
  ON CONFLICT (user_id, code) DO NOTHING;
END;
$$;

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_username TEXT;
  v_full_name TEXT;
  v_kelas TEXT;
BEGIN
  v_username := COALESCE(
    NULLIF(TRIM(NEW.raw_user_meta_data->>'username'), ''),
    SPLIT_PART(NEW.email, '@', 1) || '_' || SUBSTR(NEW.id::TEXT, 1, 4)
  );
  v_full_name := COALESCE(NULLIF(TRIM(NEW.raw_user_meta_data->>'full_name'), ''), v_username);
  v_kelas := COALESCE(TRIM(NEW.raw_user_meta_data->>'kelas'), '');

  INSERT INTO public.profiles (id, username, email, full_name, kelas)
  VALUES (NEW.id, LOWER(v_username), NEW.email, v_full_name, v_kelas)
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.user_roles (user_id, role)
  VALUES (NEW.id, 'siswa')
  ON CONFLICT (user_id, role) DO NOTHING;

  PERFORM public.seed_default_accounts(NEW.id);

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
AFTER INSERT ON auth.users
FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();
