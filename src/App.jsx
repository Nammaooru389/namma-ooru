
import React, { useEffect, useMemo, useState } from 'react';
import { supabase } from './supabase';

const BUCKET = 'listing-images';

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
  const [imageFile, setImageFile] = useState(null);
const [imagePreview, setImagePreview] = useState('');
  const [photo, setPhoto] = useState(null);
  const [preview, setPreview] = useState('');
  const [editingId, setEditingId] = useState(null);

  const [status, setStatus] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loginError, setLoginError] = useState('');

  const [session, setSession] = useState(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [loading, setLoading] = useState(false);

  const t = (kn, en) => lang === 'kn' ? kn : en;

  // Authentication session
  useEffect(() => {
    if (!supabase) return;

    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
    });

    const { data: listener } =
      supabase.auth.onAuthStateChange((_event, newSession) => {
        setSession(newSession);
      });

    return () => listener.subscription.unsubscribe();
  }, []);

  // Verify admin account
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

    return () => {
      active = false;
    };
  }, [session]);

  // Load approved listings for public
  async function loadPublic() {
    if (!supabase) return;

    const { data, error } = await supabase
      .from('listings')
      .select('*')
      .eq('status', 'approved')
      .order('created_at', { ascending: false });

    if (!error) {
      setItems(data || []);
    } else {
      console.error('Public listings:', error.message);
    }
  }

  // Load all listings for admin
  async function loadAdmin() {
    if (!supabase || !isAdmin) return;

    const { data, error } = await supabase
      .from('listings')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) {
      setStatus(error.message);
      return;
    }

    setAdminItems(data || []);
  }

  useEffect(() => {
    loadPublic();
  }, []);

  useEffect(() => {
    if (isAdmin) loadAdmin();
  }, [isAdmin]);

  // Search and category filter
  const visible = useMemo(() => {
    return items.filter(item => {
      const matchesCategory =
        category === 'all' || item.category === category;

      const text =
        `${item.title || ''} ${item.description || ''} ${item.area || ''}`;

      const matchesSearch = text
        .toLowerCase()
        .includes(search.toLowerCase());

      return matchesCategory && matchesSearch;
    });
  }, [items, category, search]);

  // Reset listing form
  function resetForm() {
    setForm({ ...emptyForm });
    setPhoto(null);
    setPreview('');
    setEditingId(null);
    setStatus('');
  }

  // Select photo
  function selectPhoto(e) {
    const file = e.target.files?.[0];

    if (!file) return;

    const allowed = ['image/jpeg', 'image/png', 'image/webp'];

    if (!allowed.includes(file.type)) {
      setStatus(t(
        'JPG, PNG ಅಥವಾ WEBP ಫೋಟೋ ಆಯ್ಕೆಮಾಡಿ.',
        'Please select JPG, PNG or WEBP.'
      ));
      e.target.value = '';
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setStatus(t(
        'ಫೋಟೋ ಗಾತ್ರ 5 MB ಗಿಂತ ಕಡಿಮೆ ಇರಬೇಕು.',
        'Photo must be smaller than 5 MB.'
      ));
      e.target.value = '';
      return;
    }

    setPhoto(file);
    setPreview(URL.createObjectURL(file));
    setStatus('');
  }

  // Upload photo to Supabase Storage
  async function uploadPhoto(file) {
    const extension = file.name.split('.').pop()?.toLowerCase() || 'jpg';

    const safeName =
      `${Date.now()}-${Math.random().toString(36).slice(2)}.${extension}`;

    const { error } = await supabase.storage
      .from(BUCKET)
      .upload(safeName, file, {
        cacheControl: '3600',
        upsert: false,
        contentType: file.type
      });

    if (error) throw error;

    const { data } = supabase.storage
      .from(BUCKET)
      .getPublicUrl(safeName);

    return data.publicUrl;
  }

  // Submit or update listing
  async function submit(e) {
    e.preventDefault();
    setStatus('');

    if (!form.title.trim() || !form.phone.trim()) {
      setStatus(t(
        'ಹೆಸರು ಮತ್ತು ಫೋನ್ ಸಂಖ್ಯೆ ಕಡ್ಡಾಯ.',
        'Title and phone are required.'
      ));
      return;
    }

    if (!supabase) {
      setStatus('Supabase connection unavailable.');
      return;
    }

    setLoading(true);

    try {
      let imageUrl = '';

      if (editingId) {
        const old = adminItems.find(x => x.id === editingId);
        imageUrl = old?.image_url || '';
      }

      if (imageFile) {
  imageUrl = await uploadPhoto(imageFile);
}

      let result;

      if (editingId && isAdmin) {
        const old = adminItems.find(x => x.id === editingId);

        result = await supabase
          .from('listings')
          .update({
            ...form,
            image_url: imageUrl,
            status: old?.status || 'pending'
          })
          .eq('id', editingId);
      } else {
        result = await supabase
          .from('listings')
          .insert([{
            ...form,
            image_url: imageUrl,
            status: 'pending'
          }]);
      }

      if (result.error) throw result.error;

      setStatus(editingId
        ? t('ಮಾಹಿತಿ ತಿದ್ದುಪಡಿ ಯಶಸ್ವಿಯಾಗಿದೆ.', 'Listing updated.')
        : t(
            'ನಿಮ್ಮ ಮಾಹಿತಿ ಪರಿಶೀಲನೆಗೆ ಕಳುಹಿಸಲಾಗಿದೆ.',
            'Your listing was submitted for approval.'
          )
      );

      setForm({ ...emptyForm });
      setImageFile(null);
      setImagePreview('');
      setEditingId(null);

      await loadPublic();

      if (isAdmin) await loadAdmin();

      setTimeout(() => {
        setShowForm(false);
        setStatus('');
      }, 1800);

    } catch (error) {
      setStatus(error.message || 'Something went wrong.');
    } finally {
      setLoading(false);
    }
  }

  // Admin login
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

  // Logout
  async function logout() {
    if (!supabase) return;

    await supabase.auth.signOut();

    setIsAdmin(false);
    setShowAdmin(false);
    setAdminItems([]);
  }

  // Approve or reject listing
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

  // Delete listing
  async function deleteListing(id) {
    if (!isAdmin) return;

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

  // Edit listing
  function editListing(item) {
    setForm({
      title: item.title || '',
      description: item.description || '',
      category: item.category || 'shops',
      area: item.area || '',
      phone: item.phone || ''
    });

    setPhoto(null);
    setPreview(item.image_url || '');
    setEditingId(item.id);
    setStatus('');

    setShowAdmin(false);
    setShowForm(true);
  }

  function openNewForm() {
    resetForm();
    setShowForm(true);
  }

  const countPending =
    adminItems.filter(x => x.status === 'pending').length;

  return (
    <div className="app">

      {/* HEADER */}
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
            onClick={() =>
              isAdmin ? setShowAdmin(true) : setShowLogin(true)
            }
          >
            {isAdmin ? 'Admin' : 'Admin Login'}
          </button>
        </div>
      </header>

      <main>

        {/* HERO */}
        <section className="hero">
          <span className="eyebrow">
            {t('ಸುಳ್ಯ ತಾಲೂಕಿಗೆ ಮಾತ್ರ', 'MADE FOR SULLIA TALUK')}
          </span>

          <h1>
            {t(
              'ನಿಮ್ಮ ಊರಿನ ಎಲ್ಲ ಮಾಹಿತಿ ಒಂದೇ ಕಡೆ!',
              'Everything local, in one place!'
            )}
          </h1>

          <p>
            {t(
              'ಸ್ಥಳೀಯ ಅಂಗಡಿಗಳು, ಸೇವೆಗಳು, ಉದ್ಯೋಗ ಮತ್ತು ಖರೀದಿ–ಮಾರಾಟ.',
              'Discover local shops, services, jobs and buy & sell listings.'
            )}
          </p>

          <button className="primary" onClick={openNewForm}>
            ＋ {t('ನಿಮ್ಮ ಮಾಹಿತಿ ಸೇರಿಸಿ', 'Add your listing')}
          </button>
        </section>

        {/* SEARCH */}
        <div className="search">
          <span>⌕</span>
          <input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder={t(
              'ಅಂಗಡಿ, ಸೇವೆ ಅಥವಾ ಉದ್ಯೋಗ ಹುಡುಕಿ...',
              'Search shops, services or jobs...'
            )}
          />
        </div>

        {/* CATEGORIES */}
        <nav className="cats">
          {categories.map(c => (
            <button
              key={c.id}
              className={category === c.id ? 'active' : ''}
              onClick={() => setCategory(c.id)}
            >
              <span>{c.icon}</span>
              {t(c.kn, c.en)}
            </button>
          ))}
        </nav>

        {/* LISTINGS HEADING */}
        <div className="section-head">
          <div>
            <h2>{t('ಸುಳ್ಯದ ಸ್ಥಳೀಯ ಮಾಹಿತಿ', 'Local in Sullia')}</h2>
            <p>
              {t(
                'ನಿಮ್ಮ ಸುತ್ತಮುತ್ತಲಿನ ಮಾಹಿತಿ ಕಂಡುಕೊಳ್ಳಿ',
                'Find what you need nearby'
              )}
            </p>
          </div>

          <span className="count">
            {visible.length} {t('ಮಾಹಿತಿ', 'listings')}
          </span>
        </div>

        {/* LISTING CARDS */}
        <div className="cards">
          {visible.map(item => (
            <article className="listing" key={item.id}>

              {item.image_url ? (
                <img
                  src={item.image_url}
                  alt={item.title}
                  loading="lazy"
                  style={{
                    width: '100%',
                    height: 190,
                    objectFit: 'cover',
                    borderRadius: 12,
                    marginBottom: 12
                  }}
                />
              ) : (
                <div className="listing-icon">
                  {categories.find(c => c.id === item.category)?.icon || '📌'}
                </div>
              )}

              <div className="listing-body">
                <span className="tag">
                  {categories.find(c => c.id === item.category)?.[
                    lang === 'kn' ? 'kn' : 'en'
                  ] || item.category}
                </span>

                <h3>{item.title}</h3>
                <p>{item.description}</p>
                <small>📍 {item.area || 'ಸುಳ್ಯ'}</small>

                <div className="actions">
                  <a href={`tel:${item.phone}`}>
                    ☎ {t('ಕರೆ ಮಾಡಿ', 'Call')}
                  </a>

                  <a
                    target="_blank"
                    rel="noreferrer"
                    href={`https://wa.me/91${String(item.phone || '')
                      .replace(/\D/g, '').slice(-10)}`}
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
            <p>
              {t(
                'ಯಾವುದೇ ಅನುಮೋದಿತ ಮಾಹಿತಿ ಕಂಡುಬಂದಿಲ್ಲ.',
                'No approved listings found.'
              )}
            </p>
          </div>
        )}

        {/* JOIN SECTION */}
        <section className="join">
          <h2>
            {t(
              'ನಿಮ್ಮ ವ್ಯಾಪಾರವನ್ನು ಸುಳ್ಯದ ಜನರಿಗೆ ತಲುಪಿಸಿ',
              'Reach people across Sullia'
            )}
          </h2>

          <p>
            {t(
              'ನಿಮ್ಮ ಅಂಗಡಿ, ಸೇವೆ ಅಥವಾ ಉದ್ಯೋಗ ಮಾಹಿತಿಯನ್ನು ಸೇರಿಸಿ.',
              'Add your shop, service or job opening.'
            )}
          </p>

          <button className="primary" onClick={openNewForm}>
            {t('ಉಚಿತವಾಗಿ ಮಾಹಿತಿ ಸೇರಿಸಿ', 'Add listing')}
          </button>
        </section>

      </main>

      <footer>
        © {new Date().getFullYear()} NAMMA OORU ·
        {t('ಸುಳ್ಯ ತಾಲೂಕು', 'Sullia Taluk')}
      </footer>

      {/* ADD / EDIT LISTING FORM */}
      {showForm && (
        <div
          className="overlay"
          onClick={() => setShowForm(false)}
        >
          <form
            className="modal"
            onClick={e => e.stopPropagation()}
            onSubmit={submit}
          >
            <button
              type="button"
              className="close"
              onClick={() => setShowForm(false)}
            >
              ×
            </button>

            <h2>
              {editingId
                ? t('ಮಾಹಿತಿ ತಿದ್ದುಪಡಿ', 'Edit listing')
                : t('ಮಾಹಿತಿ ಸೇರಿಸಿ', 'Add a listing')}
            </h2>

            <label>
              {t('ಶೀರ್ಷಿಕೆ', 'Title')}
              <input
                required
                value={form.title}
                onChange={e =>
                  setForm({ ...form, title: e.target.value })
                }
              />
            </label>

            <label>
              {t('ವಿವರಣೆ', 'Description')}
              <textarea
                value={form.description}
                onChange={e =>
                  setForm({ ...form, description: e.target.value })
                }
              />
            </label>

            <label>
              {t('ವಿಭಾಗ', 'Category')}
              <select
                value={form.category}
                onChange={e =>
                  setForm({ ...form, category: e.target.value })
                }
              >
                {categories.slice(1).map(c => (
                  <option value={c.id} key={c.id}>
                    {t(c.kn, c.en)}
                  </option>
                ))}
              </select>
            </label>

            <label>
              {t('ಊರು / ಪ್ರದೇಶ', 'Area')}
              <input
                value={form.area}
                onChange={e =>
                  setForm({ ...form, area: e.target.value })
                }
              />
            </label>
            <label>
  📸 ಫೋಟೋ ಸೇರಿಸಿ / Upload Photo

  <input
    type="file"
    accept="image/*"
    onChange={(e) => {
      const file = e.target.files[0];
      if (file) {
        setImageFile(file);
        setImagePreview(URL.createObjectURL(file));
      }
    }}
  />
</label>

{imagePreview && (
  <img
    src={imagePreview}
    alt="Preview"
    style={{
      width: '100%',
      maxHeight: '220px',
      objectFit: 'cover',
      borderRadius: '12px',
      marginTop: '10px'
    }}
  />
)}

            <label>
              {t('ಫೋನ್ ಸಂಖ್ಯೆ', 'Phone number')}
              <input
                required
                type="tel"
                inputMode="tel"
                value={form.phone}
                onChange={e =>
                  setForm({ ...form, phone: e.target.value })
                }
              />
            </label>

            {/* PHOTO UPLOAD */}
            <label>
              📷 {t('ಫೋಟೋ ಆಯ್ಕೆಮಾಡಿ', 'Choose photo')}
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={selectPhoto}
                style={{
                  display: 'block',
                  width: '100%',
                  marginTop: 10,
                  padding: 10,
                  border: '1px solid #ddd',
                  borderRadius: 10
                }}
              />
              <small>
                {t(
                  'JPG, PNG, WEBP | ಗರಿಷ್ಠ 5 MB',
                  'JPG, PNG, WEBP | Maximum 5 MB'
                )}
              </small>
            </label>

            {/* PHOTO PREVIEW */}
            {preview && (
              <div style={{ margin: '12px 0' }}>
                <p>{t('ಫೋಟೋ Preview', 'Photo Preview')}</p>

                <img
                  src={preview}
                  alt="Selected listing"
                  style={{
                    width: '100%',
                    maxHeight: 220,
                    objectFit: 'cover',
                    borderRadius: 12
                  }}
                />

                <button
                  type="button"
                  className="lang"
                  onClick={() => {
                    setPhoto(null);
                    setPreview('');
                  }}
                  style={{ marginTop: 8 }}
                >
                  {t('ಫೋಟೋ ತೆಗೆದುಹಾಕಿ', 'Remove photo')}
                </button>
              </div>
            )}

            {status && <p className="status">{status}</p>}

            <button
              className="primary full"
              disabled={loading}
              type="submit"
            >
              {loading
                ? t('ದಯವಿಟ್ಟು ಕಾಯಿರಿ...', 'Please wait...')
                : t('ಸಲ್ಲಿಸಿ', 'Submit')}
            </button>

            {!editingId && (
              <small>
                {t(
                  'ಪ್ರಕಟಿಸುವ ಮೊದಲು ನಿರ್ವಾಹಕರ ಪರಿಶೀಲನೆ ಅಗತ್ಯ.',
                  'Admin approval is required before publishing.'
                )}
              </small>
            )}
          </form>
        </div>
      )}

      {/* ADMIN LOGIN */}
      {showLogin && (
        <div
          className="overlay"
          onClick={() => setShowLogin(false)}
        >
          <form
            className="modal"
            onClick={e => e.stopPropagation()}
            onSubmit={login}
          >
            <button
              type="button"
              className="close"
              onClick={() => setShowLogin(false)}
            >
              ×
            </button>

            <h2>🔐 Admin Login</h2>

            <label>
              Email
              <input
                type="email"
                required
                value={email}
                onChange={e => setEmail(e.target.value)}
              />
            </label>

            <label>
              Password
              <input
                type="password"
                required
                value={password}
                onChange={e => setPassword(e.target.value)}
              />
            </label>

            {loginError && (
              <p className="status">{loginError}</p>
            )}

            <button
              className="primary full"
              disabled={loading}
              type="submit"
            >
              {loading ? 'Logging in...' : 'Login'}
            </button>
          </form>
        </div>
      )}

      {/* ADMIN DASHBOARD */}
      {showAdmin && (
        <div
          className="overlay"
          onClick={() => setShowAdmin(false)}
        >
          <section
            className="modal"
            onClick={e => e.stopPropagation()}
            style={{
              maxHeight: '85vh',
              overflowY: 'auto'
            }}
          >
            <button
              className="close"
              onClick={() => setShowAdmin(false)}
            >
              ×
            </button>

            <h2>🔐 Admin Dashboard</h2>

            {!isAdmin ? (
              <p>ಈ Account ಗೆ Admin ಅನುಮತಿ ಇಲ್ಲ.</p>
            ) : (
              <>
                <p>
                  Total: {adminItems.length} |
                  Pending: {countPending}
                </p>

                <button
                  className="primary full"
                  onClick={loadAdmin}
                >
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
                    {item.image_url && (
                      <img
                        src={item.image_url}
                        alt={item.title}
                        style={{
                          width: '100%',
                          height: 160,
                          objectFit: 'cover',
                          borderRadius: 10
                        }}
                      />
                    )}

                    <h3>{item.title}</h3>
                    <p>{item.description}</p>
                    <p>📍 {item.area} · ☎ {item.phone}</p>

                    <p>
                      Status: <strong>{item.status}</strong>
                    </p>

                    {item.status !== 'approved' && (
                      <button
                        className="primary"
                        onClick={() =>
                          changeStatus(item.id, 'approved')
                        }
                      >
                        ✓ Approve
                      </button>
                    )}

                    {item.status !== 'rejected' && (
                      <button
                        className="lang"
                        onClick={() =>
                          changeStatus(item.id, 'rejected')
                        }
                      >
                        Reject
                      </button>
                    )}

                    <button
                      className="lang"
                      onClick={() => editListing(item)}
                    >
                      Edit
                    </button>

                    <button
                      className="lang"
                      onClick={() => deleteListing(item.id)}
                    >
                      Delete
                    </button>
                  </article>
                ))}

                {!adminItems.length && (
                  <p>No listings found.</p>
                )}

                <button
                  className="primary full"
                  style={{ marginTop: 18 }}
                  onClick={logout}
                >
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
