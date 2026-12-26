-- Setup Schema for Vasu & Mini Memory Website

-- Enable UUID extension
create extension if not exists "uuid-ossp";

-- 1. Create tables

-- settings table
create table if not exists public.settings (
    key text primary key,
    value jsonb not null,
    updated_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- categories table
create table if not exists public.categories (
    id uuid primary key default uuid_generate_v4(),
    name text not null,
    slug text not null unique,
    color text default '#6366f1',
    created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- tags table
create table if not exists public.tags (
    id uuid primary key default uuid_generate_v4(),
    name text not null,
    slug text not null unique,
    created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- locations table
create table if not exists public.locations (
    id uuid primary key default uuid_generate_v4(),
    name text not null,
    latitude double precision not null,
    longitude double precision not null,
    created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- memories table
create table if not exists public.memories (
    id uuid primary key default uuid_generate_v4(),
    title text not null,
    description text,
    date date not null,
    category_id uuid references public.categories(id) on delete set null,
    location_id uuid references public.locations(id) on delete set null,
    cover_image text,
    cover_mode text default 'smart_crop' not null,
    cover_position jsonb default '{"x": 50, "y": 50}'::jsonb,
    favorite_flag boolean default false not null,
    views_count integer default 0 not null,
    display_order integer default 0 not null,
    featured_order integer default 0 not null,
    created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- junction table for memories & tags
create table if not exists public.memory_tags (
    memory_id uuid references public.memories(id) on delete cascade,
    tag_id uuid references public.tags(id) on delete cascade,
    primary key (memory_id, tag_id)
);

-- memory_images table
create table if not exists public.memory_images (
    id uuid primary key default uuid_generate_v4(),
    memory_id uuid references public.memories(id) on delete cascade not null,
    storage_path text not null,
    order_index integer default 0 not null,
    created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- memory_videos table
create table if not exists public.memory_videos (
    id uuid primary key default uuid_generate_v4(),
    memory_id uuid references public.memories(id) on delete cascade not null,
    storage_path text not null,
    thumbnail_path text,
    created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- scrapbook_pages table
create table if not exists public.scrapbook_pages (
    id uuid primary key default uuid_generate_v4(),
    title text not null,
    theme text default 'classic' not null,
    layout_data jsonb not null, -- Stores position, scale, rotation of memory items
    created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- 2. Setup Row Level Security (RLS) policies

-- Enable RLS on all tables
alter table public.settings enable row level security;
alter table public.categories enable row level security;
alter table public.tags enable row level security;
alter table public.locations enable row level security;
alter table public.memories enable row level security;
alter table public.memory_tags enable row level security;
alter table public.memory_images enable row level security;
alter table public.memory_videos enable row level security;
alter table public.scrapbook_pages enable row level security;

-- Policies for public reading access (select)
create policy "Allow public read access on settings" on public.settings for select using (true);
create policy "Allow public read access on categories" on public.categories for select using (true);
create policy "Allow public read access on tags" on public.tags for select using (true);
create policy "Allow public read access on locations" on public.locations for select using (true);
create policy "Allow public read access on memories" on public.memories for select using (true);
create policy "Allow public read access on memory_tags" on public.memory_tags for select using (true);
create policy "Allow public read access on memory_images" on public.memory_images for select using (true);
create policy "Allow public read access on memory_videos" on public.memory_videos for select using (true);
create policy "Allow public read access on scrapbook_pages" on public.scrapbook_pages for select using (true);

-- Policies for authenticated admin write access (insert, update, delete)
-- settings policies
create policy "Allow admin full access on settings" on public.settings for all to authenticated using (true) with check (true);
-- categories policies
create policy "Allow admin full access on categories" on public.categories for all to authenticated using (true) with check (true);
-- tags policies
create policy "Allow admin full access on tags" on public.tags for all to authenticated using (true) with check (true);
-- locations policies
create policy "Allow admin full access on locations" on public.locations for all to authenticated using (true) with check (true);
-- memories policies
create policy "Allow admin full access on memories" on public.memories for all to authenticated using (true) with check (true);
-- memory_tags policies
create policy "Allow admin full access on memory_tags" on public.memory_tags for all to authenticated using (true) with check (true);
-- memory_images policies
create policy "Allow admin full access on memory_images" on public.memory_images for all to authenticated using (true) with check (true);
-- memory_videos policies
create policy "Allow admin full access on memory_videos" on public.memory_videos for all to authenticated using (true) with check (true);
-- scrapbook_pages policies
create policy "Allow admin full access on scrapbook_pages" on public.scrapbook_pages for all to authenticated using (true) with check (true);


-- 3. Storage buckets configuration
insert into storage.buckets (id, name, public) values ('photos', 'photos', true) on conflict (id) do nothing;
insert into storage.buckets (id, name, public) values ('videos', 'videos', true) on conflict (id) do nothing;
insert into storage.buckets (id, name, public) values ('thumbnails', 'thumbnails', true) on conflict (id) do nothing;
insert into storage.buckets (id, name, public) values ('covers', 'covers', true) on conflict (id) do nothing;

-- Storage policies
-- Allow public select access to all buckets
create policy "Allow public select access on storage.objects" on storage.objects for select using (
    bucket_id in ('photos', 'videos', 'thumbnails', 'covers')
);

-- Allow authenticated insert/update/delete access to all buckets
create policy "Allow authenticated upload access on storage.objects" on storage.objects for insert to authenticated with check (
    bucket_id in ('photos', 'videos', 'thumbnails', 'covers')
);
create policy "Allow authenticated update access on storage.objects" on storage.objects for update to authenticated using (
    bucket_id in ('photos', 'videos', 'thumbnails', 'covers')
);
create policy "Allow authenticated delete access on storage.objects" on storage.objects for delete to authenticated using (
    bucket_id in ('photos', 'videos', 'thumbnails', 'covers')
);

-- Seed initial default settings
insert into public.settings (key, value) values (
    'friendship_settings',
    '{"start_date": null, "welcome_message": "Welcome to our memory universe. Dedicated to our dynamic friendship journey.", "anniversary_message": "Celebrating another milestone together!"}'
) on conflict (key) do nothing;

-- Migration: Add display_order and featured_order columns (run on existing databases)
-- ALTER TABLE public.memories ADD COLUMN IF NOT EXISTS display_order integer DEFAULT 0 NOT NULL;
-- ALTER TABLE public.memories ADD COLUMN IF NOT EXISTS featured_order integer DEFAULT 0 NOT NULL;
-- ALTER TABLE public.memories ADD COLUMN IF NOT EXISTS cover_mode text DEFAULT 'smart_crop' NOT NULL;
-- ALTER TABLE public.memories ADD COLUMN IF NOT EXISTS cover_position jsonb DEFAULT '{"x": 50, "y": 50}'::jsonb;

-- Seed featured settings
insert into public.settings (key, value) values (
    'featured_settings',
    '{"mode": "auto", "interval": 12, "sort_mode": "custom"}'
) on conflict (key) do nothing;
