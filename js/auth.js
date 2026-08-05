// =============================================
// auth.js — Pure database auth
// =============================================

const SESSION_KEY = 'blog_admin_session';
const SESSION_TTL = 86400000;
const SALT = 'blog-template-2026';

const Auth = {
  async hashPassword(password) {
    if (!password) return '';
    const data = new TextEncoder().encode(password + SALT);
    const buf = await crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('');
  },

  saveSession(profile) {
    S.profile = profile;
    S.userId = profile.id;
    localStorage.setItem(SESSION_KEY, JSON.stringify({ userId: profile.id, username: profile.username, ts: Date.now() }));
  },

  loadSession() {
    try {
      const raw = localStorage.getItem(SESSION_KEY);
      if (!raw) return null;
      const data = JSON.parse(raw);
      if (Date.now() - data.ts > SESSION_TTL) { localStorage.removeItem(SESSION_KEY); return null; }
      return data;
    } catch (e) { return null; }
  },

  clearSession() { S.profile = null; S.userId = null; localStorage.removeItem(SESSION_KEY); },

  async restoreSession() {
    const saved = this.loadSession();
    if (!saved) return false;
    const profile = await dbGet('authors', saved.userId);
    if (!profile || !profile.is_active) { this.clearSession(); return false; }
    S.profile = profile;
    S.userId = profile.id;
    return true;
  },

  // LOGIN: if password_hash empty → login without password
  async signIn(username, password) {
    const uname = username.toLowerCase();
    // Try exact match first, then case-insensitive
    let profile = await dbGetByCol('authors', 'username', uname);
    if (!profile) {
      try {
        const { data } = await S.db.from('authors').select('*').ilike('username', uname).limit(1).single();
        profile = data || null;
      } catch (e) {}
    }
    if (!profile) return { error: { message: 'Author not found.' } };
    if (!profile.is_active) return { error: { message: 'Account is disabled.' } };

    if (!profile.password_hash) {
      this.saveSession(profile);
      return { data: { user: profile }, error: null };
    }

    const hash = await this.hashPassword(password);
    if (profile.password_hash !== hash) return { error: { message: 'Incorrect password.' } };

    this.saveSession(profile);
    return { data: { user: profile }, error: null };
  },

  signOut() { this.clearSession(); },

  async updatePassword(newPassword) {
    const hash = await this.hashPassword(newPassword);
    const { error } = await dbUpdate('authors', S.userId, { password_hash: hash });
    if (error) return { error };
    S.profile = await dbGet('authors', S.userId);
    return { error: null };
  },

  // CREATE AUTHOR — only username needed
  async createAuthor(username) {
    try {
      const uname = username.toLowerCase().replace(/[^a-z0-9-_]/g, '-');
      const id = crypto.randomUUID ? crypto.randomUUID() :
        'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
          const r = Math.random() * 16 | 0; return (c === 'x' ? r : (r & 0x3 | 0x8)).toString(16);
        });
      const { error } = await S.db.from('authors').upsert({
        id, username: uname, name: uname, password_hash: '', account_type: 'author', is_active: true
      });
      if (error) return { data: null, error: { message: error.message } };
      return { data: { user: { id, username: uname } }, error: null };
    } catch (e) { return { data: null, error: { message: e.message || String(e) } }; }
  },

  async adminResetPassword(userId, newPassword) {
    const hash = await this.hashPassword(newPassword);
    await dbUpdate('authors', userId, { password_hash: hash });
    return { error: null };
  }
};
