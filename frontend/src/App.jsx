import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity, ArrowDownRight, ArrowUpRight, Bell, Bike, Check, CircleDollarSign,
  Clock3, Coins, House, Leaf, LockKeyhole, LogOut, Map, MapPin, Menu, PackageCheck, Plus,
  Recycle, Search, Settings2, ShoppingBag, Trash2, Truck, Users, Wallet, X
} from 'lucide-react';
import { api, jsonRequest } from './api.js';
import MapView from './MapView.jsx';

const navItems = [
  { id: 'dashboard', label: 'Dashboard', icon: House },
  { id: 'map', label: 'Peta Lokasi', icon: MapPin },
  { id: 'orders', label: 'Pesan Jemput', icon: ShoppingBag },
  { id: 'categories', label: 'Kategori Sampah', icon: Recycle },
  { id: 'assignments', label: 'Penugasan Petugas', icon: Bike },
  { id: 'transactions', label: 'Transaksi', icon: Wallet },
  { id: 'users', label: 'Data Pengguna', icon: Users }
];
const pageTitles = {
  dashboard: 'Dashboard', map: 'Peta Lokasi', orders: 'Pesan Jemput',
  categories: 'Kategori Sampah', assignments: 'Penugasan Petugas',
  transactions: 'Transaksi', users: 'Data Pengguna'
};
const roleLabels = { admin: 'Administrator', pelanggan: 'Pelanggan', petugas: 'Petugas' };
const currency = (value) => new Intl.NumberFormat('id-ID', {
  style: 'currency', currency: 'IDR', maximumFractionDigits: 0
}).format(Number(value || 0));
const dateTime = (value) => value ? new Date(value).toLocaleString('id-ID', {
  day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit'
}) : '—';
const statusClass = (status = '') => `status status-${status.replaceAll('_', '-')}`;

function App() {
  const [page, setPage] = useState('dashboard');
  const [authUser, setAuthUser] = useState(null);
  const [sessionReady, setSessionReady] = useState(false);
  const [sessionError, setSessionError] = useState('');
  const [data, setData] = useState({ dashboard: null, points: [], orders: [], categories: [], users: [], collectors: [], assignments: [], transactions: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [search, setSearch] = useState('');
  const [mobileNav, setMobileNav] = useState(false);
  const role = authUser?.role || 'pelanggan';
  const userId = authUser?.user_id;

  const refresh = useCallback(async () => {
    if (!authUser) return;
    setError('');
    try {
      if (authUser.role === 'admin') {
        const [dashboard, points, orders, categories, users, collectors, assignments, transactions] = await Promise.all([
          api('/dashboard'), api('/points'), api('/orders'), api('/categories'),
          api('/users'), api('/collectors'), api('/assignments'), api('/transactions')
        ]);
        setData({ dashboard, points, orders, categories, users, collectors, assignments, transactions });
      } else {
        const [dashboard, points, orders, categories, transactions] = await Promise.all([
          api('/dashboard'), api('/points'), api('/orders'), api('/categories'), api('/transactions')
        ]);
        setData({ dashboard, points, orders, categories, users: [authUser], collectors: [], assignments: [], transactions });
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [authUser]);

  useEffect(() => {
    let active = true;
    api('/auth/me')
      .then(({ user }) => { if (active) setAuthUser(user); })
      .catch((err) => { if (active && !err.message.includes('login')) setSessionError(err.message); })
      .finally(() => { if (active) setSessionReady(true); });
    return () => { active = false; };
  }, []);
  useEffect(() => { if (authUser) refresh(); }, [authUser, refresh]);
  useEffect(() => {
    if (!notice) return undefined;
    const timer = setTimeout(() => setNotice(''), 3500);
    return () => clearTimeout(timer);
  }, [notice]);
  const currentUser = authUser;

  async function act(action, successMessage) {
    try {
      await action();
      await refresh();
      setNotice(successMessage);
      return true;
    } catch (err) {
      setError(err.message);
      return false;
    }
  }

  async function logout() {
    try {
      await api('/auth/logout', { method: 'POST' });
      setAuthUser(null);
      setData({ dashboard: null, points: [], orders: [], categories: [], users: [], collectors: [], assignments: [], transactions: [] });
      setPage('dashboard');
    } catch (err) {
      setError(err.message);
    }
  }

  const filteredOrders = useMemo(() => {
    const term = search.toLowerCase();
    return data.orders.filter((order) => `${order.nama_pelanggan} ${order.nama_titik} ${order.order_id} ${order.status}`.toLowerCase().includes(term));
  }, [data.orders, search]);

  if (!sessionReady) return <div className="auth-loading"><span className="loading-line"><span /> Memeriksa sesi akun...</span></div>;
  if (!authUser) return <AuthPage onAuthenticated={(user) => {
    setAuthUser(user);
    setSessionError('');
    setPage('dashboard');
  }} initialError={sessionError} />;

  return (
    <div className="app-shell">
      <aside className={`sidebar ${mobileNav ? 'sidebar-open' : ''}`}>
        <div className="brand">
          <div className="brand-mark"><Recycle size={23} strokeWidth={2.5} /></div>
          <div><strong>GeoSampah</strong><span>PANGKALPINANG</span></div>
          <button className="mobile-close icon-button" onClick={() => setMobileNav(false)} aria-label="Tutup menu"><X size={19} /></button>
        </div>
        <div className="workspace-label">WORKSPACE</div>
        <nav className="nav-list">
          {navItems.filter(({ id }) => role === 'admin' || !['assignments', 'users'].includes(id)).map(({ id, label, icon: Icon }) => (
            <button key={id} onClick={() => { setPage(id); setMobileNav(false); }} className={`nav-item ${page === id ? 'active' : ''}`}>
              <Icon size={18} strokeWidth={2} /><span>{label}</span>
              {id === 'orders' && data.orders.filter((order) => order.status === 'menunggu').length > 0 &&
                <span className="nav-count">{data.orders.filter((order) => order.status === 'menunggu').length}</span>}
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="sidebar-user">
            <div className="avatar avatar-green">{(currentUser?.nama || 'A').slice(0, 1)}</div>
            <div className="user-meta"><strong>{currentUser?.nama || 'Andrean Marsyah'}</strong><span>{roleLabels[role]}</span></div>
            <button className="icon-button" title="Keluar" onClick={logout}><LogOut size={17} /></button>
          </div>
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <button className="mobile-menu icon-button" onClick={() => setMobileNav(true)} aria-label="Buka menu"><Menu size={20} /></button>
          <div className="heading">
            <div className="welcome">Selamat datang kembali, {currentUser?.nama?.split(' ')[0] || 'Andrean'} <span>👋</span></div>
            <h1>{pageTitles[page]}</h1>
          </div>
          <div className="top-actions">
            <label className="searchbox">
              <Search size={17} />
              <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Cari pesanan..." />
              <kbd>⌘ K</kbd>
            </label>
            <button className="icon-button notification" aria-label="Notifikasi"><Bell size={19} /><i /></button>
            <div className="profile-picker">
              <div className="avatar avatar-photo">{(currentUser?.nama || 'A').slice(0, 1)}</div>
              <div className="user-meta profile-name"><strong>{currentUser?.nama || 'Andrean Marsyah'}</strong><span>{roleLabels[role]}</span></div>
              <button className="icon-button profile-logout" title="Keluar" onClick={logout}><LogOut size={16} /></button>
            </div>
          </div>
        </header>

        <div className="page-content">
          {error && <div className="alert alert-error"><span>{error}</span><button onClick={() => setError('')} aria-label="Tutup"><X size={17} /></button></div>}
          {loading && <div className="loading-line"><span /> Menghubungkan ke GeoSampah API...</div>}
          {page === 'dashboard' && <Dashboard data={data} setPage={setPage} />}
          {page === 'map' && <MapPage points={data.points} orders={data.orders} role={role} act={act} />}
          {page === 'orders' && <OrdersPage data={data} orders={filteredOrders} role={role} userId={userId} act={act} setPage={setPage} />}
          {page === 'categories' && <CategoriesPage data={data.categories} role={role} act={act} />}
          {page === 'assignments' && <AssignmentsPage data={data} role={role} act={act} />}
          {page === 'transactions' && <TransactionsPage data={data.transactions} role={role} act={act} />}
          {page === 'users' && role === 'admin' && <UsersPage data={data.users} role={role} act={act} />}
        </div>
        <footer className="footer"><span>© 2026 GeoSampah Bangka Belitung</span><span>Dibuat untuk Pangkalpinang <Leaf size={13} /></span></footer>
      </main>
      {notice && <div className="toast"><span className="toast-check"><Check size={16} /></span>{notice}</div>}
    </div>
  );
}

function AuthPage({ onAuthenticated, initialError }) {
  const [mode, setMode] = useState('login');
  const [role, setRole] = useState('pelanggan');
  const [form, setForm] = useState({
    nama: '', no_hp: '', email: '', alamat: '', password: '', admin_code: ''
  });
  const [error, setError] = useState(initialError || '');
  const [pending, setPending] = useState(false);
  const registering = mode === 'register';
  const update = (key, value) => setForm((current) => ({ ...current, [key]: value }));

  async function submit(event) {
    event.preventDefault();
    setError('');
    setPending(true);
    try {
      const path = registering ? '/auth/register' : '/auth/login';
      const body = registering ? { ...form, role } : { email: form.email, password: form.password };
      const response = await api(path, jsonRequest('POST', body));
      onAuthenticated(response.user);
    } catch (err) {
      setError(err.message);
    } finally {
      setPending(false);
    }
  }

  return (
    <main className="auth-page">
      <section className="auth-visual">
        <div className="auth-brand"><div className="brand-mark"><Recycle size={23} strokeWidth={2.5} /></div><div><strong>GeoSampah</strong><span>BANGKA BELITUNG</span></div></div>
        <div className="auth-visual-copy">
          <div className="eyebrow"><span className="live-dot" /> PANGKALPINANG LEBIH BERSIH</div>
          <h1>Ubah sampah<br />jadi <em>masa depan.</em></h1>
          <p>Jadwalkan penjemputan, temukan mitra daur ulang, dan ikut menjaga lingkungan Bangka Belitung.</p>
        </div>
        <div className="auth-visual-art"><div className="auth-ring ring-one" /><div className="auth-ring ring-two" /><div className="auth-plant plant-a" /><div className="auth-plant plant-b" /><div className="auth-glass"><Recycle size={52} /></div><span className="auth-floating-leaf"><Leaf size={22} /></span></div>
        <div className="auth-visual-footer"><span><MapPin size={14} /> Pangkalpinang, Bangka Belitung</span><span>Mulai dari satu langkah kecil.</span></div>
      </section>
      <section className="auth-form-side">
        <div className="auth-mobile-brand"><div className="brand-mark"><Recycle size={21} /></div><strong>GeoSampah Babel</strong></div>
        <div className="auth-form-wrap">
          <div className="auth-welcome">{registering ? 'GABUNG BERSAMA KAMI' : 'SELAMAT DATANG KEMBALI'}</div>
          <h2>{registering ? 'Buat akun baru' : 'Masuk ke akun Anda'}</h2>
          <p className="auth-description">{registering ? 'Daftar untuk mulai mengatur layanan penjemputan sampah.' : 'Masuk untuk mengelola penjemputan dan aktivitas daur ulang Anda.'}</p>
          <div className="auth-tabs"><button type="button" className={!registering ? 'selected' : ''} onClick={() => { setMode('login'); setError(''); }}>Masuk</button><button type="button" className={registering ? 'selected' : ''} onClick={() => { setMode('register'); setError(''); }}>Buat akun</button></div>
          {error && <div className="alert alert-error auth-error"><span>{error}</span></div>}
          <form className="auth-form" onSubmit={submit}>
            {registering && <>
              <Field label="Nama lengkap"><input required autoComplete="name" value={form.nama} onChange={(event) => update('nama', event.target.value)} placeholder="Nama Anda" /></Field>
              <div className="auth-fields-row">
                <Field label="Nomor telepon"><input required autoComplete="tel" value={form.no_hp} onChange={(event) => update('no_hp', event.target.value)} placeholder="08xxxxxxxxxx" /></Field>
                <Field label="Daftar sebagai"><select value={role} onChange={(event) => setRole(event.target.value)}><option value="pelanggan">Pelanggan</option><option value="admin">Admin</option></select></Field>
              </div>
              <Field label="Alamat"><input required autoComplete="street-address" value={form.alamat} onChange={(event) => update('alamat', event.target.value)} placeholder="Alamat di Pangkalpinang" /></Field>
              {role === 'admin' && <Field label="Kode pendaftaran admin"><input required type="password" autoComplete="off" value={form.admin_code} onChange={(event) => update('admin_code', event.target.value)} placeholder="Masukkan kode dari backend/.env" /></Field>}
            </>}
            <Field label="Email"><input required type="email" autoComplete="email" value={form.email} onChange={(event) => update('email', event.target.value)} placeholder="nama@email.com" /></Field>
            <Field label="Kata sandi"><input required type="password" minLength="8" autoComplete={registering ? 'new-password' : 'current-password'} value={form.password} onChange={(event) => update('password', event.target.value)} placeholder={registering ? 'Minimal 8 karakter' : 'Masukkan kata sandi'} /></Field>
            <button className="button button-primary auth-submit" disabled={pending}>{pending ? 'Memproses...' : registering ? 'Buat akun' : 'Masuk'} <ArrowUpRight size={16} /></button>
          </form>
          <div className="auth-switch">{registering ? 'Sudah punya akun?' : 'Belum punya akun?'} <button type="button" onClick={() => { setMode(registering ? 'login' : 'register'); setError(''); }}>{registering ? 'Masuk' : 'Daftar sekarang'}</button></div>
          <div className="auth-security"><LockKeyhole size={14} /><span>Kata sandi dienkripsi dan sesi login disimpan dengan aman.</span></div>
        </div>
        <div className="auth-copyright">© 2026 GeoSampah Bangka Belitung</div>
      </section>
    </main>
  );
}

function Dashboard({ data, setPage }) {
  const stats = data.dashboard || {};
  const counts = Object.fromEntries((stats.statuses || []).map((item) => [item.status, Number(item.total)]));
  const total = Number(stats.total_orders || 0);
  const statusList = [
    { key: 'menunggu', label: 'Menunggu', color: 'var(--amber)' },
    { key: 'diterima', label: 'Diterima', color: 'var(--teal)' },
    { key: 'dijemput', label: 'Dijemput', color: 'var(--blue)' },
    { key: 'selesai', label: 'Selesai', color: 'var(--green)' }
  ];
  return (
    <>
      <div className="stats-grid">
        <StatCard title="Total Pesanan" value={stats.total_orders || 0} icon={ShoppingBag} note="Seluruh pesanan terdaftar" tone="green" />
        <StatCard title="Sampah Terkumpul" value={`${Number(stats.total_weight || 0).toLocaleString('id-ID')} kg`} icon={PackageCheck} note="Pesanan yang selesai" tone="teal" />
        <StatCard title="Pendapatan Transaksi" value={currency(stats.revenue)} icon={CircleDollarSign} note="Pembayaran telah lunas" tone="purple" />
        <StatCard title="Titik Mitra Aktif" value={stats.active_points || 0} icon={MapPin} note="Lokasi siap menerima sampah" tone="orange" />
      </div>

      <div className="dashboard-grid">
        <section className="card status-card">
          <div className="card-heading"><div><div className="section-kicker">RINGKASAN</div><h3>Status pesanan</h3></div><button className="text-button" onClick={() => setPage('orders')}>Lihat semua <ArrowUpRight size={14} /></button></div>
          <div className="status-total"><strong>{total}</strong><span>pesanan keseluruhan</span></div>
          <div className="progress-track">
            {statusList.map((status) => <span key={status.key} style={{ width: `${total ? counts[status.key] / total * 100 : 0}%`, background: status.color }} />)}
          </div>
          <div className="status-legend">
            {statusList.map((status) => <div key={status.key}><i style={{ background: status.color }} /><span>{status.label}</span><strong>{counts[status.key] || 0}</strong></div>)}
          </div>
          <div className="completion-note"><div className="completion-icon"><Activity size={17} /></div><span><strong>{total ? Math.round((counts.selesai || 0) / total * 100) : 0}%</strong> pesanan berhasil diselesaikan</span><ArrowUpRight size={16} /></div>
        </section>

        <section className="card pickup-card">
          <div className="card-heading"><div><div className="section-kicker">JADWAL TERDEKAT</div><h3>Antrian penjemputan</h3></div><button className="round-arrow" onClick={() => setPage('orders')}><ArrowUpRight size={17} /></button></div>
          {data.dashboard?.upcoming?.length ? <div className="upcoming-list">
            {data.dashboard.upcoming.slice(0, 4).map((item) => (
              <div className="upcoming-row" key={item.order_id}>
                <div className="date-box"><strong>{new Date(item.jadwal_jemput).toLocaleDateString('id-ID', { day: '2-digit' })}</strong><span>{new Date(item.jadwal_jemput).toLocaleDateString('id-ID', { month: 'short' })}</span></div>
                <div className="upcoming-info"><strong>{item.nama_pelanggan}</strong><span>{item.nama_titik}</span></div>
                <div className="upcoming-time"><Clock3 size={13} />{new Date(item.jadwal_jemput).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}</div>
              </div>
            ))}
          </div> : <EmptyState text="Belum ada jadwal penjemputan." />}
          <button className="button button-soft full-button" onClick={() => setPage('orders')}>Kelola jadwal <ArrowUpRight size={15} /></button>
        </section>

        <section className="card recent-card">
          <div className="card-heading"><div><div className="section-kicker">AKTIVITAS TERBARU</div><h3>Pesanan terbaru</h3></div><button className="text-button" onClick={() => setPage('orders')}>Lihat semua <ArrowUpRight size={14} /></button></div>
          <div className="table-scroll">
            <table><thead><tr><th>Pelanggan</th><th>Mitra tujuan</th><th>Jadwal jemput</th><th>Status</th></tr></thead>
              <tbody>{data.dashboard?.recentOrders?.length ? data.dashboard.recentOrders.slice(0, 5).map((order) => (
                <tr key={order.order_id}><td><div className="customer-cell"><div className="mini-avatar">{order.nama_pelanggan?.slice(0, 1)}</div><div><strong>{order.nama_pelanggan}</strong><span>Pesanan #{order.order_id}</span></div></div></td><td>{order.nama_titik}</td><td>{dateTime(order.jadwal_jemput)}</td><td><span className={statusClass(order.status)}>{order.status}</span></td></tr>
              )) : <tr><td colSpan="4"><EmptyState text="Belum ada pesanan masuk." /></td></tr>}</tbody>
            </table>
          </div>
        </section>

        <section className="map-teaser card">
          <div className="map-teaser-copy"><div className="section-kicker">JELAJAHI KOTA</div><h3>Titik daur ulang<br />di sekitar Anda</h3><p>Temukan mitra dan lokasi pengolahan sampah terdekat.</p><button className="button button-primary" onClick={() => setPage('map')}>Buka peta <Map size={15} /></button></div>
          <div className="teaser-map">
            <MapView points={data.points} orders={data.orders} height="100%" />
            <div className="teaser-map-legend"><span><i className="legend-green" /> Mitra</span><span><i className="legend-orange" /> Pelanggan</span></div>
          </div>
        </section>
      </div>
    </>
  );
}

function StatCard({ title, value, icon: Icon, note, tone }) {
  return <section className="card stat-card"><div className={`stat-icon icon-${tone}`}><Icon size={19} /></div><div className="stat-trend"><ArrowUpRight size={13} /> live</div><span className="stat-title">{title}</span><strong className="stat-value">{value}</strong><span className="stat-note">{note}</span></section>;
}

function MapPage({ points, orders, role, act }) {
  const [selected, setSelected] = useState(null);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({});
  const startEdit = (point = {}) => { setEditing(point.point_id || 'new'); setForm(point); };
  const save = async (event) => {
    event.preventDefault();
    const path = editing === 'new' ? '/points' : `/points/${editing}`;
    const ok = await act(() => api(path, jsonRequest(editing === 'new' ? 'POST' : 'PUT', {
      nama_titik: form.nama_titik, jenis_titik: form.jenis_titik, alamat: form.alamat,
      longitude: form.longitude ?? selected?.longitude, latitude: form.latitude ?? selected?.latitude,
      status: form.status || 'aktif'
    })), 'Data titik mitra berhasil disimpan.');
    if (ok) { setEditing(null); setSelected(null); }
  };
  const change = (key, value) => setForm((current) => ({ ...current, [key]: value }));
  return (
    <>
      <div className="page-intro"><div><div className="section-kicker">GEOSPASIAL PANGKALPINANG</div><h2>Jelajahi titik pengumpulan</h2><p>Temukan lokasi mitra dan pantau titik penjemputan sampah secara langsung.</p></div>{role === 'admin' && <button className="button button-primary" onClick={() => startEdit()}><Plus size={16} /> Tambah titik mitra</button>}</div>
      <div className="map-page-grid">
        <section className="card map-main"><div className="card-heading"><div><div className="section-kicker">PETA INTERAKTIF</div><h3>Pangkalpinang, Bangka Belitung</h3></div><span className="map-live"><i /> {points.length} titik mitra</span></div>
          <MapView points={points} orders={orders} onPick={setSelected} selected={selected} height="520px" />
          <div className="map-legend"><span><i className="legend-green" /> Mitra</span><span><i className="legend-orange" /> Lokasi pelanggan</span><span className="coordinate-read">{selected ? `Titik dipilih: ${selected.latitude.toFixed(5)}, ${selected.longitude.toFixed(5)}` : 'Klik peta untuk memilih koordinat'}</span></div>
        </section>
        <section className="card point-list-card"><div className="card-heading"><div><div className="section-kicker">MITRA TERDAFTAR</div><h3>Lokasi pengolahan</h3></div><span className="point-count">{points.length}</span></div>
          {points.map((point) => <div className="point-row" key={point.point_id}>
            <div className="point-icon"><MapPin size={18} /></div><div className="point-info"><strong>{point.nama_titik}</strong><span>{point.jenis_titik}</span><small>{point.alamat}</small></div>
            <span className={statusClass(point.status)}>{point.status}</span>
            {role === 'admin' && <button className="icon-button tiny" title="Edit titik" onClick={() => startEdit(point)}><Settings2 size={15} /></button>}
          </div>)}
          {!points.length && <EmptyState text="Belum ada titik mitra." />}
          <div className="point-tip"><Leaf size={16} /><span>Data koordinat peta tersimpan sebagai POINT geospasial MySQL.</span></div>
        </section>
      </div>
      {editing && <Modal title={editing === 'new' ? 'Tambah titik mitra' : 'Ubah titik mitra'} onClose={() => setEditing(null)}>
        <form className="form-grid" onSubmit={save}>
          <Field label="Nama titik"><input required value={form.nama_titik || ''} onChange={(e) => change('nama_titik', e.target.value)} placeholder="Nama bank sampah / TPS3R" /></Field>
          <Field label="Jenis titik"><select value={form.jenis_titik || 'Bank Sampah'} onChange={(e) => change('jenis_titik', e.target.value)}><option>TPS3R</option><option>Bank Sampah</option><option>Pengepul</option></select></Field>
          <Field label="Alamat" wide><textarea required value={form.alamat || ''} onChange={(e) => change('alamat', e.target.value)} /></Field>
          <Field label="Longitude"><input type="number" step="any" required value={form.longitude ?? selected?.longitude ?? ''} onChange={(e) => change('longitude', e.target.value)} /></Field>
          <Field label="Latitude"><input type="number" step="any" required value={form.latitude ?? selected?.latitude ?? ''} onChange={(e) => change('latitude', e.target.value)} /></Field>
          <Field label="Status"><select value={form.status || 'aktif'} onChange={(e) => change('status', e.target.value)}><option value="aktif">Aktif</option><option value="nonaktif">Nonaktif</option></select></Field>
          <div className="form-actions"><button type="button" className="button button-soft" onClick={() => setEditing(null)}>Batal</button><button className="button button-primary">Simpan titik</button></div>
        </form>
      </Modal>}
    </>
  );
}

function OrdersPage({ data, orders, role, userId, act, setPage }) {
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState(null);
  const [form, setForm] = useState({ point_id: '', jadwal_jemput: '', items: [{ category_id: '', berat_kg: '' }] });
  const isCustomer = role === 'pelanggan';
  const visibleOrders = isCustomer ? orders.filter((order) => Number(order.user_id) === Number(userId)) : role === 'petugas' ? orders.filter((order) => ['diterima', 'dijemput'].includes(order.status)) : orders;
  const estimate = form.items.reduce((sum, item) => {
    const category = data.categories.find((entry) => Number(entry.category_id) === Number(item.category_id));
    return sum + Number(item.berat_kg || 0) * Number(category?.harga_per_kg || 0);
  }, 0);
  const setItem = (index, key, value) => setForm((old) => ({ ...old, items: old.items.map((item, i) => i === index ? { ...item, [key]: value } : item) }));
  const submit = async (event) => {
    event.preventDefault();
    if (!selected) return;
    const ok = await act(() => api('/orders', jsonRequest('POST', {
      user_id: userId, point_id: Number(form.point_id), jadwal_jemput: form.jadwal_jemput,
      longitude: selected.longitude, latitude: selected.latitude,
      items: form.items.map((item) => ({ category_id: Number(item.category_id), berat_kg: Number(item.berat_kg) }))
    })), 'Permintaan penjemputan berhasil dibuat.');
    if (ok) { setOpen(false); setSelected(null); setForm({ point_id: '', jadwal_jemput: '', items: [{ category_id: '', berat_kg: '' }] }); }
  };
  const updateStatus = (order, status) => act(() => api(`/orders/${order.order_id}/status`, jsonRequest('PATCH', { status })), `Status pesanan #${order.order_id} diperbarui.`);
  return (
    <>
      <div className="page-intro"><div><div className="section-kicker">LAYANAN JEMPUT TERJADWAL</div><h2>{isCustomer ? 'Permintaan penjemputan Anda' : 'Kelola pesanan penjemputan'}</h2><p>Pantau status, rincian sampah terpilah, serta jadwal pengambilan.</p></div>
        {role !== 'petugas' && <button className="button button-primary" onClick={() => setOpen(true)}><Plus size={16} /> Buat pesanan</button>}
        {role === 'petugas' && <button className="button button-soft" onClick={() => setPage('assignments')}><Bike size={16} /> Lihat tugas saya</button>}
      </div>
      <div className="order-overview">
        <div className="card compact-metric"><span className="metric-icon"><ShoppingBag size={17} /></span><span>Total pesanan</span><strong>{visibleOrders.length}</strong></div>
        <div className="card compact-metric"><span className="metric-icon metric-amber"><Clock3 size={17} /></span><span>Menunggu</span><strong>{visibleOrders.filter((item) => item.status === 'menunggu').length}</strong></div>
        <div className="card compact-metric"><span className="metric-icon metric-teal"><Truck size={17} /></span><span>Dalam perjalanan</span><strong>{visibleOrders.filter((item) => ['diterima', 'dijemput'].includes(item.status)).length}</strong></div>
        <div className="card compact-metric"><span className="metric-icon metric-green"><Check size={17} /></span><span>Selesai</span><strong>{visibleOrders.filter((item) => item.status === 'selesai').length}</strong></div>
      </div>
      <section className="card table-card"><div className="card-heading"><div><div className="section-kicker">DAFTAR PENJEMPUTAN</div><h3>Pesanan terbaru</h3></div><span className="result-count">{visibleOrders.length} pesanan</span></div>
        <div className="table-scroll"><table><thead><tr><th>ID / Pelanggan</th><th>Mitra tujuan</th><th>Jenis sampah</th><th>Berat</th><th>Jadwal jemput</th><th>Status</th><th>Aksi</th></tr></thead><tbody>
          {visibleOrders.length ? visibleOrders.map((order) => <tr key={order.order_id}>
            <td><div className="customer-cell"><div className="mini-avatar">{order.nama_pelanggan?.slice(0, 1)}</div><div><strong>{order.nama_pelanggan}</strong><span>#{order.order_id} · {order.no_hp}</span></div></div></td>
            <td>{order.nama_titik}</td><td>{order.details?.map((item) => item.nama_kategori).join(', ') || '—'}</td>
            <td>{Number(order.total_berat).toLocaleString('id-ID')} kg</td><td>{dateTime(order.jadwal_jemput)}</td><td><span className={statusClass(order.status)}>{order.status}</span></td>
            <td><div className="row-actions">
              {role === 'admin' && order.status === 'menunggu' && <button className="button button-mini button-soft" onClick={() => setPage('assignments')}>Tugaskan</button>}
              {['admin', 'petugas'].includes(role) && order.status === 'diterima' && <button className="button button-mini button-soft" onClick={() => updateStatus(order, 'dijemput')}>Mulai jemput</button>}
              {['admin', 'petugas'].includes(role) && order.status === 'dijemput' && <button className="button button-mini button-primary" onClick={() => updateStatus(order, 'selesai')}>Selesaikan</button>}
              {role === 'admin' && <button className="icon-button tiny" title="Lihat di peta" onClick={() => setPage('map')}><MapPin size={15} /></button>}
            </div></td>
          </tr>) : <tr><td colSpan="7"><EmptyState text="Belum ada pesanan yang sesuai." /></td></tr>}
        </tbody></table></div>
      </section>
      {open && <Modal title="Jadwalkan penjemputan" onClose={() => setOpen(false)} wide>
        <form onSubmit={submit} className="order-form">
          <div className="form-grid">
            <Field label="Pilih mitra tujuan"><select required value={form.point_id} onChange={(e) => setForm((old) => ({ ...old, point_id: e.target.value }))}><option value="">Pilih lokasi mitra</option>{data.points.filter((point) => point.status === 'aktif').map((point) => <option value={point.point_id} key={point.point_id}>{point.nama_titik} · {point.jenis_titik}</option>)}</select></Field>
            <Field label="Jadwal penjemputan"><input required type="datetime-local" value={form.jadwal_jemput} onChange={(e) => setForm((old) => ({ ...old, jadwal_jemput: e.target.value }))} /></Field>
          </div>
          <div className="pinpoint-heading"><div><strong><MapPin size={15} /> Titik jemput pelanggan</strong><span>Klik pada peta untuk meletakkan pin lokasi Anda</span></div><span className="coordinate-read">{selected ? `${selected.latitude.toFixed(5)}, ${selected.longitude.toFixed(5)}` : 'Belum dipilih'}</span></div>
          <MapView points={data.points} onPick={setSelected} selected={selected} height="280px" />
          <div className="items-heading"><strong>Jenis sampah & estimasi berat</strong><button type="button" className="text-button" onClick={() => setForm((old) => ({ ...old, items: [...old.items, { category_id: '', berat_kg: '' }] }))}><Plus size={14} /> Tambah jenis</button></div>
          {form.items.map((item, index) => <div className="item-input-row" key={index}>
            <select required value={item.category_id} onChange={(e) => setItem(index, 'category_id', e.target.value)}><option value="">Pilih kategori sampah</option>{data.categories.map((cat) => <option key={cat.category_id} value={cat.category_id}>{cat.nama_kategori} · {currency(cat.harga_per_kg)}/kg</option>)}</select>
            <label className="weight-input"><input required type="number" min="0.1" step="0.1" placeholder="Berat" value={item.berat_kg} onChange={(e) => setItem(index, 'berat_kg', e.target.value)} /><span>kg</span></label>
            <button type="button" className="icon-button tiny delete-button" disabled={form.items.length === 1} onClick={() => setForm((old) => ({ ...old, items: old.items.filter((_, i) => i !== index) }))}><Trash2 size={15} /></button>
          </div>)}
          <div className="estimate-box"><div><span>Estimasi nilai sampah</span><strong>{currency(estimate)}</strong></div><div><span>Biaya layanan</span><strong>{currency(5000)}</strong></div><div className="estimate-total"><span>Total estimasi</span><strong>{currency(estimate + 5000)}</strong></div></div>
          <div className="form-actions"><button type="button" className="button button-soft" onClick={() => setOpen(false)}>Batal</button><button className="button button-primary" disabled={!selected}><Truck size={16} /> Kirim permintaan</button></div>
        </form>
      </Modal>}
    </>
  );
}

function CategoriesPage({ data, role, act }) {
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({ nama_kategori: '', satuan: 'kg', harga_per_kg: '' });
  const openForm = (item) => { setEditing(item?.category_id || 'new'); setForm(item || { nama_kategori: '', satuan: 'kg', harga_per_kg: '' }); };
  const save = async (event) => {
    event.preventDefault();
    const method = editing === 'new' ? 'POST' : 'PUT';
    const path = editing === 'new' ? '/categories' : `/categories/${editing}`;
    if (await act(() => api(path, jsonRequest(method, form)), 'Kategori berhasil disimpan.')) setEditing(null);
  };
  const deleteCategory = (item) => {
    if (window.confirm(`Hapus kategori "${item.nama_kategori}"?`)) act(() => api(`/categories/${item.category_id}`, { method: 'DELETE' }), 'Kategori berhasil dihapus.');
  };
  return <>
    <div className="page-intro"><div><div className="section-kicker">DAUR ULANG & NILAI EKONOMI</div><h2>Katalog harga sampah</h2><p>Harga estimasi dihitung dari berat sampah dan harga per kilogram.</p></div>{role === 'admin' && <button className="button button-primary" onClick={() => openForm()}><Plus size={16} /> Tambah kategori</button>}</div>
    <div className="category-grid">{data.map((item, index) => {
      const icons = [Recycle, PackageCheck, Leaf, Coins]; const Icon = icons[index % icons.length];
      return <section className="card category-card" key={item.category_id}><div className={`category-icon category-tone-${index % 4}`}><Icon size={21} /></div><div className="category-tag">MATERIAL DAUR ULANG</div><h3>{item.nama_kategori}</h3><div className="category-price">{currency(item.harga_per_kg)}<span> / {item.satuan || 'kg'}</span></div><div className="category-bottom"><span>Harga estimasi per kilogram</span>{role === 'admin' && <div><button className="text-button" onClick={() => openForm(item)}>Ubah</button><button className="icon-button tiny delete-button" onClick={() => deleteCategory(item)}><Trash2 size={15} /></button></div>}</div></section>;
    })}</div>
    <div className="card rate-note"><div className="note-icon"><Leaf size={18} /></div><div><strong>Perkiraan nilai dapat berubah</strong><p>Nilai akhir ditentukan setelah sampah ditimbang dan diverifikasi petugas mitra.</p></div><ArrowDownRight size={17} /></div>
    {editing && <Modal title={editing === 'new' ? 'Tambah kategori sampah' : 'Ubah harga kategori'} onClose={() => setEditing(null)}><form className="form-grid" onSubmit={save}>
      <Field label="Nama kategori" wide><input required value={form.nama_kategori} onChange={(e) => setForm({ ...form, nama_kategori: e.target.value })} /></Field>
      <Field label="Harga per kg"><input required type="number" min="0" step="100" value={form.harga_per_kg} onChange={(e) => setForm({ ...form, harga_per_kg: e.target.value })} /></Field>
      <Field label="Satuan"><input value={form.satuan || 'kg'} onChange={(e) => setForm({ ...form, satuan: e.target.value })} /></Field>
      <div className="form-actions"><button type="button" className="button button-soft" onClick={() => setEditing(null)}>Batal</button><button className="button button-primary">Simpan kategori</button></div>
    </form></Modal>}
  </>;
}

function AssignmentsPage({ data, role, act }) {
  const [selectedOrder, setSelectedOrder] = useState('');
  const [selectedCollector, setSelectedCollector] = useState('');
  const [tab, setTab] = useState('all');
  const [editingCollector, setEditingCollector] = useState(null);
  const [collectorForm, setCollectorForm] = useState({ nama_petugas: '', no_hp: '', status_petugas: 'aktif' });
  const pending = data.orders.filter((order) => order.status === 'menunggu');
  const assign = async (event) => {
    event.preventDefault();
    if (await act(() => api('/assignments', jsonRequest('POST', { order_id: Number(selectedOrder), collector_id: Number(selectedCollector) })), 'Pesanan berhasil ditugaskan kepada petugas.')) {
      setSelectedOrder(''); setSelectedCollector('');
    }
  };
  const update = (item, status_tugas) => act(() => api(`/assignments/${item.assignment_id}/status`, jsonRequest('PATCH', { status_tugas })), 'Status tugas berhasil diperbarui.');
  const openCollector = (item) => {
    setEditingCollector(item?.collector_id || 'new');
    setCollectorForm(item || { nama_petugas: '', no_hp: '', status_petugas: 'aktif' });
  };
  const saveCollector = async (event) => {
    event.preventDefault();
    const isNew = editingCollector === 'new';
    const path = isNew ? '/collectors' : `/collectors/${editingCollector}`;
    if (await act(() => api(path, jsonRequest(isNew ? 'POST' : 'PUT', collectorForm)), 'Data petugas berhasil disimpan.')) setEditingCollector(null);
  };
  const toggleCollector = (item) => act(() => api(`/collectors/${item.collector_id}`, jsonRequest('PUT', {
    ...item, status_petugas: item.status_petugas === 'aktif' ? 'tidak_aktif' : 'aktif'
  })), 'Status petugas diperbarui.');
  const tasks = data.assignments.filter((item) => tab === 'all' || (tab === 'active' ? !['selesai'].includes(item.status_tugas) : item.status_tugas === 'selesai'));
  return <>
    <div className="page-intro"><div><div className="section-kicker">OPERASIONAL LAPANGAN</div><h2>Penugasan petugas</h2><p>Distribusikan pesanan ke petugas aktif dan pantau progres pengambilan.</p></div></div>
    {role === 'admin' && <section className="card assign-panel"><div className="assign-panel-icon"><Bike size={20} /></div><div className="assign-panel-copy"><div className="section-kicker">PENUGASAN BARU</div><h3>Atur rute penjemputan</h3><p>Pilih pesanan menunggu dan petugas yang tersedia.</p></div><form className="assign-form" onSubmit={assign}>
      <select required value={selectedOrder} onChange={(e) => setSelectedOrder(e.target.value)}><option value="">Pilih pesanan</option>{pending.map((item) => <option key={item.order_id} value={item.order_id}>#{item.order_id} · {item.nama_pelanggan}</option>)}</select>
      <select required value={selectedCollector} onChange={(e) => setSelectedCollector(e.target.value)}><option value="">Pilih petugas aktif</option>{data.collectors.filter((item) => item.status_petugas === 'aktif').map((item) => <option key={item.collector_id} value={item.collector_id}>{item.nama_petugas}</option>)}</select>
      <button className="button button-primary"><Plus size={15} /> Tugaskan</button>
    </form></section>}
    <section className="card table-card"><div className="card-heading"><div><div className="section-kicker">DAFTAR TUGAS</div><h3>{role === 'petugas' ? 'Rute penjemputan saya' : 'Semua penugasan'}</h3></div><div className="tabs"><button className={tab === 'all' ? 'selected' : ''} onClick={() => setTab('all')}>Semua</button><button className={tab === 'active' ? 'selected' : ''} onClick={() => setTab('active')}>Berjalan</button><button className={tab === 'done' ? 'selected' : ''} onClick={() => setTab('done')}>Selesai</button></div></div>
      <div className="table-scroll"><table><thead><tr><th>Petugas</th><th>Pelanggan / lokasi</th><th>Jadwal</th><th>Status tugas</th><th>Rute</th><th>Aksi</th></tr></thead><tbody>
        {tasks.length ? tasks.map((item) => <tr key={item.assignment_id}><td><div className="customer-cell"><div className="mini-avatar mini-avatar-green">{item.nama_petugas?.slice(0, 1)}</div><div><strong>{item.nama_petugas}</strong><span>{item.no_hp}</span></div></div></td>
          <td><strong className="cell-strong">{item.nama_pelanggan}</strong><span className="cell-sub">{item.alamat}</span></td><td>{dateTime(item.jadwal_jemput)}</td><td><span className={statusClass(item.status_tugas)}>{item.status_tugas}</span></td>
          <td><a className="map-link" target="_blank" rel="noreferrer" href={`https://www.google.com/maps?q=${item.latitude},${item.longitude}`}><MapPin size={14} /> Buka peta</a></td><td>{role === 'petugas' && item.status_tugas !== 'selesai' ? <button className="button button-mini button-primary" onClick={() => update(item, item.status_tugas === 'ditugaskan' ? 'diterima' : item.status_tugas === 'diterima' ? 'dijemput' : 'selesai')}>{item.status_tugas === 'ditugaskan' ? 'Terima' : item.status_tugas === 'diterima' ? 'Mulai jemput' : 'Selesaikan'}</button> : '—'}</td>
        </tr>) : <tr><td colSpan="6"><EmptyState text="Belum ada penugasan untuk filter ini." /></td></tr>}
      </tbody></table></div>
    </section>
    <section className="card collector-strip"><div className="card-heading"><div><div className="section-kicker">TIM LAPANGAN</div><h3>Petugas tersedia</h3></div><div className="collector-heading-actions"><span className="result-count">{data.collectors.filter((c) => c.status_petugas === 'aktif').length} aktif</span>{role === 'admin' && <button className="button button-mini button-soft" onClick={() => openCollector()}><Plus size={13} /> Tambah petugas</button>}</div></div><div className="collector-list">{data.collectors.map((collector) => <div className="collector-chip" key={collector.collector_id}><div className="avatar avatar-green">{collector.nama_petugas.slice(0, 1)}</div><div><strong>{collector.nama_petugas}</strong><span>{collector.no_hp}</span></div><i className={collector.status_petugas === 'aktif' ? 'online' : ''} />{role === 'admin' && <button className="text-button" onClick={() => openCollector(collector)}>Ubah</button>}{role === 'admin' && <button className="icon-button tiny" title="Ubah status" onClick={() => toggleCollector(collector)}><Settings2 size={14} /></button>}</div>)}</div></section>
    {editingCollector && <Modal title={editingCollector === 'new' ? 'Tambah petugas' : 'Ubah data petugas'} onClose={() => setEditingCollector(null)}><form className="form-grid" onSubmit={saveCollector}>
      <Field label="Nama petugas" wide><input required value={collectorForm.nama_petugas} onChange={(e) => setCollectorForm({ ...collectorForm, nama_petugas: e.target.value })} /></Field>
      <Field label="Nomor telepon"><input required value={collectorForm.no_hp} onChange={(e) => setCollectorForm({ ...collectorForm, no_hp: e.target.value })} /></Field>
      <Field label="Status"><select value={collectorForm.status_petugas} onChange={(e) => setCollectorForm({ ...collectorForm, status_petugas: e.target.value })}><option value="aktif">Aktif</option><option value="tidak_aktif">Tidak aktif</option></select></Field>
      <div className="form-actions"><button type="button" className="button button-soft" onClick={() => setEditingCollector(null)}>Batal</button><button className="button button-primary">Simpan petugas</button></div>
    </form></Modal>}
  </>;
}

function TransactionsPage({ data, role, act }) {
  const markPaid = (item) => act(() => api(`/transactions/${item.transaction_id}`, jsonRequest('PATCH', { status_bayar: 'lunas' })), `Pembayaran pesanan #${item.order_id} berhasil dicatat.`);
  const updateMethod = (item, metode_bayar) => act(() => api(`/transactions/${item.transaction_id}`, jsonRequest('PATCH', { metode_bayar })), 'Metode pembayaran diperbarui.');
  const stats = { total: data.reduce((sum, item) => sum + Number(item.total_bayar), 0), paid: data.filter((item) => item.status_bayar === 'lunas').reduce((sum, item) => sum + Number(item.total_bayar), 0), pending: data.filter((item) => item.status_bayar === 'belum_bayar').length };
  return <>
    <div className="page-intro"><div><div className="section-kicker">PEMBAYARAN & PENDAPATAN</div><h2>Ringkasan transaksi</h2><p>Pantau estimasi pembayaran penjemputan dan status pelunasan.</p></div></div>
    <div className="order-overview transaction-stats"><div className="card compact-metric"><span className="metric-icon"><Wallet size={17} /></span><span>Total nilai transaksi</span><strong>{currency(stats.total)}</strong></div><div className="card compact-metric"><span className="metric-icon metric-green"><Coins size={17} /></span><span>Pendapatan lunas</span><strong>{currency(stats.paid)}</strong></div><div className="card compact-metric"><span className="metric-icon metric-amber"><Clock3 size={17} /></span><span>Menunggu pembayaran</span><strong>{stats.pending}</strong></div></div>
    <section className="card table-card"><div className="card-heading"><div><div className="section-kicker">RIWAYAT PEMBAYARAN</div><h3>Transaksi penjemputan</h3></div><span className="result-count">{data.length} transaksi</span></div>
      <div className="table-scroll"><table><thead><tr><th>Pesanan</th><th>Pelanggan</th><th>Total bayar</th><th>Metode</th><th>Tanggal bayar</th><th>Status</th><th>Aksi</th></tr></thead><tbody>
        {data.length ? data.map((item) => <tr key={item.transaction_id}><td><strong className="cell-strong">#{item.order_id}</strong><span className="cell-sub">Transaksi #{item.transaction_id}</span></td><td>{item.nama_pelanggan}</td><td><strong className="cell-strong">{currency(item.total_bayar)}</strong></td><td>{role === 'admin' && item.status_bayar === 'belum_bayar' ? <select className="inline-select" aria-label="Metode pembayaran" value={item.metode_bayar} onChange={(event) => updateMethod(item, event.target.value)}><option>Tunai</option><option>Transfer</option><option>QRIS</option></select> : item.metode_bayar}</td><td>{item.tanggal_bayar ? dateTime(item.tanggal_bayar) : 'Belum dibayar'}</td><td><span className={statusClass(item.status_bayar)}>{item.status_bayar === 'lunas' ? 'Lunas' : 'Belum bayar'}</span></td>
          <td>{role === 'admin' && item.status_bayar === 'belum_bayar' ? <button className="button button-mini button-primary" onClick={() => markPaid(item)}><Check size={13} /> Tandai lunas</button> : '—'}</td>
        </tr>) : <tr><td colSpan="7"><EmptyState text="Belum ada transaksi tercatat." /></td></tr>}
      </tbody></table></div>
    </section>
    <div className="payment-note"><CircleDollarSign size={17} /><span>Biaya layanan pesanan saat ini sebesar <strong>Rp5.000</strong>. Nilai barang mengikuti berat hasil penimbangan aktual.</span></div>
  </>;
}

function UsersPage({ data, role, act, onSelect }) {
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({});
  const openForm = (user) => { setEditing(user?.user_id || 'new'); setForm(user || { nama: '', no_hp: '', email: '', alamat: '', role: 'pelanggan' }); };
  const save = async (event) => {
    event.preventDefault();
    const isNew = editing === 'new';
    const path = isNew ? '/users' : `/users/${editing}`;
    if (await act(() => api(path, jsonRequest(isNew ? 'POST' : 'PUT', form)), 'Data pengguna berhasil disimpan.')) setEditing(null);
  };
  return <>
    <div className="page-intro"><div><div className="section-kicker">KOMUNITAS GEOSAMPAH</div><h2>Data pengguna</h2><p>Daftar pelanggan, petugas, dan pengelola GeoSampah Babel.</p></div>{role === 'admin' && <button className="button button-primary" onClick={() => openForm()}><Plus size={16} /> Tambah pengguna</button>}</div>
    <div className="user-summary">{['pelanggan', 'petugas', 'admin'].map((item) => <div className="card compact-metric" key={item}><span className="metric-icon"><Users size={17} /></span><span>{roleLabels[item]}</span><strong>{data.filter((user) => user.role === item).length}</strong></div>)}</div>
    <section className="card table-card"><div className="card-heading"><div><div className="section-kicker">DAFTAR AKUN</div><h3>Anggota terdaftar</h3></div><span className="result-count">{data.length} pengguna</span></div>
      <div className="table-scroll"><table><thead><tr><th>Pengguna</th><th>Nomor telepon</th><th>Email</th><th>Alamat</th><th>Role</th><th>Aksi</th></tr></thead><tbody>
        {data.map((user) => <tr key={user.user_id}><td><button className="customer-cell user-select" onClick={() => onSelect(user.user_id)}><div className={`mini-avatar ${user.role === 'admin' ? 'mini-avatar-green' : ''}`}>{user.nama.slice(0, 1)}</div><div><strong>{user.nama}</strong><span>ID #{user.user_id}</span></div></button></td><td>{user.no_hp}</td><td>{user.email}</td><td className="address-cell">{user.alamat}</td><td><span className={`role-chip role-${user.role}`}>{roleLabels[user.role]}</span></td><td>{role === 'admin' && <button className="button button-mini button-soft" onClick={() => openForm(user)}>Ubah</button>}</td></tr>)}
        {!data.length && <tr><td colSpan="6"><EmptyState text="Belum ada pengguna." /></td></tr>}
      </tbody></table></div>
    </section>
    {editing && <Modal title={editing === 'new' ? 'Tambah pengguna' : 'Ubah data pengguna'} onClose={() => setEditing(null)}><form className="form-grid" onSubmit={save}>
      <Field label="Nama lengkap" wide><input required value={form.nama || ''} onChange={(e) => setForm({ ...form, nama: e.target.value })} /></Field>
      <Field label="Nomor telepon"><input required value={form.no_hp || ''} onChange={(e) => setForm({ ...form, no_hp: e.target.value })} /></Field>
      <Field label="Email"><input required type="email" value={form.email || ''} onChange={(e) => setForm({ ...form, email: e.target.value })} /></Field>
      <Field label="Alamat" wide><textarea required value={form.alamat || ''} onChange={(e) => setForm({ ...form, alamat: e.target.value })} /></Field>
      <Field label="Role"><select value={form.role || 'pelanggan'} onChange={(e) => setForm({ ...form, role: e.target.value })}><option value="pelanggan">Pelanggan</option><option value="petugas">Petugas</option><option value="admin">Admin</option></select></Field>
      <div className="form-actions"><button type="button" className="button button-soft" onClick={() => setEditing(null)}>Batal</button><button className="button button-primary">Simpan pengguna</button></div>
    </form></Modal>}
  </>;
}

function Field({ label, wide, children }) {
  return <label className={`field ${wide ? 'field-wide' : ''}`}><span>{label}</span>{children}</label>;
}

function Modal({ title, onClose, children, wide }) {
  return <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}><section className={`modal ${wide ? 'modal-wide' : ''}`} role="dialog" aria-modal="true" aria-label={title}>
    <div className="modal-heading"><div><div className="section-kicker">GEOSAMPAH BABEL</div><h2>{title}</h2></div><button className="icon-button" onClick={onClose} aria-label="Tutup"><X size={19} /></button></div>{children}
  </section></div>;
}

function EmptyState({ text }) {
  return <div className="empty-state"><div><Leaf size={18} /></div><span>{text}</span></div>;
}

export default App;
