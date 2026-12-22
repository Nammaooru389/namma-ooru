


   
import React, { useEffect, useMemo, useState } from 'react';
import { supabase } from './supabase';

const categories = [
  { id: 'all', kn: 'ಎಲ್ಲವೂ', en: 'All', icon: '✦' },
  { id: 'shops', kn: 'ಅಂಗಡಿಗಳು', en: 'Shops', icon: '🏪' },
  { id: 'services', kn: 'ಸೇವೆಗಳು', en: 'Services', icon: '🛠️' },
  { id: 'jobs', kn: 'ಉದ್ಯೋಗ', en: 'Jobs', icon: '💼' },
  { id: 'buy_sell', kn: 'ಖರೀದಿ / ಮಾರಾಟ', en: 'Buy & Sell', icon: '🛍️' }
];

const emptyForm = {
  title: '',
  description: '',
  category: 'shops',
  area: 'ಸುಳ್ಯ',
  phone: ''
};

export default function App() {
  const [lang, setLang] = useState('kn');
  const [category, setCategory] = useState('all');
  const [items, setItems] = useState([]);
  const [adminItems, setAdminItems] = useState([]);
  const [search, setSearch] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [showLogin, setShowLogin] = useState(false);
  const [showAdmin, setShowAdmin] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [status, setStatus] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loginError, setLoginError] = useState('');
  const [session, setSession] = useState(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [loading, setLoading] = useState(false);

  const t = (kn, en) => lang === 'kn' ? kn : en;

  // Login session
  useEffect(() => {
    if (!supabase) return;

    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
    });

    const { data: listener } = supabase.auth.onAuthStateChange(
      (_event, newSession) => setSession(newSession)
    );

    return () => listener.subscription.unsubscribe();
  }, []);

  // Check whether logged-in user is the registered admin
  useEffect(() => {
    let active = true;

    async function checkAdmin() {
      setIsAdmin(false);

      if (!supabase || !session?.user) return;

      const { data, error } = await supabase
        .from('admin_users')
        .select('user_id')
        .eq('user_id', session.user.id)
        .maybeSingle();

      if (active) {
        setIsAdmin(!error && !!data);
      }
    }

    checkAdmin();
    return () => { active = false; };
  }, [session]);

  // Public website: approved listings only
  async function loadPublic() {
    if (!supabase) return;

    const { data, error } = await supabase
      .from('listings')
      .select('*')
      .eq('status', 'approved')
      .order('created_at', { ascending: false });

    if (!error) setItems(data || []);
  }

  // Admin: all listings including pending and rejected
  async function loadAdmin() {
    if (!supabase || !isAdmin) return;

    const { data, error } = await supabase
      .from('listings')
      .select('*')
      .order('created_at', { ascending: false });

    if (!error) setAdminItems(data || []);
    else setStatus(error.message);
  }

  useEffect(() => {
    loadPublic();
  }, []);

  useEffect(() => {
    if (isAdmin) loadAdmin();
  }, [isAdmin]);

  const visible = useMemo(
    () => items.filter(x =>
      (category === 'all' || x.category === category) &&
      (`${x.title} ${x.description || ''} ${x.area || ''}`)
        .toLowerCase().includes(search.toLowerCase())
    ),
    [items, category, search]
  );

  async function submit(e) {
    e.preventDefault();
    setStatus('');

    if (!form.title.trim() || !form.phone.trim()) {
      setStatus(t('ಹೆಸರು ಮತ್ತು ಫೋನ್ ಸಂಖ್ಯೆ ಕಡ್ಡಾಯ.', 'Title and phone are required.'));
      return;
    }

    if (!supabase) {
      setStatus('Supabase connection unavailable.');
      return;
    }

    setLoading(true);

    let result;

    if (editingId && isAdmin) {
      const old = adminItems.find(x => x.id === editingId);
      result = await supabase
        .from('listings')
        .update({ ...form, status: old?.status || 'pending' })
        .eq('id', editingId);
    } else {
      result = await supabase
        .from('listings')
        .insert([{ ...form, status: 'pending' }]);
    }

    setLoading(false);

    if (result.error) {
      setStatus(result.error.message);
      return;
    }

    setStatus(editingId
      ? t('ಮಾಹಿತಿ ತಿದ್ದುಪಡಿ ಯಶಸ್ವಿಯಾಗಿದೆ.', 'Listing updated.')
      : t('ನಿಮ್ಮ ಮಾಹಿತಿ Admin ಪರಿಶೀಲನೆಗೆ ಕಳುಹಿಸಲಾಗಿದೆ.', 'Submitted for admin approval.')
    );

    setForm(emptyForm);
    setEditingId(null);

    if (isAdmin) loadAdmin();
    loadPublic();

    if (!editingId) {
      setTimeout(() => setShowForm(false), 1800);
    }
  }

  async function login(e) {
    e.preventDefault();
    setLoginError('');

    if (!supabase) {
      setLoginError('Supabase connection unavailable.');
      return;
    }

    setLoading(true);

    const { error } = await supabase.auth.signInWithPassword({
      email,
      password
    });

    setLoading(false);

    if (error) {
      setLoginError(error.message);
      return;
    }

    setPassword('');
    setShowLogin(false);
    setShowAdmin(true);
  }

  async function logout() {
    await supabase.auth.signOut();
    setIsAdmin(false);
    setShowAdmin(false);
    setAdminItems([]);
  }

  async function changeStatus(id, newStatus) {
    if (!supabase || !isAdmin) return;

    const { error } = await supabase
      .from('listings')
      .update({ status: newStatus })
      .eq('id', id);

    if (error) {
      alert(error.message);
      return;
    }

    await loadAdmin();
    await loadPublic();
  }

  async function deleteListing(id) {
    if (!window.confirm('ಈ ಮಾಹಿತಿಯನ್ನು ಅಳಿಸಬೇಕೇ?')) return;

    const { error } = await supabase
      .from('listings')
      .delete()
      .eq('id', id);

    if (error) {
      alert(error.message);
      return;
    }

    await loadAdmin();
    await loadPublic();
  }

  function editListing(item) {
    setForm({
      title: item.title || '',
      description: item.description || '',
      category: item.category || 'shops',
      area: item.area || '',
      phone: item.phone || ''
    });
    setEditingId(item.id);
    setStatus('');
    setShowAdmin(false);
    setShowForm(true);
  }

  const countPending = adminItems.filter(x => x.status === 'pending').length;

  return (
    <div className="app">
      <header>
        <div className="brand">
          <div className="logo">ನಂ</div>
          <div>
            <strong>NAMMA OORU</strong>
            <small>ನಮ್ಮ ಊರು • ನಮ್ಮ ವ್ಯಾಪಾರ</small>
          </div>
        </div>

        <div style={{ display: 'flex', gap: 6 }}>
          <button
            className="lang"
            onClick={() => setLang(lang === 'kn' ? 'en' : 'kn')}
          >
            {lang === 'kn' ? 'ಕನ್ನಡ' : 'English'}
          </button>

          <button
            className="lang"
            onClick={() => isAdmin ? setShowAdmin(true) : setShowLogin(true)}
          >
            {isAdmin ? 'Admin' : 'Admin Login'}
          </button>
        </div>
      </header>

      <main>
        <section className="hero">
          <span className="eyebrow">
            {t('ಸುಳ್ಯ ತಾಲೂಕಿಗೆ ಮಾತ್ರ', 'MADE FOR SULLIA TALUK')}
          </span>
          <h1>
            {t('ನಿಮ್ಮ ಊರಿನ ಎಲ್ಲ ಮಾಹಿತಿ ಒಂದೇ ಕಡೆ!', 'Everything local, in one place!')}
          </h1>
          <p>
            {t(
              'ಸ್ಥಳೀಯ ಅಂಗಡಿಗಳು, ಸೇವೆಗಳು, ಉದ್ಯೋಗ ಮತ್ತು ಖರೀದಿ–ಮಾರಾಟ.',
              'Discover local shops, services, jobs and buy & sell listings.'
            )}
          </p>
          <button className="primary" onClick={() => {
            setEditingId(null);
            setForm(emptyForm);
            setStatus('');
            setShowForm(true);
          }}>
            ＋ {t('ನಿಮ್ಮ ಮಾಹಿತಿ ಸೇರಿಸಿ', 'Add your listing')}
          </button>
        </section>

        <div className="search">
          <span>⌕</span>
          <input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder={t('ಅಂಗಡಿ, ಸೇವೆ ಅಥವಾ ಉದ್ಯೋಗ ಹುಡುಕಿ...', 'Search shops, services or jobs...')}
          />
        </div>

        <nav className="cats">
          {categories.map(c => (
            <button
              key={c.id}
              className={category === c.id ? 'active' : ''}
              onClick={() => setCategory(c.id)}
            >
              <span>{c.icon}</span>{t(c.kn, c.en)}
            </button>
          ))}
        </nav>

        <div className="section-head">
          <div>
            <h2>{t('ಸುಳ್ಯದ ಸ್ಥಳೀಯ ಮಾಹಿತಿ', 'Local in Sullia')}</h2>
            <p>{t('ನಿಮ್ಮ ಸುತ್ತಮುತ್ತಲಿನ ಮಾಹಿತಿ ಕಂಡುಕೊಳ್ಳಿ', 'Find what you need nearby')}</p>
          </div>
          <span className="count">{visible.length} {t('ಮಾಹಿತಿ', 'listings')}</span>
        </div>

        <div className="cards">
          {visible.map(item => (
            <article className="listing" key={item.id}>
              <div className="listing-icon">
                {categories.find(c => c.id === item.category)?.icon || '📌'}
              </div>
              <div className="listing-body">
                <span className="tag">
                  {categories.find(c => c.id === item.category)?.[lang === 'kn' ? 'kn' : 'en'] || item.category}
                </span>
                <h3>{item.title}</h3>
                <p>{item.description}</p>
                <small>📍 {item.area || 'ಸುಳ್ಯ'}</small>
                <div className="actions">
                  <a href={`tel:${item.phone}`}>☎ {t('ಕರೆ ಮಾಡಿ', 'Call')}</a>
                  <a
                    target="_blank"
                    rel="noreferrer"
                    href={`https://wa.me/91${String(item.phone || '').replace(/\D/g, '').slice(-10)}`}
                  >
                    WhatsApp ↗
                  </a>
                </div>
              </div>
            </article>
          ))}
        </div>

        {!visible.length && (
          <div className="empty">
            🔎
            <p>{t('ಯಾವುದೇ ಅನುಮೋದಿತ ಮಾಹಿತಿ ಕಂಡುಬಂದಿಲ್ಲ.', 'No approved listings found.')}</p>
          </div>
        )}

        <section className="join">
          <h2>{t('ನಿಮ್ಮ ವ್ಯಾಪಾರವನ್ನು ಸುಳ್ಯದ ಜನರಿಗೆ ತಲುಪಿಸಿ', 'Reach people across Sullia')}</h2>
          <p>{t('ನಿಮ್ಮ ಅಂಗಡಿ, ಸೇವೆ ಅಥವಾ ಉದ್ಯೋಗ ಮಾಹಿತಿಯನ್ನು ಸೇರಿಸಿ.', 'Add your shop, service or job opening.')}</p>
          <button className="primary" onClick={() => {
            setEditingId(null);
            setForm(emptyForm);
            setStatus('');
            setShowForm(true);
          }}>
            {t('ಉಚಿತವಾಗಿ ಮಾಹಿತಿ ಸೇರಿಸಿ', 'Add listing')}
          </button>
        </section>
      </main>

      <footer>© {new Date().getFullYear()} NAMMA OORU · {t('ಸುಳ್ಯ ತಾಲೂಕು', 'Sullia Taluk')}</footer>

      {/* Listing submission / edit form */}
      {showForm && (
        <div className="overlay" onClick={() => setShowForm(false)}>
          <form className="modal" onClick={e => e.stopPropagation()} onSubmit={submit}>
            <button type="button" className="close" onClick={() => setShowForm(false)}>×</button>
            <h2>{editingId ? t('ಮಾಹಿತಿ ತಿದ್ದುಪಡಿ', 'Edit listing') : t('ಮಾಹಿತಿ ಸೇರಿಸಿ', 'Add a listing')}</h2>

            <label>{t('ಶೀರ್ಷಿಕೆ', 'Title')}
              <input required value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} />
            </label>

            <label>{t('ವಿವರಣೆ', 'Description')}
              <textarea value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} />
            </label>

            <label>{t('ವಿಭಾಗ', 'Category')}
              <select value={form.category} onChange={e => setForm({ ...form, category: e.target.value })}>
                {categories.slice(1).map(c => (
                  <option value={c.id} key={c.id}>{t(c.kn, c.en)}</option>
                ))}
              </select>
            </label>

            <label>{t('ಊರು / ಪ್ರದೇಶ', 'Area')}
              <input value={form.area} onChange={e => setForm({ ...form, area: e.target.value })} />
            </label>

            <label>{t('ಫೋನ್ ಸಂಖ್ಯೆ', 'Phone number')}
              <input required inputMode="tel" value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })} />
            </label>

            {status && <p className="status">{status}</p>}

            <button className="primary full" disabled={loading}>
              {loading ? 'Please wait...' : t('ಸಲ್ಲಿಸಿ', 'Submit')}
            </button>

            {!editingId && (
              <small>{t('ಪ್ರಕಟಿಸುವ ಮೊದಲು ನಿರ್ವಾಹಕರ ಪರಿಶೀಲನೆ ಅಗತ್ಯ.', 'Admin approval is required before publishing.')}</small>
            )}
          </form>
        </div>
      )}

      {/* Admin login */}
      {showLogin && (
        <div className="overlay" onClick={() => setShowLogin(false)}>
          <form className="modal" onClick={e => e.stopPropagation()} onSubmit={login}>
            <button type="button" className="close" onClick={() => setShowLogin(false)}>×</button>
            <h2>🔐 Admin Login</h2>

            <label>Email
              <input type="email" required value={email} onChange={e => setEmail(e.target.value)} />
            </label>

            <label>Password
              <input type="password" required value={password} onChange={e => setPassword(e.target.value)} />
            </label>

            {loginError && <p className="status">{loginError}</p>}

            <button className="primary full" disabled={loading}>
              {loading ? 'Logging in...' : 'Login'}
            </button>
          </form>
        </div>
      )}

      {/* Admin dashboard */}
      {showAdmin && (
        <div className="overlay" onClick={() => setShowAdmin(false)}>
          <section
            className="modal"
            onClick={e => e.stopPropagation()}
            style={{ maxHeight: '85vh', overflowY: 'auto' }}
          >
            <button className="close" onClick={() => setShowAdmin(false)}>×</button>

            <h2>🔐 Admin Dashboard</h2>

            {!isAdmin ? (
              <p>ಈ Account ಗೆ Admin ಅನುಮತಿ ಇಲ್ಲ.</p>
            ) : (
              <>
                <p>
                  Total: {adminItems.length} |
                  Pending: {countPending}
                </p>

                <button className="primary full" onClick={loadAdmin}>
                  ↻ Refresh Listings
                </button>

                {adminItems.map(item => (
                  <article
                    key={item.id}
                    style={{
                      border: '1px solid #ddd',
                      borderRadius: 12,
                      padding: 12,
                      marginTop: 12
                    }}
                  >
                    <h3>{item.title}</h3>
                    <p>{item.description}</p>
                    <p>📍 {item.area} · ☎ {item.phone}</p>

                    <p>
                      Status: <strong>{item.status}</strong>
                    </p>

                    {item.status !== 'approved' && (
                      <button
                        className="primary"
                        onClick={() => changeStatus(item.id, 'approved')}
                      >
                        ✓ Approve
                      </button>
                    )}

                    {item.status !== 'rejected' && (
                      <button
                        className="lang"
                        onClick={() => changeStatus(item.id, 'rejected')}
                      >
                        Reject
                      </button>
                    )}

                    <button className="lang" onClick={() => editListing(item)}>
                      Edit
                    </button>

                    <button className="lang" onClick={() => deleteListing(item.id)}>
                      Delete
                    </button>
                  </article>
                ))}

                {!adminItems.length && <p>No listings found.</p>}

                <button className="primary full" style={{ marginTop: 18 }} onClick={logout}>
                  Logout
                </button>
              </>
            )}
          </section>
        </div>
      )}
    </div>
  );
}

