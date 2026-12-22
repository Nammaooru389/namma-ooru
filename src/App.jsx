import React, { useEffect, useMemo, useState } from 'react';
import { supabase } from './supabase';
import './style.css';

const categories = [
  { id: 'all', kn: 'ಎಲ್ಲವೂ', en: 'All', icon: '✦' },
  { id: 'shops', kn: 'ಅಂಗಡಿಗಳು', en: 'Shops', icon: '🏪' },
  { id: 'services', kn: 'ಸೇವೆಗಳು', en: 'Services', icon: '🛠️' },
  { id: 'jobs', kn: 'ಉದ್ಯೋಗ', en: 'Jobs', icon: '💼' },
  { id: 'buy_sell', kn: 'ಖರೀದಿ / ಮಾರಾಟ', en: 'Buy & Sell', icon: '🛍️' }
];

const sample = [
  {id:'1',title:'ಶ್ರೀ ಗಣೇಶ್ ಜನರಲ್ ಸ್ಟೋರ್',description:'ದಿನಸಿ, ಮನೆ ಬಳಕೆಯ ವಸ್ತುಗಳು ಲಭ್ಯ.',category:'shops',area:'ಸುಳ್ಯ',phone:'9876543210'},
  {id:'2',title:'ಎಲೆಕ್ಟ್ರಿಷಿಯನ್ ಸೇವೆ',description:'ಮನೆ ಮತ್ತು ಅಂಗಡಿ ವಿದ್ಯುತ್ ಕೆಲಸಗಳು.',category:'services',area:'ಪಂಜ',phone:'9876543211'},
  {id:'3',title:'ಡೆಲಿವರಿ ಸಹಾಯಕ ಬೇಕಾಗಿದ್ದಾರೆ',description:'ಪೂರ್ಣ ಸಮಯದ ಕೆಲಸ. ಅನುಭವ ಇದ್ದವರಿಗೆ ಆದ್ಯತೆ.',category:'jobs',area:'ಸುಳ್ಯ',phone:'9876543212'}
];

export default function App() {
  const [lang,setLang] = useState('kn');
  const [category,setCategory] = useState('all');
  const [items,setItems] = useState(sample);
  const [search,setSearch] = useState('');
  const [showForm,setShowForm] = useState(false);
  const [form,setForm] = useState({title:'',description:'',category:'shops',area:'ಸುಳ್ಯ',phone:''});
  const [status,setStatus] = useState('');

  const t = (kn,en) => lang === 'kn' ? kn : en;

  useEffect(() => {
    if (!supabase) return;
    supabase.from('listings').select('*').eq('status','approved')
      .order('created_at',{ascending:false})
      .then(({data,error}) => {
        if (!error && data) setItems(data.length ? data : sample);
      });
  }, []);

  const visible = useMemo(() =>
    items.filter(x =>
      (category === 'all' || x.category === category) &&
      (`${x.title} ${x.description} ${x.area}`)
        .toLowerCase().includes(search.toLowerCase())
    ), [items,category,search]);

  async function submit(e) {
    e.preventDefault();
    setStatus('');
    if (!form.title || !form.phone) {
      setStatus(t('ಹೆಸರು ಮತ್ತು ಫೋನ್ ಸಂಖ್ಯೆ ಕಡ್ಡಾಯ.','Title and phone are required.'));
      return;
    }
    if (!supabase) {
      setStatus(t('Database ಸಂಪರ್ಕಿಸಿದ ನಂತರ ಮಾಹಿತಿ ಉಳಿಯುತ್ತದೆ.','Connect the database to save listings.'));
      return;
    }
    const {error} = await supabase.from('listings')
      .insert([{...form,status:'pending'}]);
    setStatus(error ? error.message :
      t('ನಿಮ್ಮ ಮಾಹಿತಿ ಪರಿಶೀಲನೆಗೆ ಕಳುಹಿಸಲಾಗಿದೆ.','Your listing was submitted for review.'));
    if (!error) setForm({title:'',description:'',category:'shops',area:'ಸುಳ್ಯ',phone:''});
  }

  return <div className="app">
    <header>
      <div className="brand">
        <div className="logo">ನಂ</div>
        <div><strong>NAMMA OORU</strong><small>ನಮ್ಮ ಊರು • ನಮ್ಮ ವ್ಯಾಪಾರ</small></div>
      </div>
      <button className="lang" onClick={() => setLang(lang === 'kn' ? 'en' : 'kn')}>
        {lang === 'kn' ? 'ಕನ್ನಡ' : 'English'}
      </button>
    </header>

    <main>
      <section className="hero">
        <span className="eyebrow">{t('ಸುಳ್ಯ ತಾಲೂಕಿಗೆ ಮಾತ್ರ','MADE FOR SULLIA TALUK')}</span>
        <h1>{t('ನಿಮ್ಮ ಊರಿನ ಎಲ್ಲ ಮಾಹಿತಿ ಒಂದೇ ಕಡೆ!','Everything local, in one place!')}</h1>
        <p>{t('ಸ್ಥಳೀಯ ಅಂಗಡಿಗಳು, ಸೇವೆಗಳು, ಉದ್ಯೋಗ ಮತ್ತು ಖರೀದಿ–ಮಾರಾಟ.','Discover local shops, services, jobs and buy & sell listings.')}</p>
        <button className="primary" onClick={() => setShowForm(true)}>
          ＋ {t('ನಿಮ್ಮ ಮಾಹಿತಿ ಸೇರಿಸಿ','Add your listing')}
        </button>
      </section>

      <div className="search">
        <span>⌕</span>
        <input value={search} onChange={e => setSearch(e.target.value)}
          placeholder={t('ಅಂಗಡಿ, ಸೇವೆ ಅಥವಾ ಉದ್ಯೋಗ ಹುಡುಕಿ...','Search shops, services or jobs...')} />
      </div>

      <nav className="cats">
        {categories.map(c =>
          <button key={c.id} className={category === c.id ? 'active' : ''}
            onClick={() => setCategory(c.id)}>
            <span>{c.icon}</span>{t(c.kn,c.en)}
          </button>
        )}
      </nav>

      <div className="section-head">
        <div>
          <h2>{t('ಸುಳ್ಯದ ಸ್ಥಳೀಯ ಮಾಹಿತಿ','Local in Sullia')}</h2>
          <p>{t('ನಿಮ್ಮ ಸುತ್ತಮುತ್ತಲಿನ ಮಾಹಿತಿ ಕಂಡುಕೊಳ್ಳಿ','Find what you need nearby')}</p>
        </div>
        <span className="count">{visible.length} {t('ಮಾಹಿತಿ','listings')}</span>
      </div>

      <div className="cards">
        {visible.map(item =>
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
                <a href={`tel:${item.phone}`}>☎ {t('ಕರೆ ಮಾಡಿ','Call')}</a>
                <a target="_blank" rel="noreferrer"
                  href={`https://wa.me/91${String(item.phone || '').replace(/\\D/g,'').slice(-10)}`}>
                  WhatsApp ↗
                </a>
              </div>
            </div>
          </article>
        )}
      </div>

      {!visible.length && <div className="empty">🔎<p>{t('ಯಾವುದೇ ಮಾಹಿತಿ ಕಂಡುಬಂದಿಲ್ಲ.','No listings found.')}</p></div>}

      <section className="join">
        <h2>{t('ನಿಮ್ಮ ವ್ಯಾಪಾರವನ್ನು ಸುಳ್ಯದ ಜನರಿಗೆ ತಲುಪಿಸಿ','Reach people across Sullia')}</h2>
        <p>{t('ನಿಮ್ಮ ಅಂಗಡಿ, ಸೇವೆ ಅಥವಾ ಉದ್ಯೋಗ ಮಾಹಿತಿಯನ್ನು ಸೇರಿಸಿ.','Add your shop, service or job opening.')}</p>
        <button className="primary" onClick={() => setShowForm(true)}>
          {t('ಉಚಿತವಾಗಿ ಮಾಹಿತಿ ಸೇರಿಸಿ','Add listing')}
        </button>
      </section>
    </main>

    <footer>© {new Date().getFullYear()} NAMMA OORU · {t('ಸುಳ್ಯ ತಾಲೂಕು','Sullia Taluk')}</footer>

    {showForm && <div className="overlay" onClick={() => setShowForm(false)}>
      <form className="modal" onClick={e => e.stopPropagation()} onSubmit={submit}>
        <button type="button" className="close" onClick={() => setShowForm(false)}>×</button>
        <h2>{t('ಮಾಹಿತಿ ಸೇರಿಸಿ','Add a listing')}</h2>
        <label>{t('ಶೀರ್ಷಿಕೆ','Title')}
          <input required value={form.title} onChange={e => setForm({...form,title:e.target.value})}/>
        </label>
        <label>{t('ವಿವರಣೆ','Description')}
          <textarea value={form.description} onChange={e => setForm({...form,description:e.target.value})}/>
        </label>
        <label>{t('ವಿಭಾಗ','Category')}
          <select value={form.category} onChange={e => setForm({...form,category:e.target.value})}>
            {categories.slice(1).map(c => <option value={c.id} key={c.id}>{t(c.kn,c.en)}</option>)}
          </select>
        </label>
        <label>{t('ಊರು / ಪ್ರದೇಶ','Area')}
          <input value={form.area} onChange={e => setForm({...form,area:e.target.value})}/>
        </label>
        <label>{t('ಫೋನ್ ಸಂಖ್ಯೆ','Phone number')}
          <input required inputMode="tel" value={form.phone} onChange={e => setForm({...form,phone:e.target.value})}/>
        </label>
        {status && <p className="status">{status}</p>}
        <button className="primary full">{t('ಸಲ್ಲಿಸಿ','Submit')}</button>
        <small>{t('ಪ್ರಕಟಿಸುವ ಮೊದಲು ನಿರ್ವಾಹಕರ ಪರಿಶೀಲನೆ ಅಗತ್ಯ.','Admin approval is required before publishing.')}</small>
      </form>
    </div>}
  </div>;
}
