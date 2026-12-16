-- DompetKu: skema database Supabase (PostgreSQL)
-- DISUSUN ULANG dari kode JavaScript, BUKAN salinan database asli.
-- Jalankan hanya pada project Supabase BARU/KOSONG, lewat menu SQL Editor.

-- 1. TABEL
create table public.profiles (
    id         uuid primary key references auth.users (id) on delete cascade,
    name       text not null,
    email      text not null,
    role       text not null default 'user' check (role in ('user','admin')),
    created_at timestamptz not null default now()
);

create table public.categories (
    id         uuid primary key default gen_random_uuid(),
    user_id    uuid references public.profiles (id) on delete cascade, -- kosong = kategori global
    name       text not null,
    type       text not null check (type in ('pemasukan','pengeluaran')),
    created_at timestamptz not null default now()
);

create table public.transactions (
    id               uuid primary key default gen_random_uuid(),
    user_id          uuid not null references public.profiles (id) on delete cascade,
    category_id      uuid references public.categories (id) on delete set null,
    type             text not null check (type in ('pemasukan','pengeluaran')),
    amount           numeric(15,2) not null check (amount > 0),
    transaction_date date not null,
    description      text not null,
    note             text,
    created_at       timestamptz not null default now()
);

-- 2. PROFIL OTOMATIS SAAT DAFTAR
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
    insert into profiles (id, name, email)
    values (new.id, coalesce(new.raw_user_meta_data->>'name', split_part(new.email,'@',1)), new.email);
    return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
for each row execute function public.handle_new_user();

-- 3. FUNGSI ADMIN
create function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
    select exists (select 1 from profiles where id = auth.uid() and role = 'admin')
$$;

create function public.admin_delete_user(target uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
    if not is_admin() then raise exception 'permission denied'; end if;
    delete from auth.users where id = target;
end $$;

-- 4. HAK AKSES (Row Level Security)
alter table public.profiles     enable row level security;
alter table public.categories   enable row level security;
alter table public.transactions enable row level security;

revoke all on public.profiles, public.categories, public.transactions from anon, authenticated;
grant select on public.profiles to authenticated;
grant update (name) on public.profiles to authenticated; -- role tidak bisa diubah dari web
grant select, insert, update, delete on public.categories, public.transactions to authenticated;

create policy profil_lihat on public.profiles for select to authenticated
    using (id = auth.uid() or public.is_admin());
create policy profil_ubah on public.profiles for update to authenticated
    using (id = auth.uid() or public.is_admin());

create policy kategori_lihat on public.categories for select to authenticated
    using (user_id is null or user_id = auth.uid() or public.is_admin());
create policy kategori_kelola on public.categories for all to authenticated
    using (user_id = auth.uid() or public.is_admin())
    with check (user_id = auth.uid() or public.is_admin());

create policy transaksi_sendiri on public.transactions for all to authenticated
    using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy transaksi_admin_lihat on public.transactions for select to authenticated
    using (public.is_admin());
create policy transaksi_admin_hapus on public.transactions for delete to authenticated
    using (public.is_admin());

-- 5. KATEGORI AWAL
insert into public.categories (name, type) values
    ('Gaji','pemasukan'), ('Bonus','pemasukan'), ('Lainnya','pemasukan'),
    ('Makanan','pengeluaran'), ('Transportasi','pengeluaran'), ('Tagihan','pengeluaran'), ('Lainnya','pengeluaran');

-- Menjadikan akun sebagai admin (jalankan setelah akun itu mendaftar):
-- update public.profiles set role = 'admin' where email = 'email_admin@contoh.com';
