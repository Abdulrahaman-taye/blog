-- =============================================
-- Blog Template — Complete Schema
-- Pure database. No Supabase Auth.
-- Run ENTIRE file in SQL Editor at once
-- =============================================

-- AUTHORS (source of truth for login)
CREATE TABLE IF NOT EXISTS authors (
  id UUID PRIMARY KEY,
  username TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL DEFAULT '',
  password_hash TEXT DEFAULT '',
  real_email TEXT DEFAULT '',
  avatar TEXT,
  bio TEXT,
  role TEXT,
  specialization TEXT,
  account_type TEXT DEFAULT 'author',
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- SITE SETTINGS
CREATE TABLE IF NOT EXISTS site_settings (
  id INTEGER PRIMARY KEY DEFAULT 1,
  site JSONB DEFAULT '{}',
  themes JSONB DEFAULT '{}',
  seo JSONB DEFAULT '{}',
  social JSONB DEFAULT '{}',
  footer JSONB DEFAULT '{}',
  contact JSONB DEFAULT '{}',
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- CATEGORIES
CREATE TABLE IF NOT EXISTS categories (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  icon TEXT,
  description TEXT,
  type TEXT DEFAULT 'blog',
  sort_order INTEGER DEFAULT 0,
  hidden BOOLEAN DEFAULT FALSE,
  system_locked BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- SUBTOPICS
CREATE TABLE IF NOT EXISTS subtopics (
  id TEXT PRIMARY KEY,
  category_id TEXT REFERENCES categories(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT,
  type TEXT DEFAULT 'blog',
  sort_order INTEGER DEFAULT 0,
  hidden BOOLEAN DEFAULT FALSE,
  system_locked BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- POSTS
CREATE TABLE IF NOT EXISTS posts (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  excerpt TEXT,
  content TEXT DEFAULT '',
  category TEXT NOT NULL,
  subtopic TEXT,
  author UUID,
  published_date DATE DEFAULT CURRENT_DATE,
  tags TEXT[] DEFAULT '{}',
  featured_image TEXT,
  featured_image_alt TEXT,
  is_featured BOOLEAN DEFAULT FALSE,
  is_published BOOLEAN DEFAULT TRUE,
  is_draft BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- DOWNLOADS
CREATE TABLE IF NOT EXISTS downloads (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT,
  file_url TEXT,
  file_format TEXT,
  file_size TEXT,
  thumbnail TEXT,
  tags TEXT[] DEFAULT '{}',
  sort_order INTEGER DEFAULT 0,
  is_published BOOLEAN DEFAULT TRUE,
  system_locked BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- GLOSSARY
CREATE TABLE IF NOT EXISTS glossary (
  id SERIAL PRIMARY KEY,
  word TEXT NOT NULL,
  definition TEXT NOT NULL,
  sort_order INTEGER DEFAULT 0,
  system_locked BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- FAQ CATEGORIES
CREATE TABLE IF NOT EXISTS faq_categories (
  id SERIAL PRIMARY KEY,
  category TEXT NOT NULL UNIQUE,
  sort_order INTEGER DEFAULT 0,
  system_locked BOOLEAN DEFAULT FALSE
);

-- FAQs
CREATE TABLE IF NOT EXISTS faqs (
  id SERIAL PRIMARY KEY,
  category_id INTEGER REFERENCES faq_categories(id) ON DELETE CASCADE,
  question TEXT NOT NULL,
  answer TEXT NOT NULL,
  tags TEXT[] DEFAULT '{}',
  sort_order INTEGER DEFAULT 0,
  system_locked BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ABOUT
CREATE TABLE IF NOT EXISTS about (
  id INTEGER PRIMARY KEY DEFAULT 1,
  title TEXT,
  subtitle TEXT,
  body TEXT DEFAULT '',
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- CONTACT MESSAGES
CREATE TABLE IF NOT EXISTS contact_messages (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  message TEXT NOT NULL,
  is_read BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- NEWSLETTER SUBSCRIBERS
CREATE TABLE IF NOT EXISTS newsletter_subscribers (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- =============================================
-- ROW LEVEL SECURITY
-- =============================================
DO $$ DECLARE t TEXT; BEGIN
  FOR t IN SELECT unnest(ARRAY[
    'authors','site_settings','categories','subtopics','posts',
    'downloads','glossary','faq_categories','faqs','about',
    'contact_messages','newsletter_subscribers'
  ]) LOOP
    EXECUTE 'ALTER TABLE ' || t || ' ENABLE ROW LEVEL SECURITY';
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'Public read' AND tablename = t) THEN
      EXECUTE 'CREATE POLICY "Public read" ON ' || t || ' FOR SELECT USING (true)';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'Public write' AND tablename = t) THEN
      EXECUTE 'CREATE POLICY "Public write" ON ' || t || ' FOR ALL USING (true) WITH CHECK (true)';
    END IF;
  END LOOP;
END $$;

-- =============================================
-- STORAGE BUCKETS
-- =============================================
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types) VALUES
('site-assets', 'site-assets', true, 10485760, ARRAY['image/jpeg','image/png','image/webp','image/gif','image/svg+xml']),
('post-images', 'post-images', true, 5242880, ARRAY['image/jpeg','image/png','image/webp','image/gif','image/svg+xml']),
('author-avatars', 'author-avatars', true, 2097152, ARRAY['image/jpeg','image/png','image/webp']),
('download-files', 'download-files', true, 104857600, ARRAY['application/pdf','image/jpeg','image/png','image/webp','image/gif','image/svg+xml','audio/mpeg','video/mp4','application/zip'])
ON CONFLICT (id) DO UPDATE SET file_size_limit = EXCLUDED.file_size_limit, allowed_mime_types = EXCLUDED.allowed_mime_types;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'Public read storage') THEN
    CREATE POLICY "Public read storage" ON storage.objects FOR SELECT USING (true);
    CREATE POLICY "Public upload storage" ON storage.objects FOR INSERT WITH CHECK (true);
    CREATE POLICY "Public delete storage" ON storage.objects FOR DELETE USING (true);
  END IF;
END $$;

-- =============================================
-- INDEXES
-- =============================================
CREATE INDEX IF NOT EXISTS idx_authors_username ON authors(username);
CREATE INDEX IF NOT EXISTS idx_authors_email ON authors(real_email);
CREATE INDEX IF NOT EXISTS idx_posts_category ON posts(category);
CREATE INDEX IF NOT EXISTS idx_posts_author ON posts(author);
CREATE INDEX IF NOT EXISTS idx_posts_published ON posts(is_published, published_date DESC);
CREATE INDEX IF NOT EXISTS idx_subtopics_cat ON subtopics(category_id);

-- =============================================
-- SEED DATA
-- =============================================
INSERT INTO categories (id, title, icon, description, type, sort_order, hidden, system_locked) VALUES
('default', 'Blog', 'edit', 'Default blog category', 'blog', 1, false, false),
('downloads', 'Downloads', 'download', 'Downloadable resources', 'downloads', 2, false, true),
('glossary', 'Glossary', 'book', 'Terms and definitions', 'glossary', 3, false, true),
('faqs', 'FAQs', 'help', 'Frequently asked questions', 'faqs', 4, false, true),
('about', 'About', 'info', 'About us', 'about', 5, false, true)
ON CONFLICT (id) DO NOTHING;

INSERT INTO subtopics (id, category_id, title, description, type, sort_order, hidden, system_locked) VALUES
('default-contents', 'default', 'Default Contents', 'General blog posts', 'blog', 1, false, false)
ON CONFLICT (id) DO NOTHING;

INSERT INTO site_settings (id, site, themes, seo, social, footer, contact) VALUES (1,
'{"name":"My Blog","tagline":"Your blog tagline","description":"A blog platform.","logo":"","favicon":"","hero_image":"","hero_title":"Welcome","hero_subtitle":"Start writing and sharing your ideas."}',
'{"light":{"primary":"#3b82f6","secondary":"#60a5fa","accent":"#f59e0b","background":"#ffffff","surface":"#f8fafc","text":"#1e293b","text_secondary":"#64748b","border":"#e2e8f0"},"dark":{"primary":"#60a5fa","secondary":"#93c5fd","accent":"#fbbf24","background":"#0f172a","surface":"#1e293b","text":"#f1f5f9","text_secondary":"#94a3b8","border":"#334155"}}',
'{"title":"My Blog","description":"A blog platform","keywords":"blog"}',
'{}',
'{"copyright":"© 2026 My Blog."}',
'{"email":"","web3forms_key":""}'
) ON CONFLICT (id) DO NOTHING;

INSERT INTO about (id, title, subtitle, body) VALUES (1, 'About', 'Learn more about us', '') ON CONFLICT (id) DO NOTHING;
