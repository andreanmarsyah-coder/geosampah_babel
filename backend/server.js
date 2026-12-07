import 'dotenv/config';
import { randomBytes, scrypt as scryptCallback, timingSafeEqual } from 'node:crypto';
import express from 'express';
import cors from 'cors';
import mysql from 'mysql2/promise';
import { promisify } from 'node:util';

const app = express();
const port = Number(process.env.PORT || 5000);
const scrypt = promisify(scryptCallback);
const SESSION_COOKIE = 'geosampah_session';
const pool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'geosampah_babel',
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  timezone: 'Z'
});

await pool.execute(`CREATE TABLE IF NOT EXISTS user_credentials (
  user_id INT NOT NULL PRIMARY KEY,
  password_hash VARCHAR(255) NOT NULL,
  created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_credentials_user FOREIGN KEY (user_id) REFERENCES users (user_id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`);
await pool.execute(`CREATE TABLE IF NOT EXISTS auth_sessions (
  session_id CHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL PRIMARY KEY,
  user_id INT NOT NULL,
  expires_at DATETIME NOT NULL,
  created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_auth_sessions_expiry (expires_at),
  CONSTRAINT fk_sessions_user FOREIGN KEY (user_id) REFERENCES users (user_id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`);

app.use(cors({ origin: process.env.FRONTEND_URL || 'http://localhost:5173', credentials: true }));
app.use(express.json({ limit: '1mb' }));

const asyncRoute = (handler) => (req, res, next) => Promise.resolve(handler(req, res, next)).catch(next);
const required = (body, fields) => fields.filter((field) => body[field] === undefined || body[field] === null || body[field] === '');
const number = (value, label) => {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) {
    const error = new Error(`${label} harus berupa angka.`);
    error.status = 400;
    throw error;
  }
  return parsed;
};
const validCoordinate = (longitude, latitude) => {
  const lon = number(longitude, 'Longitude');
  const lat = number(latitude, 'Latitude');
  if (lon < -180 || lon > 180 || lat < -90 || lat > 90) {
    const error = new Error('Koordinat di luar rentang yang valid.');
    error.status = 400;
    throw error;
  }
  return [lon, lat];
};
const enumValue = (value, allowed, label) => {
  if (!allowed.includes(value)) {
    const error = new Error(`${label} tidak valid. Pilihan: ${allowed.join(', ')}.`);
    error.status = 400;
    throw error;
  }
  return value;
};
const query = async (sql, params = []) => {
  const [rows] = await pool.execute(sql, params);
  return rows;
};
const result = (res, data, status = 200) => status >= 400
  ? res.status(status).json({ error: data.message || 'Permintaan tidak dapat diproses.' })
  : res.status(status).json({ data });
const getId = (req) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id < 1) {
    const error = new Error('ID tidak valid.');
    error.status = 400;
    throw error;
  }
  return id;
};
const getSessionId = (req) => {
  const cookie = req.headers.cookie?.split(';').map((part) => part.trim())
    .find((part) => part.startsWith(`${SESSION_COOKIE}=`));
  const sessionId = cookie?.slice(SESSION_COOKIE.length + 1);
  return sessionId && /^[a-f0-9]{64}$/.test(sessionId) ? sessionId : null;
};
const setSessionCookie = (res, sessionId) => {
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : '';
  res.setHeader('Set-Cookie', `${SESSION_COOKIE}=${sessionId}; HttpOnly; SameSite=Lax; Path=/; Max-Age=604800${secure}`);
};
const clearSessionCookie = (res) => {
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : '';
  res.setHeader('Set-Cookie', `${SESSION_COOKIE}=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0${secure}`);
};
const createSession = async (userId, res) => {
  const sessionId = randomBytes(32).toString('hex');
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  await query('INSERT INTO auth_sessions (session_id, user_id, expires_at) VALUES (?, ?, ?)', [sessionId, userId, expiresAt]);
  setSessionCookie(res, sessionId);
  const [user] = await query('SELECT user_id, nama, no_hp, email, alamat, role FROM users WHERE user_id = ?', [userId]);
  return user;
};
const hashPassword = async (password) => {
  const salt = randomBytes(16).toString('hex');
  const derivedKey = await scrypt(password, salt, 64);
  return `scrypt$${salt}$${derivedKey.toString('hex')}`;
};
const verifyPassword = async (password, storedHash) => {
  const [algorithm, salt, expectedHex] = storedHash.split('$');
  if (algorithm !== 'scrypt' || !/^[a-f0-9]{32}$/.test(salt) || !/^[a-f0-9]{128}$/.test(expectedHex)) return false;
  const expected = Buffer.from(expectedHex, 'hex');
  const actual = await scrypt(password, salt, expected.length);
  return timingSafeEqual(expected, actual);
};
const matchesAdminCode = (candidate) => {
  const configuredCode = process.env.ADMIN_SIGNUP_CODE;
  if (!configuredCode || typeof candidate !== 'string') return false;
  const configured = Buffer.from(configuredCode);
  const supplied = Buffer.from(candidate);
  return configured.length === supplied.length && timingSafeEqual(configured, supplied);
};
const authenticateSession = asyncRoute(async (req, res, next) => {
  const sessionId = getSessionId(req);
  if (!sessionId) return res.status(401).json({ error: 'Silakan login untuk melanjutkan.' });
  const [user] = await query(`SELECT u.user_id, u.nama, u.no_hp, u.email, u.alamat, u.role
    FROM auth_sessions s JOIN users u ON u.user_id = s.user_id
    WHERE s.session_id = ? AND s.expires_at > UTC_TIMESTAMP()`, [sessionId]);
  if (!user) {
    clearSessionCookie(res);
    return res.status(401).json({ error: 'Sesi login berakhir. Silakan login kembali.' });
  }
  req.authUser = user;
  next();
});

app.get('/api/health', asyncRoute(async (_req, res) => {
  await query('SELECT 1');
  result(res, { status: 'ok', database: process.env.DB_NAME || 'geosampah_babel' });
}));

app.post('/api/auth/register', asyncRoute(async (req, res) => {
  const missing = required(req.body, ['nama', 'no_hp', 'email', 'alamat', 'password', 'role']);
  if (missing.length) return res.status(400).json({ error: `Kolom wajib: ${missing.join(', ')}` });
  const role = enumValue(req.body.role, ['pelanggan', 'admin'], 'Role');
  const nama = typeof req.body.nama === 'string' ? req.body.nama.trim() : '';
  const noHp = typeof req.body.no_hp === 'string' ? req.body.no_hp.trim() : '';
  const email = String(req.body.email).trim().toLowerCase();
  const alamat = typeof req.body.alamat === 'string' ? req.body.alamat.trim() : '';
  if (!nama || nama.length > 100 || !noHp || noHp.length > 20 || !alamat) {
    return res.status(400).json({ error: 'Nama, nomor telepon, atau alamat tidak valid.' });
  }
  if (email.length > 100 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return res.status(400).json({ error: 'Alamat email tidak valid.' });
  }
  if (typeof req.body.password !== 'string' || req.body.password.length < 8 || req.body.password.length > 128) {
    return res.status(400).json({ error: 'Kata sandi harus terdiri dari 8 sampai 128 karakter.' });
  }
  if (role === 'admin' && !matchesAdminCode(req.body.admin_code)) {
    return res.status(403).json({ error: 'Kode pendaftaran admin salah atau belum dikonfigurasi.' });
  }

  const connection = await pool.getConnection();
  let userId;
  try {
    await connection.beginTransaction();
    const [existingUsers] = await connection.execute(
      'SELECT user_id, role FROM users WHERE email = ? FOR UPDATE', [email]
    );
    if (existingUsers.length) {
      if (role !== 'admin' || existingUsers[0].role !== 'admin') {
        const error = new Error('Email sudah terdaftar. Silakan login dengan akun Anda.');
        error.status = 409;
        throw error;
      }
      const [credentials] = await connection.execute(
        'SELECT user_id FROM user_credentials WHERE user_id = ?', [existingUsers[0].user_id]
      );
      if (credentials.length) {
        const error = new Error('Akun dengan email tersebut sudah memiliki kata sandi.');
        error.status = 409;
        throw error;
      }
      userId = existingUsers[0].user_id;
    } else {
      const [insert] = await connection.execute(
        'INSERT INTO users (nama, no_hp, email, alamat, role) VALUES (?, ?, ?, ?, ?)',
        [nama, noHp, email, alamat, role]
      );
      userId = insert.insertId;
    }
    const passwordHash = await hashPassword(req.body.password);
    await connection.execute(
      'INSERT INTO user_credentials (user_id, password_hash) VALUES (?, ?)', [userId, passwordHash]
    );
    await connection.commit();
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
  const user = await createSession(userId, res);
  result(res, { user }, 201);
}));

app.post('/api/auth/login', asyncRoute(async (req, res) => {
  const email = typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const password = typeof req.body.password === 'string' ? req.body.password : '';
  const [account] = await query(`SELECT u.user_id, u.nama, u.no_hp, u.email, u.alamat, u.role,
    c.password_hash FROM users u JOIN user_credentials c ON c.user_id = u.user_id
    WHERE u.email = ?`, [email]);
  if (!account || !(await verifyPassword(password, account.password_hash))) {
    return res.status(401).json({ error: 'Email atau kata sandi tidak cocok.' });
  }
  await query('DELETE FROM auth_sessions WHERE expires_at <= UTC_TIMESTAMP()');
  const user = await createSession(account.user_id, res);
  result(res, { user });
}));

app.post('/api/auth/logout', asyncRoute(async (req, res) => {
  const sessionId = getSessionId(req);
  if (sessionId) await query('DELETE FROM auth_sessions WHERE session_id = ?', [sessionId]);
  clearSessionCookie(res);
  result(res, { logged_out: true });
}));

app.use('/api', authenticateSession);
app.get('/api/auth/me', (req, res) => result(res, { user: req.authUser }));
app.use('/api', (req, res, next) => {
  const role = req.authUser.role;
  if (role === 'admin') return next();
  if (req.method === 'GET' && ['/users', '/collectors', '/assignments'].some((path) => req.path === path || req.path.startsWith(`${path}/`))) {
    return res.status(403).json({ error: 'Anda tidak memiliki akses ke data ini.' });
  }
  if (role === 'pelanggan' && req.method === 'GET' &&
    ['/dashboard', '/points', '/categories', '/orders', '/transactions'].includes(req.path)) return next();
  if (role === 'pelanggan' && req.method === 'POST' && req.path === '/orders') return next();
  if (role === 'petugas' && req.method === 'PATCH' && /^\/(orders|assignments)\/\d+\/(status)?$/.test(req.path)) return next();
  return res.status(403).json({ error: 'Aksi ini hanya tersedia untuk administrator.' });
});

app.get('/api/dashboard', asyncRoute(async (req, res) => {
  const scoped = req.authUser.role !== 'admin';
  const userId = req.authUser.user_id;
  const scope = scoped ? ' AND po.user_id = ?' : '';
  const [totals] = await query(`
    SELECT
      (SELECT COUNT(*) FROM pickup_orders po WHERE 1 = 1${scope}) AS total_orders,
      (SELECT COALESCE(SUM(pd.berat_kg), 0) FROM pickup_details pd
        JOIN pickup_orders po ON po.order_id = pd.order_id WHERE po.status = 'selesai'${scope}) AS total_weight,
      (SELECT COALESCE(SUM(t.total_bayar), 0) FROM transactions t
        JOIN pickup_orders po ON po.order_id = t.order_id WHERE t.status_bayar = 'lunas'${scope}) AS revenue,
      (SELECT COUNT(*) FROM collection_points WHERE status = 'aktif') AS active_points
  `, scoped ? [userId, userId, userId] : []);
  const statuses = await query(`
    SELECT status, COUNT(*) AS total FROM pickup_orders po WHERE 1 = 1${scope}
    GROUP BY status
  `, scoped ? [userId] : []);
  const recentOrders = await query(`
    SELECT po.order_id, po.status, po.jadwal_jemput, po.biaya_layanan,
      u.nama AS nama_pelanggan, cp.nama_titik,
      ST_X(po.koordinat_jemput) AS longitude, ST_Y(po.koordinat_jemput) AS latitude
    FROM pickup_orders po
    JOIN users u ON u.user_id = po.user_id
    JOIN collection_points cp ON cp.point_id = po.point_id
    WHERE 1 = 1${scope} ORDER BY po.waktu_pesan DESC LIMIT 6
  `, scoped ? [userId] : []);
  const upcoming = await query(`
    SELECT po.order_id, po.jadwal_jemput, po.status, u.nama AS nama_pelanggan,
      cp.nama_titik, ST_X(po.koordinat_jemput) AS longitude, ST_Y(po.koordinat_jemput) AS latitude
    FROM pickup_orders po
    JOIN users u ON u.user_id = po.user_id
    JOIN collection_points cp ON cp.point_id = po.point_id
    WHERE po.status IN ('menunggu', 'diterima')${scope}
    ORDER BY po.jadwal_jemput ASC LIMIT 5
  `, scoped ? [userId] : []);
  result(res, { ...totals, statuses, recentOrders, upcoming });
}));

app.get('/api/users', asyncRoute(async (_req, res) => result(res, await query(
  'SELECT user_id, nama, no_hp, email, alamat, role, created_at FROM users ORDER BY user_id DESC'
))));
app.post('/api/users', asyncRoute(async (req, res) => {
  const missing = required(req.body, ['nama', 'no_hp', 'email', 'alamat']);
  if (missing.length) return result(res, { message: `Kolom wajib: ${missing.join(', ')}` }, 400);
  const role = enumValue(req.body.role || 'pelanggan', ['pelanggan', 'admin', 'petugas'], 'Role');
  const insert = await query(
    'INSERT INTO users (nama, no_hp, email, alamat, role) VALUES (?, ?, ?, ?, ?)',
    [req.body.nama, req.body.no_hp, req.body.email, req.body.alamat, role]
  );
  result(res, await query('SELECT user_id, nama, no_hp, email, alamat, role, created_at FROM users WHERE user_id = ?', [insert.insertId]), 201);
}));
app.put('/api/users/:id', asyncRoute(async (req, res) => {
  const id = getId(req);
  const missing = required(req.body, ['nama', 'no_hp', 'email', 'alamat', 'role']);
  if (missing.length) return result(res, { message: `Kolom wajib: ${missing.join(', ')}` }, 400);
  const role = enumValue(req.body.role, ['pelanggan', 'admin', 'petugas'], 'Role');
  await query('UPDATE users SET nama = ?, no_hp = ?, email = ?, alamat = ?, role = ? WHERE user_id = ?',
    [req.body.nama, req.body.no_hp, req.body.email, req.body.alamat, role, id]);
  result(res, { updated: true });
}));
app.delete('/api/users/:id', asyncRoute(async (req, res) => {
  await query('DELETE FROM users WHERE user_id = ?', [getId(req)]);
  result(res, { deleted: true });
}));

app.get('/api/points', asyncRoute(async (_req, res) => result(res, await query(`
  SELECT point_id, nama_titik, jenis_titik, alamat, status,
    ST_X(koordinat) AS longitude, ST_Y(koordinat) AS latitude
  FROM collection_points ORDER BY point_id
`))));
app.post('/api/points', asyncRoute(async (req, res) => {
  const missing = required(req.body, ['nama_titik', 'jenis_titik', 'alamat', 'longitude', 'latitude']);
  if (missing.length) return result(res, { message: `Kolom wajib: ${missing.join(', ')}` }, 400);
  const [longitude, latitude] = validCoordinate(req.body.longitude, req.body.latitude);
  const status = enumValue(req.body.status || 'aktif', ['aktif', 'nonaktif'], 'Status');
  const insert = await query(`INSERT INTO collection_points
    (nama_titik, jenis_titik, alamat, koordinat, status)
    VALUES (?, ?, ?, ST_GeomFromText(CONCAT('POINT(', ?, ' ', ?, ')')), ?)`,
  [req.body.nama_titik, req.body.jenis_titik, req.body.alamat, longitude, latitude, status]);
  result(res, { point_id: insert.insertId }, 201);
}));
app.put('/api/points/:id', asyncRoute(async (req, res) => {
  const id = getId(req);
  const missing = required(req.body, ['nama_titik', 'jenis_titik', 'alamat', 'longitude', 'latitude', 'status']);
  if (missing.length) return result(res, { message: `Kolom wajib: ${missing.join(', ')}` }, 400);
  const [longitude, latitude] = validCoordinate(req.body.longitude, req.body.latitude);
  const status = enumValue(req.body.status, ['aktif', 'nonaktif'], 'Status');
  await query(`UPDATE collection_points SET nama_titik = ?, jenis_titik = ?, alamat = ?,
    koordinat = ST_GeomFromText(CONCAT('POINT(', ?, ' ', ?, ')')), status = ? WHERE point_id = ?`,
  [req.body.nama_titik, req.body.jenis_titik, req.body.alamat, longitude, latitude, status, id]);
  result(res, { updated: true });
}));
app.delete('/api/points/:id', asyncRoute(async (req, res) => {
  await query('DELETE FROM collection_points WHERE point_id = ?', [getId(req)]);
  result(res, { deleted: true });
}));

app.get('/api/categories', asyncRoute(async (_req, res) => result(res, await query(
  'SELECT category_id, nama_kategori, satuan, harga_per_kg FROM waste_categories ORDER BY category_id'
))));
app.post('/api/categories', asyncRoute(async (req, res) => {
  const missing = required(req.body, ['nama_kategori', 'harga_per_kg']);
  if (missing.length) return result(res, { message: `Kolom wajib: ${missing.join(', ')}` }, 400);
  const price = number(req.body.harga_per_kg, 'Harga');
  if (price < 0) return result(res, { message: 'Harga tidak boleh negatif.' }, 400);
  const insert = await query('INSERT INTO waste_categories (nama_kategori, satuan, harga_per_kg) VALUES (?, ?, ?)',
    [req.body.nama_kategori, req.body.satuan || 'kg', price]);
  result(res, { category_id: insert.insertId }, 201);
}));
app.put('/api/categories/:id', asyncRoute(async (req, res) => {
  const id = getId(req);
  const missing = required(req.body, ['nama_kategori', 'harga_per_kg']);
  if (missing.length) return result(res, { message: `Kolom wajib: ${missing.join(', ')}` }, 400);
  const price = number(req.body.harga_per_kg, 'Harga');
  if (price < 0) return result(res, { message: 'Harga tidak boleh negatif.' }, 400);
  await query('UPDATE waste_categories SET nama_kategori = ?, satuan = ?, harga_per_kg = ? WHERE category_id = ?',
    [req.body.nama_kategori, req.body.satuan || 'kg', price, id]);
  result(res, { updated: true });
}));
app.delete('/api/categories/:id', asyncRoute(async (req, res) => {
  await query('DELETE FROM waste_categories WHERE category_id = ?', [getId(req)]);
  result(res, { deleted: true });
}));

app.get('/api/orders', asyncRoute(async (req, res) => {
  const scoped = req.authUser.role !== 'admin';
  const orders = await query(`
    SELECT po.order_id, po.user_id, po.point_id, po.waktu_pesan, po.jadwal_jemput,
      po.status, po.biaya_layanan, u.nama AS nama_pelanggan, u.no_hp,
      cp.nama_titik, ST_X(po.koordinat_jemput) AS longitude, ST_Y(po.koordinat_jemput) AS latitude,
      COALESCE(SUM(pd.berat_kg), 0) AS total_berat,
      COALESCE(SUM(pd.harga_estimasi), 0) AS total_estimasi
    FROM pickup_orders po
    JOIN users u ON u.user_id = po.user_id
    JOIN collection_points cp ON cp.point_id = po.point_id
    LEFT JOIN pickup_details pd ON pd.order_id = po.order_id
    ${scoped ? 'WHERE po.user_id = ?' : ''}
    GROUP BY po.order_id ORDER BY po.waktu_pesan DESC
  `, scoped ? [req.authUser.user_id] : []);
  for (const order of orders) {
    order.details = await query(`SELECT pd.detail_id, pd.category_id, wc.nama_kategori,
      pd.berat_kg, pd.harga_estimasi FROM pickup_details pd
      JOIN waste_categories wc ON wc.category_id = pd.category_id WHERE pd.order_id = ?`, [order.order_id]);
  }
  result(res, orders);
}));
app.post('/api/orders', asyncRoute(async (req, res) => {
  const missing = required(req.body, ['point_id', 'jadwal_jemput', 'longitude', 'latitude']);
  if (missing.length) return result(res, { message: `Kolom wajib: ${missing.join(', ')}` }, 400);
  if (!Array.isArray(req.body.items) || req.body.items.length === 0) {
    return result(res, { message: 'Tambahkan minimal satu jenis sampah.' }, 400);
  }
  const [longitude, latitude] = validCoordinate(req.body.longitude, req.body.latitude);
  const userId = req.authUser.role === 'admin'
    ? number(req.body.user_id, 'Pengguna')
    : req.authUser.user_id;
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const [pointRows] = await connection.execute('SELECT point_id FROM collection_points WHERE point_id = ? AND status = ?',
      [number(req.body.point_id, 'Mitra'), 'aktif']);
    if (!pointRows.length) {
      const error = new Error('Mitra tujuan tidak ditemukan atau sedang nonaktif.');
      error.status = 400;
      throw error;
    }
    const [userRows] = await connection.execute('SELECT user_id FROM users WHERE user_id = ?', [userId]);
    if (!userRows.length) {
      const error = new Error('Pengguna tidak ditemukan.');
      error.status = 400;
      throw error;
    }
    const [orderInsert] = await connection.execute(`INSERT INTO pickup_orders
      (user_id, point_id, jadwal_jemput, koordinat_jemput, status, biaya_layanan)
      VALUES (?, ?, ?, ST_GeomFromText(CONCAT('POINT(', ?, ' ', ?, ')')), 'menunggu', ?)`,
    [userId, req.body.point_id, req.body.jadwal_jemput, longitude, latitude, 5000]);
    let estimatedTotal = 0;
    for (const item of req.body.items) {
      const weight = number(item.berat_kg, 'Berat');
      if (weight <= 0) {
        const error = new Error('Berat sampah harus lebih dari 0 kg.');
        error.status = 400;
        throw error;
      }
      const [categoryRows] = await connection.execute('SELECT harga_per_kg FROM waste_categories WHERE category_id = ?', [number(item.category_id, 'Kategori')]);
      if (!categoryRows.length) {
        const error = new Error('Kategori sampah tidak ditemukan.');
        error.status = 400;
        throw error;
      }
      const estimate = weight * Number(categoryRows[0].harga_per_kg);
      estimatedTotal += estimate;
      await connection.execute('INSERT INTO pickup_details (order_id, category_id, berat_kg, harga_estimasi) VALUES (?, ?, ?, ?)',
        [orderInsert.insertId, item.category_id, weight, estimate]);
    }
    await connection.execute(`INSERT INTO transactions (order_id, total_bayar, metode_bayar, status_bayar)
      VALUES (?, ?, 'Tunai', 'belum_bayar')`, [orderInsert.insertId, estimatedTotal + 5000]);
    await connection.commit();
    result(res, { order_id: orderInsert.insertId, total_estimasi: estimatedTotal, biaya_layanan: 5000 }, 201);
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}));
app.patch('/api/orders/:id/status', asyncRoute(async (req, res) => {
  const status = enumValue(req.body.status, ['menunggu', 'diterima', 'dijemput', 'selesai', 'dibatalkan'], 'Status pesanan');
  await query('UPDATE pickup_orders SET status = ? WHERE order_id = ?', [status, getId(req)]);
  result(res, { updated: true });
}));
app.delete('/api/orders/:id', asyncRoute(async (req, res) => {
  await query('DELETE FROM pickup_orders WHERE order_id = ?', [getId(req)]);
  result(res, { deleted: true });
}));

app.get('/api/collectors', asyncRoute(async (_req, res) => result(res, await query(
  'SELECT collector_id, nama_petugas, no_hp, status_petugas FROM collectors ORDER BY collector_id'
))));
app.post('/api/collectors', asyncRoute(async (req, res) => {
  const missing = required(req.body, ['nama_petugas', 'no_hp']);
  if (missing.length) return result(res, { message: `Kolom wajib: ${missing.join(', ')}` }, 400);
  const status = enumValue(req.body.status_petugas || 'aktif', ['aktif', 'tidak_aktif'], 'Status petugas');
  const insert = await query('INSERT INTO collectors (nama_petugas, no_hp, status_petugas) VALUES (?, ?, ?)',
    [req.body.nama_petugas, req.body.no_hp, status]);
  result(res, { collector_id: insert.insertId }, 201);
}));
app.put('/api/collectors/:id', asyncRoute(async (req, res) => {
  const id = getId(req);
  const missing = required(req.body, ['nama_petugas', 'no_hp', 'status_petugas']);
  if (missing.length) return result(res, { message: `Kolom wajib: ${missing.join(', ')}` }, 400);
  const status = enumValue(req.body.status_petugas, ['aktif', 'tidak_aktif'], 'Status petugas');
  await query('UPDATE collectors SET nama_petugas = ?, no_hp = ?, status_petugas = ? WHERE collector_id = ?',
    [req.body.nama_petugas, req.body.no_hp, status, id]);
  result(res, { updated: true });
}));
app.delete('/api/collectors/:id', asyncRoute(async (req, res) => {
  await query('DELETE FROM collectors WHERE collector_id = ?', [getId(req)]);
  result(res, { deleted: true });
}));

app.get('/api/assignments', asyncRoute(async (_req, res) => result(res, await query(`
  SELECT a.assignment_id, a.order_id, a.collector_id, a.waktu_tugas, a.status_tugas,
    c.nama_petugas, c.no_hp, po.status AS status_pesanan, po.jadwal_jemput,
    u.nama AS nama_pelanggan, u.alamat,
    ST_X(po.koordinat_jemput) AS longitude, ST_Y(po.koordinat_jemput) AS latitude
  FROM assignments a
  JOIN collectors c ON c.collector_id = a.collector_id
  JOIN pickup_orders po ON po.order_id = a.order_id
  JOIN users u ON u.user_id = po.user_id
  ORDER BY a.waktu_tugas DESC
`))));
app.post('/api/assignments', asyncRoute(async (req, res) => {
  const missing = required(req.body, ['order_id', 'collector_id']);
  if (missing.length) return result(res, { message: `Kolom wajib: ${missing.join(', ')}` }, 400);
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const [orders] = await connection.execute('SELECT status FROM pickup_orders WHERE order_id = ? FOR UPDATE',
      [number(req.body.order_id, 'Pesanan')]);
    if (!orders.length || orders[0].status !== 'menunggu') {
      const error = new Error('Pesanan hanya dapat ditugaskan jika statusnya menunggu.');
      error.status = 409;
      throw error;
    }
    const [collectors] = await connection.execute('SELECT status_petugas FROM collectors WHERE collector_id = ?',
      [number(req.body.collector_id, 'Petugas')]);
    if (!collectors.length || collectors[0].status_petugas !== 'aktif') {
      const error = new Error('Petugas tidak ditemukan atau sedang tidak aktif.');
      error.status = 400;
      throw error;
    }
    await connection.execute(`INSERT INTO assignments (order_id, collector_id, status_tugas)
      VALUES (?, ?, 'ditugaskan')`, [req.body.order_id, req.body.collector_id]);
    await connection.execute("UPDATE pickup_orders SET status = 'diterima' WHERE order_id = ?", [req.body.order_id]);
    await connection.commit();
    result(res, { assigned: true }, 201);
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}));
app.patch('/api/assignments/:id/status', asyncRoute(async (req, res) => {
  const status = enumValue(req.body.status_tugas, ['ditugaskan', 'diterima', 'dijemput', 'selesai'], 'Status tugas');
  const id = getId(req);
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const [rows] = await connection.execute('SELECT order_id FROM assignments WHERE assignment_id = ? FOR UPDATE', [id]);
    if (!rows.length) {
      const error = new Error('Penugasan tidak ditemukan.');
      error.status = 404;
      throw error;
    }
    const orderStatus = status === 'selesai' ? 'selesai' : status === 'dijemput' ? 'dijemput' : 'diterima';
    await connection.execute('UPDATE assignments SET status_tugas = ? WHERE assignment_id = ?', [status, id]);
    await connection.execute('UPDATE pickup_orders SET status = ? WHERE order_id = ?', [orderStatus, rows[0].order_id]);
    await connection.commit();
    result(res, { updated: true });
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}));
app.delete('/api/assignments/:id', asyncRoute(async (req, res) => {
  await query('DELETE FROM assignments WHERE assignment_id = ?', [getId(req)]);
  result(res, { deleted: true });
}));

app.get('/api/transactions', asyncRoute(async (req, res) => result(res, await query(`
  SELECT t.transaction_id, t.order_id, t.total_bayar, t.metode_bayar, t.status_bayar, t.tanggal_bayar,
    u.nama AS nama_pelanggan, po.status AS status_pesanan
  FROM transactions t
  JOIN pickup_orders po ON po.order_id = t.order_id
  JOIN users u ON u.user_id = po.user_id
  ${req.authUser.role === 'admin' ? '' : 'WHERE po.user_id = ?'}
  ORDER BY t.transaction_id DESC
`, req.authUser.role === 'admin' ? [] : [req.authUser.user_id]))));
app.post('/api/transactions', asyncRoute(async (req, res) => {
  const missing = required(req.body, ['order_id', 'total_bayar', 'metode_bayar']);
  if (missing.length) return result(res, { message: `Kolom wajib: ${missing.join(', ')}` }, 400);
  const total = number(req.body.total_bayar, 'Total pembayaran');
  if (total < 0) return result(res, { message: 'Total pembayaran tidak boleh negatif.' }, 400);
  const status = enumValue(req.body.status_bayar || 'belum_bayar', ['belum_bayar', 'lunas'], 'Status pembayaran');
  const insert = await query(`INSERT INTO transactions
    (order_id, total_bayar, metode_bayar, status_bayar, tanggal_bayar)
    VALUES (?, ?, ?, ?, ?)`,
  [number(req.body.order_id, 'Pesanan'), total, req.body.metode_bayar, status, status === 'lunas' ? new Date() : null]);
  result(res, { transaction_id: insert.insertId }, 201);
}));
app.patch('/api/transactions/:id', asyncRoute(async (req, res) => {
  const id = getId(req);
  const fields = [];
  const values = [];
  if (req.body.status_bayar !== undefined) {
    const status = enumValue(req.body.status_bayar, ['belum_bayar', 'lunas'], 'Status pembayaran');
    fields.push('status_bayar = ?', 'tanggal_bayar = ?');
    values.push(status, status === 'lunas' ? new Date() : null);
  }
  if (req.body.metode_bayar !== undefined) {
    if (typeof req.body.metode_bayar !== 'string' || !req.body.metode_bayar.trim()) {
      const error = new Error('Metode pembayaran wajib diisi.');
      error.status = 400;
      throw error;
    }
    fields.push('metode_bayar = ?');
    values.push(req.body.metode_bayar.trim());
  }
  if (!fields.length) {
    const error = new Error('Tidak ada data transaksi yang diperbarui.');
    error.status = 400;
    throw error;
  }
  values.push(id);
  await query(`UPDATE transactions SET ${fields.join(', ')} WHERE transaction_id = ?`, values);
  result(res, { updated: true });
}));
app.delete('/api/transactions/:id', asyncRoute(async (req, res) => {
  await query('DELETE FROM transactions WHERE transaction_id = ?', [getId(req)]);
  result(res, { deleted: true });
}));

app.use((_req, res) => result(res, { message: 'Endpoint tidak ditemukan.' }, 404));
app.use((error, _req, res, _next) => {
  const status = error.status || (error.code === 'ER_DUP_ENTRY' ? 409 : error.code === 'ER_NO_REFERENCED_ROW_2' || error.code === 'ER_ROW_IS_REFERENCED_2' ? 409 : 500);
  if (status >= 500) console.error(error);
  res.status(status).json({
    error: status >= 500 ? 'Terjadi kesalahan pada server.' : error.message,
    ...(error.code === 'ER_DUP_ENTRY' ? { detail: 'Data unik sudah digunakan.' } : {})
  });
});

app.listen(port, () => {
  console.log(`GeoSampah API berjalan di http://localhost:${port}`);
});
