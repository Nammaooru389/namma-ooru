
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

  const [form, setForm] = useState(emptyForm);
  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState('');

  const [showForm, setShowForm] = useState(false);
  const [showLogin, setShowLogin] = useState(false);
  const [showAdmin, setShowAdmin] = useState(false);

  const [editingId, setEditingId] = useState(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [session, setSession] = useState(null);
  const [isAdmin, setIsAdmin] = useState(false);

  const [status, setStatus] = useState('');
  const [loginError, setLoginError] = useState('');
  const [loading, setLoading] = useState(false);

  const t = (kn, en) => lang === 'kn' ? kn : en;

  // AUTH SESSION
  useEffect(() => {
    if (!supabase) return;

    let active = true;

    supabase.auth.getSession().then(({ data, error }) => {
      if (active && !error) setSession(data.session);
    });

    const { data: listener } = supabase.auth.onAuthStateChange(
      (_event, newSession) => setSession(newSession)
    );

    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  // ADMIN CHECK
  useEffect(() => {
    let active = true;

    async function checkAdmin() {
      setIsAdmin(false);

      if (!supabase || !session?.user?.id) return;

      const { data, error } = await supabase
        .from('admin_users')
        .select('user_id')
        .eq('user_id', session.user.id)
        .maybeSingle();

      if (active) setIsAdmin(!error && !!data);
    }

    checkAdmin();

    return () => { active = false; };
  }, [session]);

  // LOAD PUBLIC LISTINGS
  async function loadPublic() {
    if (!supabase) return;

    const { data, error } = await supabase
      .from('listings')
      .select('*')
      .eq('status', 'approved')
      .order('created_at', { ascending: false });

    if (error) {
      console.error(error.message);
      return;
    }

    setItems(data || []);
  }

  useEffect(() => {
    loadPublic();
  }, []);

  // LOAD ADMIN LISTINGS
  async function loadAdmin() {
    if (!supabase || !isAdmin) return;

    setLoading(true);

    const { data, error } = await supabase
      .from('listings')
      .select('*')
      .order('created_at', { ascending: false });

    setLoading(false);

    if (error) {
      setStatus(error.message);
      return;
    }

    setAdminItems(data || []);
  }

  useEffect(() => {
    if (isAdmin) loadAdmin();
    else setAdminItems([]);
  }, [isAdmin]);

  // SEARCH
  const visible = useMemo(() => {
    return items.filter(item => {
      const categoryMatch =
        category === 'all' || item.category === category;

      const text =
        `${item.title || ''} ${item.description || ''} ${item.area || ''}`;

      return categoryMatch &&
        text.toLowerCase().includes(search.toLowerCase());
    });
  }, [items, category, search]);

  // RESET FORM
  function openAddForm() {
    setEditingId(null);
    setForm({ ...emptyForm });
    setImageFile(null);
    setImagePreview('');
    setStatus('');
    setShowForm(true);
  }

  // SELECT PHOTO
  function handleImageChange(e) {
    const file = e.target.files?.[0];

    if (!file) return;

    const allowedTypes = [
      'image/jpeg',
      'image/png',
      'image/webp'
    ];

    if (!allowedTypes.includes(file.type)) {
      alert('JPG, PNG ಅಥವಾ WEBP ಫೋಟೋ ಮಾತ್ರ ಆಯ್ಕೆಮಾಡಿ.');
      e.target.value = '';
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      alert('Photo size 5 MB ಗಿಂತ ಕಡಿಮೆ ಇರಬೇಕು.');
      e.target.value = '';
      return;
    }

    if (imagePreview.startsWith('blob:')) {
      URL.revokeObjectURL(imagePreview);
    }

    setImageFile(file);
    setImagePreview(URL.createObjectURL(file));
  }

  // UPLOAD PHOTO TO SUPABASE STORAGE
  async function uploadListingImage() {
    if (!imageFile) return imagePreview || '';

    const extension = imageFile.name.split('.').pop();
    const filePath =
      `${Date.now()}-${Math.random().toString(36).slice(2)}.${extension}`;

    const { error } = await supabase.storage
      .from('listing-images')
      .upload(filePath, imageFile, {
        contentType: imageFile.type,
        upsert: false
      });

    if (error) throw error;

    const { data } = supabase.storage
      .from('listing-images')
      .getPublicUrl(filePath);

    return data.publicUrl;
  }

  // SUBMIT / EDIT LISTING
  async function submit(e) {
    e.preventDefault();
    setStatus('');

    if (!form.title.trim() || !form.phone.trim()) {
      setStatus(t(
        'ಶೀರ್ಷಿಕೆ ಮತ್ತು ಫೋನ್ ಸಂಖ್ಯೆ ಕಡ್ಡಾಯ.',
        'Title and phone number are required.'
      ));
      return;
    }

    if (!supabase) {
      setStatus('Supabase connection unavailable.');
      return;
    }

    setLoading(true);

    try {
      const imageUrl = await uploadListingImage();

      const values = {
        title: form.title.trim(),
        description: form.description.trim(),
        category: form.category,
        area: form.area.trim(),
        phone: form.phone.trim(),
        image_url: imageUrl
      };

      let result;

      if (editingId && isAdmin) {
        const old = adminItems.find(x => x.id === editingId);

        result = await supabase
          .from('listings')
          .update({
            ...values,
            status: old?.status || 'pending'
          })
          .eq('id', editingId);
      } else {
        result = await supabase
          .from('listings')
          .insert([{
            ...values,
            status: 'pending'
          }]);
      }

      if (result.error) {
        setStatus(result.error.message);
        return;
      }

      setStatus(editingId
        ? t('ಮಾಹಿತಿ ಯಶಸ್ವಿಯಾಗಿ ತಿದ್ದುಪಡಿಯಾಗಿದೆ.', 'Listing updated.')
        : t('ಮಾಹಿತಿ ಸಲ್ಲಿಕೆಯಾಗಿದೆ. Admin ಅನುಮೋದನೆಗಾಗಿ ಕಾಯಿರಿ.',
          'Submitted for admin approval.')
      );

      setForm({ ...emptyForm });
      setImageFile(null);
      setImagePreview('');
      setEditingId(null);

      await loadPublic();

      if (isAdmin) await loadAdmin();

      if (!editingId) {
        setTimeout(() => setShowForm(false), 1800);
      }
    } catch (error) {
      setStatus(error.message || 'Photo upload failed.');
    } finally {
      setLoading(false);
    }
  }

  // ADMIN LOGIN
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

  // LOGOUT
  async function logout() {
    if (!supabase) return;

    const { error } = await supabase.auth.signOut();

    if (error) {
      setStatus(error.message);
      return;
    }

    setIsAdmin(false);
    setAdminItems([]);
    setShowAdmin(false);
  }

  // APPROVE / REJECT
  async function changeStatus(id, newStatus) {
    if (!supabase || !isAdmin) return;

    setLoading(true);

    const { error } = await supabase
      .from('listings')
      .update({ status: newStatus })
      .eq('id', id);

    setLoading(false);

    if (error) {
      alert(error.message);
      return;
    }

    await loadAdmin();
    await loadPublic();
  }

  // DELETE
  async function deleteListing(id) {
    if (!supabase || !isAdmin) return;

    if (!window.confirm('ಈ ಮಾಹಿತಿಯನ್ನು ಅಳಿಸಬೇಕೇ?')) return;

    setLoading(true);

    const { error } = await supabase
      .from('listings')
      .delete()
      .eq('id', id);

    setLoading(false);

    if (error) {
      alert(error.message);
      return;
    }

    await loadAdmin();
    await loadPublic();
  }

  // EDIT
  function editListing(item) {
    setForm({
      title: item.title || '',
      description: item.description || '',
      category: item.category || 'shops',
      area: item.area || '',
      phone: item.phone || ''
    });

    setImageFile(null);
    setImagePreview(item.image_url || '');
    setEditingId(item.id);
    setStatus('');
    setShowAdmin(false);
    setShowForm(true);
  }

  const countPending =
    adminItems.filter(x => x.status === 'pending').length;

  // DESIGN
  const styles = `
    * { box-sizing: border-box; }
    body { margin: 0; font-family: Arial, sans-serif; }
    .app { background:#f5fbf9; min-height:100vh; color:#173c35; }
    header {
      background:white; padding:14px 5%; display:flex;
      align-items:center; justify-content:space-between;
      gap:10px; position:sticky; top:0; z-index:5;
      box-shadow:0 2px 10px #0001;
    }
    .brand { display:flex; align-items:center; gap:10px; }
    .logo {
      background:#007f70; color:white; width:48px; height:48px;
      display:grid; place-items:center; border-radius:15px;
      font-size:22px; font-weight:bold;
    }
    .brand strong { display:block; letter-spacing:2px; }
    .brand small { display:block; color:#718b84; margin-top:4px; }
    button { cursor:pointer; font-size:15px; }
    .lang {
      background:white; border:1px solid #d8e5e0;
      border-radius:30px; padding:10px 14px;
      color:#007f70; font-weight:bold;
    }
    main { max-width:1000px; margin:auto; padding:20px; }
    .hero { background:#e5f5f0; padding:35px 25px; border-radius:20px; }
    .eyebrow { color:#007f70; font-weight:bold; }
    h1 { font-size:clamp(28px,5vw,43px); line-height:1.3; }
    .hero p { color:#657d75; line-height:1.7; }
    .primary {
      background:#007f70; color:white; border:0;
      border-radius:13px; padding:15px 20px; font-weight:bold;
    }
    .primary:disabled { opacity:.5; }
    .search {
      display:flex; align-items:center; background:white;
      border:1px solid #dce8e3; border-radius:15px;
      padding:12px 16px; margin:25px 0; gap:10px;
    }
    .search input {
      border:0; outline:0; flex:1; min-width:0;
      font-size:16px; background:transparent;
    }
    .cats { display:flex; gap:10px; overflow-x:auto; padding:5px 0 15px; }
    .cats button {
      white-space:nowrap; padding:12px 17px;
      border:1px solid #dce8e3; border-radius:30px;
      background:white; color:#315b50;
    }
    .cats button.active { background:#007f70; color:white; }
    .section-head {
      display:flex; justify-content:space-between;
      align-items:center; gap:10px; margin:22px 0;
    }
    .section-head h2 { margin-bottom:5px; }
    .section-head p { color:#718b84; }
    .count {
      background:#e0f3ed; padding:10px 14px;
      border-radius:25px; white-space:nowrap;
    }
    .cards {
      display:grid;
      grid-template-columns:repeat(auto-fit,minmax(280px,1fr));
      gap:16px;
    }
    .listing {
      background:white; padding:15px;
      border:1px solid #e2eae6; border-radius:18px;
      overflow:hidden;
    }
    .listing-photo {
      width:100%; height:190px; object-fit:cover;
      border-radius:13px; margin-bottom:13px;
    }
    .listing-icon {
      background:#e9f7f2; width:55px; height:55px;
      display:grid; place-items:center;
      border-radius:14px; font-size:25px;
    }
    .tag { color:#008575; font-weight:bold; }
    .listing h3 { margin:8px 0; overflow-wrap:anywhere; }
    .listing p { color:#647d74; overflow-wrap:anywhere; }
    .listing small { color:#718b84; }
    .actions { display:flex; flex-wrap:wrap; gap:8px; margin-top:15px; }
    .actions a {
      text-decoration:none; color:#007f70;
      border:1px solid #cddfd8; border-radius:10px;
      padding:10px; font-weight:bold;
    }
    .empty { text-align:center; padding:40px; color:#718b84; }
    .join { background:#e8f7f3; padding:30px; border-radius:20px; margin-top:35px; }
    footer { text-align:center; padding:25px; color:#718b84; }
    .overlay {
      position:fixed; inset:0; z-index:10;
      background:#102b26a6; display:flex;
      justify-content:center; align-items:center; padding:15px;
    }
    .modal {
      background:white; width:100%; max-width:550px;
      max-height:90vh; overflow-y:auto;
      padding:25px; border-radius:22px; position:relative;
    }
    .modal h2 { margin-top:5px; }
    .close {
      position:absolute; right:15px; top:12px;
      border:0; background:#eef5f2;
      border-radius:50%; width:38px; height:38px; font-size:24px;
    }
    .modal label {
      display:block; margin:17px 0;
      font-weight:bold; color:#496b60;
    }
    .modal input, .modal textarea, .modal select {
      display:block; width:100%; padding:14px;
      border:1px solid #d8e4df; border-radius:12px;
      margin-top:8px; font-size:16px;
      color:#173c35; background:white;
    }
    .modal textarea { min-height:100px; resize:vertical; }
    .full { width:100%; margin-top:12px; }
    .status {
      background:#eaf6f1; padding:12px;
      border-radius:10px; color:#087563;
      overflow-wrap:anywhere;
    }
    .photo-preview {
      width:100%; max-height:220px; object-fit:cover;
      border-radius:12px; margin-top:12px;
    }
    .admin-card {
      border:1px solid #dce8e3;
      border-radius:14px; padding:15px; margin-top:14px;
    }
    .admin-photo {
      width:100%; height:150px; object-fit:cover;
      border-radius:12px; margin-bottom:10px;
    }
    .admin-actions { display:flex; gap:7px; flex-wrap:wrap; }
    .admin-actions button {
      padding:10px 12px; border:1px solid #dce8e3;
      background:white; color:#007f70; border-radius:10px;
    }
    @media(max-width:480px) {
      header { padding:10px; }
      .brand strong { font-size:13px; letter-spacing:1px; }
      .brand small { font-size:11px; }
      .logo { width:40px; height:40px; }
      .lang { padding:9px; font-size:12px; }
      main { padding:13px; }
      .hero { padding:25px 18px; }
    }
  `;

  return (
    <div className="app">
      <style>{styles}</style>

      {/* HEADER */}
      <header>
        <div className="brand">
          <div className="logo">ನಂ</div>
          <div>
            <strong>NAMMA OORU</strong>
            <small>ನಮ್ಮ ಊರು • ನಮ್ಮ ವ್ಯಾಪಾರ</small>
          </div>
        </div>

        <div style={{ display:'flex', gap:6 }}>
          <button className="lang"
            onClick={() => setLang(lang === 'kn' ? 'en' : 'kn')}>
            {lang === 'kn' ? 'ಕನ್ನಡ' : 'English'}
          </button>

          <button className="lang"
            onClick={() => isAdmin ? setShowAdmin(true) : setShowLogin(true)}>
            {isAdmin ? 'Admin' : 'Admin Login'}
          </button>
        </div>
      </header>

      <main>
        {/* HOME */}
        <section className="hero">
          <span className="eyebrow">
            {t('ಸುಳ್ಯ ತಾಲೂಕಿಗೆ ಮಾತ್ರ', 'MADE FOR SULLIA TALUK')}
          </span>

          <h1>
            {t('ನಿಮ್ಮ ಊರಿನ ಎಲ್ಲ ಮಾಹಿತಿ ಒಂದೇ ಕಡೆ!',
              'Everything local, in one place!')}
          </h1>

          <p>
            {t(
              'ಸ್ಥಳೀಯ ಅಂಗಡಿಗಳು, ಸೇವೆಗಳು, ಉದ್ಯೋಗ ಮತ್ತು ಖರೀದಿ–ಮಾರಾಟ.',
              'Discover local shops, services, jobs and buy & sell listings.'
            )}
          </p>

          <button className="primary" onClick={openAddForm}>
            ＋ {t('ನಿಮ್ಮ ಮಾಹಿತಿ ಸೇರಿಸಿ', 'Add your listing')}
          </button>
        </section>

        {/* SEARCH */}
        <div className="search">
          <span>🔎</span>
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
              {c.icon} {t(c.kn, c.en)}
            </button>
          ))}
        </nav>

        {/* PUBLIC LISTINGS */}
        <div className="section-head">
          <div>
            <h2>{t('ಸುಳ್ಯದ ಸ್ಥಳೀಯ ಮಾಹಿತಿ', 'Local in Sullia')}</h2>
            <p>{t('ನಿಮ್ಮ ಸುತ್ತಮುತ್ತಲಿನ ಮಾಹಿತಿ ಕಂಡುಕೊಳ್ಳಿ',
              'Find what you need nearby')}</p>
          </div>

          <span className="count">
            {visible.length} {t('ಮಾಹಿತಿ', 'Listings')}
          </span>
        </div>

        <div className="cards">
          {visible.map(item => {
            const cat = categories.find(c => c.id === item.category);
            const phone = String(item.phone || '').replace(/\D/g, '');
            const whatsapp = phone.length > 10 ? phone.slice(-10) : phone;

            return (
              <article className="listing" key={item.id}>
                {item.image_url ? (
                  <img
                    className="listing-photo"
                    src={item.image_url}
                    alt={item.title}
                  />
                ) : (
                  <div className="listing-icon">
                    {cat?.icon || '📌'}
                  </div>
                )}

                <div className="listing-body">
                  <span className="tag">
                    {cat ? t(cat.kn, cat.en) : item.category}
                  </span>

                  <h3>{item.title}</h3>
                  <p>{item.description}</p>
                  <small>📍 {item.area || 'ಸುಳ್ಯ'}</small>

                  <div className="actions">
                    <a href={`tel:${phone}`}>
                      ☎ {t('ಕರೆ ಮಾಡಿ', 'Call')}
                    </a>

                    <a
                      target="_blank"
                      rel="noreferrer"
                      href={`https://wa.me/91${whatsapp}`}
                    >
                      WhatsApp ↗
                    </a>
                  </div>
                </div>
              </article>
            );
          })}
        </div>

        {!visible.length && (
          <div className="empty">
            🔎
            <p>{t('ಯಾವುದೇ ಅನುಮೋದಿತ ಮಾಹಿತಿ ಕಂಡುಬಂದಿಲ್ಲ.',
              'No approved listings found.')}</p>
          </div>
        )}

        {/* JOIN */}
        <section className="join">
          <h2>{t('ನಿಮ್ಮ ವ್ಯಾಪಾರವನ್ನು ಸುಳ್ಯದ ಜನರಿಗೆ ತಲುಪಿಸಿ',
            'Reach people across Sullia')}</h2>

          <p>{t(
            'ನಿಮ್ಮ ಅಂಗಡಿ, ಸೇವೆ ಅಥವಾ ಉದ್ಯೋಗ ಮಾಹಿತಿಯನ್ನು ಫೋಟೋ ಸಹಿತ ಸೇರಿಸಿ.',
            'Add your shop, service or job opening with a photo.'
          )}</p>

          <button className="primary" onClick={openAddForm}>
            {t('ಉಚಿತವಾಗಿ ಮಾಹಿತಿ ಸೇರಿಸಿ', 'Add listing for free')}
          </button>
        </section>
      </main>

      <footer>
        © {new Date().getFullYear()} NAMMA OORU ·
        {t(' ಸುಳ್ಯ ತಾಲೂಕು', ' Sullia Taluk')}
      </footer>

      {/* ADD / EDIT FORM */}
      {showForm && (
        <div className="overlay"
          onClick={() => setShowForm(false)}>

          <form className="modal"
            onClick={e => e.stopPropagation()}
            onSubmit={submit}>

            <button type="button" className="close"
              onClick={() => setShowForm(false)}>×</button>

            <h2>{editingId
              ? t('ಮಾಹಿತಿ ತಿದ್ದುಪಡಿ', 'Edit Listing')
              : t('ಮಾಹಿತಿ ಸೇರಿಸಿ', 'Add Listing')}</h2>

            <label>{t('ಶೀರ್ಷಿಕೆ', 'Title')}
              <input required value={form.title}
                onChange={e => setForm({ ...form, title:e.target.value })} />
            </label>

            <label>{t('ವಿವರಣೆ', 'Description')}
              <textarea value={form.description}
                onChange={e => setForm({ ...form, description:e.target.value })} />
            </label>

            {/* PHOTO UPLOAD */}
            <label>
              📷 {t('ಫೋಟೋ ಸೇರಿಸಿ', 'Upload Photo')}
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleImageChange}
              />
            </label>

            {imagePreview && (
              <div>
                <img
                  className="photo-preview"
                  src={imagePreview}
                  alt="Photo Preview"
                />

                <button
                  type="button"
                  className="lang"
                  onClick={() => {
                    if (imagePreview.startsWith('blob:')) {
                      URL.revokeObjectURL(imagePreview);
                    }
                    setImageFile(null);
                    setImagePreview('');
                  }}
                >
                  ✕ {t('ಫೋಟೋ ತೆಗೆದುಹಾಕಿ', 'Remove Photo')}
                </button>
              </div>
            )}

            <small>JPG, PNG, WEBP · Maximum 5 MB</small>

            <label>{t('ವಿಭಾಗ', 'Category')}
              <select value={form.category}
                onChange={e => setForm({ ...form, category:e.target.value })}>
                {categories.slice(1).map(c => (
                  <option key={c.id} value={c.id}>
                    {t(c.kn, c.en)}
                  </option>
                ))}
              </select>
            </label>

            <label>{t('ಊರು / ಪ್ರದೇಶ', 'Area')}
              <input value={form.area}
                onChange={e => setForm({ ...form, area:e.target.value })} />
            </label>

            <label>{t('ಫೋನ್ ಸಂಖ್ಯೆ', 'Phone Number')}
              <input required inputMode="tel"
                value={form.phone}
                onChange={e => setForm({ ...form, phone:e.target.value })} />
            </label>

            {status && <p className="status">{status}</p>}

            <button className="primary full" disabled={loading}>
              {loading
                ? 'Please wait...'
                : t('ಸಲ್ಲಿಸಿ', 'Submit')}
            </button>

            {!editingId && (
              <p><small>
                {t('ಪ್ರಕಟಿಸುವ ಮೊದಲು Admin ಅನುಮೋದನೆ ಅಗತ್ಯ.',
                  'Admin approval is required before publishing.')}
              </small></p>
            )}
          </form>
        </div>
      )}

      {/* ADMIN LOGIN */}
      {showLogin && (
        <div className="overlay"
          onClick={() => setShowLogin(false)}>

          <form className="modal"
            onClick={e => e.stopPropagation()}
            onSubmit={login}>

            <button type="button" className="close"
              onClick={() => setShowLogin(false)}>×</button>

            <h2>🔐 Admin Login</h2>

            <label>Email
              <input type="email" required
                value={email}
                onChange={e => setEmail(e.target.value)} />
            </label>

            <label>Password
              <input type="password" required
                value={password}
                onChange={e => setPassword(e.target.value)} />
            </label>

            {loginError && <p className="status">{loginError}</p>}

            <button className="primary full" disabled={loading}>
              {loading ? 'Logging in...' : 'Login'}
            </button>
          </form>
        </div>
      )}

      {/* ADMIN DASHBOARD */}
      {showAdmin && (
        <div className="overlay"
          onClick={() => setShowAdmin(false)}>

          <section className="modal"
            onClick={e => e.stopPropagation()}>

            <button className="close"
              onClick={() => setShowAdmin(false)}>×</button>

            <h2>🔐 Admin Dashboard</h2>

            {!isAdmin ? (
              <p>ಈ Account ಗೆ Admin ಅನುಮತಿ ಇಲ್ಲ.</p>
            ) : (
              <>
                <p>
                  Total: {adminItems.length} |
                  Pending: {countPending}
                </p>

                {status && <p className="status">{status}</p>}

                <button className="primary full"
                  onClick={loadAdmin} disabled={loading}>
                  ↻ Refresh Listings
                </button>

                {adminItems.map(item => (
                  <article className="admin-card" key={item.id}>
                    {item.image_url && (
                      <img
                        className="admin-photo"
                        src={item.image_url}
                        alt={item.title}
                      />
                    )}

                    <h3>{item.title}</h3>
                    <p>{item.description}</p>
                    <p>📍 {item.area} · ☎ {item.phone}</p>

                    <p>
                      Status: <strong>{item.status}</strong>
                    </p>

                    <div className="admin-actions">
                      {item.status !== 'approved' && (
                        <button onClick={() =>
                          changeStatus(item.id, 'approved')}>
                          ✓ Approve
                        </button>
                      )}

                      {item.status !== 'rejected' && (
                        <button onClick={() =>
                          changeStatus(item.id, 'rejected')}>
                          Reject
                        </button>
                      )}

                      <button onClick={() => editListing(item)}>
                        Edit
                      </button>

                      <button onClick={() => deleteListing(item.id)}>
                        Delete
                      </button>
                    </div>
                  </article>
                ))}

                {!adminItems.length && <p>No listings found.</p>}

                <button className="primary full"
                  style={{ marginTop:20 }} onClick={logout}>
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
