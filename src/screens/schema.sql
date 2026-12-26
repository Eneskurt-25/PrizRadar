create table public.favorites (
  id uuid not null default gen_random_uuid (),
  user_id uuid not null,
  spot_id uuid not null,
  created_at timestamp with time zone not null default now(),
  constraint favorites_pkey primary key (id),
  constraint favorites_user_id_spot_id_key unique (user_id, spot_id),
  constraint favorites_spot_id_fkey foreign KEY (spot_id) references spots (id) on delete CASCADE,
  constraint favorites_user_id_fkey foreign KEY (user_id) references auth.users (id) on delete CASCADE
) TABLESPACE pg_default;

create table public.spot_logs (
  id uuid not null default gen_random_uuid (),
  spot_id uuid not null,
  user_id uuid not null,
  user_name text not null default 'Öğrenci'::text,
  occupancy text not null,
  outlet_status text not null,
  noise_level text not null,
  wifi_quality text not null,
  note text null,
  created_at timestamp with time zone not null default now(),
  constraint spot_logs_pkey primary key (id),
  constraint spot_logs_spot_id_fkey foreign KEY (spot_id) references spots (id) on delete CASCADE,
  constraint spot_logs_user_id_fkey foreign KEY (user_id) references auth.users (id) on delete CASCADE
) TABLESPACE pg_default;


create table public.spots (
  id uuid not null default gen_random_uuid (),
  user_id uuid not null,
  creator_name text not null default 'Öğrenci'::text,
  name text not null,
  category text not null default 'Kütüphane'::text,
  description text null,
  address_note text null,
  image_url text null,
  latitude double precision null,
  longitude double precision null,
  occupancy text not null default 'Orta'::text,
  outlet_status text not null default 'Duvar Kenarı'::text,
  noise_level text not null default 'Normal'::text,
  wifi_quality text not null default 'İdare Eder'::text,
  is_open_late boolean not null default false,
  active_studiers integer not null default 0,
  last_status_at timestamp with time zone not null default now(),
  created_at timestamp with time zone not null default now(),
  constraint spots_pkey primary key (id),
  constraint spots_user_id_fkey foreign KEY (user_id) references auth.users (id) on delete CASCADE
) TABLESPACE pg_default;

create table public.study_sessions (
  id uuid not null default gen_random_uuid (),
  spot_id uuid not null,
  spot_name text not null,
  user_id uuid not null,
  duration_minutes integer not null default 25,
  created_at timestamp with time zone not null default now(),
  constraint study_sessions_pkey primary key (id),
  constraint study_sessions_spot_id_fkey foreign KEY (spot_id) references spots (id) on delete CASCADE,
  constraint study_sessions_user_id_fkey foreign KEY (user_id) references auth.users (id) on delete CASCADE
) TABLESPACE pg_default;