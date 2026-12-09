import { createClient, Client } from '@libsql/client';
import { Product, Order, User, PlatformSettings } from '../types';
import { LOCAL_PRODUCTS } from '../data/products';
import fs from 'fs';
import path from 'path';

let client: Client;

export const DEFAULT_PLATFORM_SETTINGS: PlatformSettings = {
  marketName: "Terroir d'Afrique",
  freeDeliveryThreshold: 15000,
  baseDeliveryFee: 1500,
  referralRewardAmount: 2500,
  minOrderAmount: 2000,
  defaultDepositPercentage: 20,
  isOrderingEnabled: true,
  categories: [
    'Maraîchage & Légumes',
    'Fruits Tropicaux',
    'Épicerie & Céréales',
    'Épices & Infusions',
    'Artisanat & Terroir'
  ]
};

type Data = {
  users: User[];
  products: Product[];
  orders: Order[];
  logs: string[];
  settings: PlatformSettings;
  adminClaimed: boolean;
};

let dbLockChain: Promise<unknown> = Promise.resolve();

export function withDbLock<T>(fn: () => Promise<T>): Promise<T> {
  const next = dbLockChain.then(fn, fn);
  dbLockChain = next.catch(() => {});
  return next;
}

function safeJsonParse<T>(raw: unknown, fallback: T): T {
  if (!raw || typeof raw !== 'string') return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

class SQLiteDatabaseWrapper {
  public data: Data = {
    users: [],
    products: [],
    orders: [],
    logs: [
      'Boot du serveur Express API sécurisé sur le port 3000...',
      'Moteur de base de données SQLite (libsql) initialisé avec succès.'
    ],
    settings: { ...DEFAULT_PLATFORM_SETTINGS },
    adminClaimed: false
  };

  public addLog(message: string) {
    const time = new Date().toLocaleTimeString('fr-FR');
    const entry = `[${time}] ${message}`;
    this.data.logs.unshift(entry);
    if (this.data.logs.length > 250) {
      this.data.logs = this.data.logs.slice(0, 250);
    }
    return entry;
  }

  public async reload() {
    const userRows = await client.execute('SELECT * FROM users');
    this.data.users = userRows.rows.map((row: any) => ({
      id: String(row.id),
      email: String(row.email),
      phone: row.phone ? String(row.phone) : undefined,
      password: row.password ? String(row.password) : undefined,
      name: String(row.name),
      role: String(row.role) as User['role'],
      sellerApproved: Boolean(row.sellerApproved),
      producerName: row.producerName ? String(row.producerName) : undefined,
      productionPlace: row.productionPlace ? String(row.productionPlace) : undefined,
      driverProfile: row.driverProfile ? safeJsonParse(String(row.driverProfile), undefined) : undefined,
      registeredDriverIds: row.registeredDriverIds ? safeJsonParse<string[]>(String(row.registeredDriverIds), []) : [],
      score: row.score !== null && row.score !== undefined ? Number(row.score) : 0,
      avatarUrl: row.avatarUrl ? String(row.avatarUrl) : undefined,
      joinedAt: row.joinedAt ? String(row.joinedAt) : new Date().toISOString(),
      createdAt: row.createdAt ? String(row.createdAt) : undefined,
      isBanned: Boolean(row.isBanned)
    }));

    const productRows = await client.execute('SELECT * FROM products');
    this.data.products = productRows.rows.map((row: any) => ({
      id: String(row.id),
      name: String(row.name),
      producer: String(row.producer),
      productionPlace: row.productionPlace ? String(row.productionPlace) : 'Ferme Locale',
      sellerId: row.sellerId ? String(row.sellerId) : undefined,
      price: Number(row.price),
      originalPrice: row.originalPrice !== null && row.originalPrice !== undefined ? Number(row.originalPrice) : undefined,
      unit: String(row.unit),
      category: String(row.category),
      imageUrl: String(row.imageUrl),
      images: row.images ? safeJsonParse<string[]>(String(row.images), []) : undefined,
      description: String(row.description),
      stock: Number(row.stock),
      origin: row.origin ? String(row.origin) : undefined,
      isBio: Boolean(row.isBio),
      isAntiGaspi: Boolean(row.isAntiGaspi),
      discountPercent: row.discountPercent !== null && row.discountPercent !== undefined ? Number(row.discountPercent) : undefined,
      wholesaleTiers: row.wholesaleTiers ? safeJsonParse(String(row.wholesaleTiers), undefined) : undefined,
      rating: Number(row.rating || 5),
      reviewCount: Number(row.reviewCount || 0),
      depositPercentage: row.depositPercentage !== null && row.depositPercentage !== undefined ? Number(row.depositPercentage) : 0
    }));

    const orderRows = await client.execute('SELECT * FROM orders ORDER BY rowid DESC');
    this.data.orders = orderRows.rows.map((row: any) => {
      const items = row.items ? safeJsonParse<any[]>(String(row.items), []) : [];
      const computedSubtotal = items.reduce((acc: number, item: any) => acc + (Number(item.product?.price) || 0) * (Number(item.quantity) || 1), 0);
      const subtotal = row.subtotal !== null && row.subtotal !== undefined ? Number(row.subtotal) : computedSubtotal;
      const deliveryFee = row.deliveryFee !== null && row.deliveryFee !== undefined ? Number(row.deliveryFee) : 0;
      const totalAmount = row.totalAmount !== null && row.totalAmount !== undefined ? Number(row.totalAmount) : subtotal + deliveryFee;

      return {
        id: String(row.id),
        buyerId: row.buyerId ? String(row.buyerId) : undefined,
        clientName: row.clientName ? String(row.clientName) : 'Client',
        clientPhone: row.clientPhone ? String(row.clientPhone) : '',
        deliveryAddress: row.deliveryAddress ? String(row.deliveryAddress) : '',
        coordinates: row.coordinates ? safeJsonParse(String(row.coordinates), undefined) : undefined,
        subtotal,
        deliveryFee,
        referralDiscount: row.referralDiscount !== null && row.referralDiscount !== undefined ? Number(row.referralDiscount) : undefined,
        referralCodeUsed: row.referralCodeUsed ? String(row.referralCodeUsed) : undefined,
        total: totalAmount,
        totalAmount,
        status: (row.status ? String(row.status) : 'pending') as Order['status'],
        createdAt: row.createdAt ? String(row.createdAt) : new Date().toISOString(),
        assignedDriverId: row.assignedDriverId ? String(row.assignedDriverId) : undefined,
        depositRequiredAmount: row.depositRequiredAmount !== null && row.depositRequiredAmount !== undefined ? Number(row.depositRequiredAmount) : undefined,
        depositPaid: row.depositPaid !== null && row.depositPaid !== undefined ? Boolean(row.depositPaid) : undefined,
        items,
        messages: row.messages ? safeJsonParse<any[]>(String(row.messages), []) : [],
        notes: row.notes ? String(row.notes) : undefined,
        rating: row.rating !== null && row.rating !== undefined ? Number(row.rating) : undefined,
        feedback: row.feedback ? String(row.feedback) : undefined
      };
    });

    const settingsRows = await client.execute({
      sql: 'SELECT data FROM platform_settings WHERE id = ?',
      args: ['default']
    });
    if (settingsRows.rows.length > 0 && settingsRows.rows[0].data) {
      const parsed = safeJsonParse<Partial<PlatformSettings>>(String(settingsRows.rows[0].data), {});
      this.data.settings = {
        ...DEFAULT_PLATFORM_SETTINGS,
        ...parsed,
        categories: Array.isArray(parsed.categories) && parsed.categories.length > 0
          ? parsed.categories
          : DEFAULT_PLATFORM_SETTINGS.categories
      };
    } else {
      this.data.settings = { ...DEFAULT_PLATFORM_SETTINGS };
    }

    const metaRows = await client.execute({
      sql: 'SELECT value FROM app_meta WHERE key = ?',
      args: ['adminClaimed']
    });
    const hasAdminUser = this.data.users.some((u) => u.role === 'admin' && !u.isBanned);
    this.data.adminClaimed =
      (metaRows.rows.length > 0 && String(metaRows.rows[0].value) === 'true') || hasAdminUser;

    const logRows = await client.execute('SELECT message FROM logs ORDER BY id DESC LIMIT 250');
    if (logRows.rows.length > 0) {
      this.data.logs = logRows.rows.map((r: any) => String(r.message));
    }
  }

  public async write() {
    const statements: { sql: string; args: any[] }[] = [];

    // Replace users atomically with parameterized queries only
    statements.push({ sql: 'DELETE FROM users', args: [] });
    for (const u of this.data.users) {
      statements.push({
        sql: `INSERT INTO users (id, email, phone, password, name, role, sellerApproved, producerName, productionPlace, driverProfile, registeredDriverIds, score, avatarUrl, joinedAt, createdAt, isBanned)
              VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        args: [
          u.id,
          u.email,
          u.phone || null,
          u.password || '',
          u.name,
          u.role,
          u.sellerApproved ? 1 : 0,
          u.producerName || null,
          u.productionPlace || null,
          u.driverProfile ? JSON.stringify(u.driverProfile) : null,
          u.registeredDriverIds ? JSON.stringify(u.registeredDriverIds) : '[]',
          u.score || 0,
          u.avatarUrl || null,
          u.joinedAt || new Date().toISOString(),
          u.createdAt || new Date().toISOString(),
          u.isBanned ? 1 : 0
        ]
      });
    }

    // Replace products atomically with parameterized queries only
    statements.push({ sql: 'DELETE FROM products', args: [] });
    for (const p of this.data.products) {
      statements.push({
        sql: `INSERT INTO products (id, name, producer, productionPlace, sellerId, price, originalPrice, unit, category, imageUrl, images, description, stock, origin, isBio, isAntiGaspi, discountPercent, wholesaleTiers, rating, reviewCount, depositPercentage)
              VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        args: [
          p.id,
          p.name,
          p.producer,
          p.productionPlace || 'Ferme Locale',
          p.sellerId || null,
          p.price,
          p.originalPrice ?? null,
          p.unit,
          p.category,
          p.imageUrl,
          p.images ? JSON.stringify(p.images) : null,
          p.description,
          p.stock,
          p.origin || null,
          p.isBio ? 1 : 0,
          p.isAntiGaspi ? 1 : 0,
          p.discountPercent ?? null,
          p.wholesaleTiers ? JSON.stringify(p.wholesaleTiers) : null,
          p.rating || 5,
          p.reviewCount || 0,
          p.depositPercentage ?? 0
        ]
      });
    }

    // Replace orders atomically in reverse order so rowid ASC/DESC matches newest-first when reloaded
    statements.push({ sql: 'DELETE FROM orders', args: [] });
    const ordersOldestFirst = [...this.data.orders].reverse();
    for (const o of ordersOldestFirst) {
      statements.push({
        sql: `INSERT INTO orders (id, buyerId, clientName, clientPhone, deliveryAddress, coordinates, subtotal, deliveryFee, referralDiscount, referralCodeUsed, totalAmount, status, createdAt, assignedDriverId, depositRequiredAmount, depositPaid, items, messages, notes, rating, feedback)
              VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        args: [
          o.id,
          o.buyerId || null,
          o.clientName || null,
          o.clientPhone || null,
          o.deliveryAddress || null,
          o.coordinates ? JSON.stringify(o.coordinates) : null,
          o.subtotal ?? 0,
          o.deliveryFee ?? 0,
          o.referralDiscount ?? null,
          o.referralCodeUsed || null,
          o.total ?? o.totalAmount ?? 0,
          o.status || 'pending',
          o.createdAt || new Date().toISOString(),
          o.assignedDriverId || null,
          o.depositRequiredAmount ?? null,
          o.depositPaid ? 1 : 0,
          o.items ? JSON.stringify(o.items) : '[]',
          o.messages ? JSON.stringify(o.messages) : '[]',
          o.notes || null,
          o.rating ?? null,
          o.feedback || null
        ]
      });
    }

    // Persist settings and meta
    statements.push({
      sql: 'INSERT OR REPLACE INTO platform_settings (id, data) VALUES (?, ?)',
      args: ['default', JSON.stringify(this.data.settings)]
    });
    statements.push({
      sql: 'INSERT OR REPLACE INTO app_meta (key, value) VALUES (?, ?)',
      args: ['adminClaimed', this.data.adminClaimed ? 'true' : 'false']
    });

    // Persist latest 250 logs
    statements.push({ sql: 'DELETE FROM logs', args: [] });
    const logsOldestFirst = [...this.data.logs].slice(0, 250).reverse();
    for (const message of logsOldestFirst) {
      statements.push({
        sql: 'INSERT INTO logs (message, createdAt) VALUES (?, ?)',
        args: [message, new Date().toISOString()]
      });
    }

    await client.batch(statements, 'write');
  }
}

let dbWrapper: SQLiteDatabaseWrapper;

async function ensureColumns(table: string, columns: { name: string; definition: string }[]) {
  const pragma = await client.execute(`PRAGMA table_info(${table})`);
  const existingNames = new Set(pragma.rows.map((r: any) => String(r.name)));
  for (const col of columns) {
    if (!existingNames.has(col.name)) {
      await client.execute(`ALTER TABLE ${table} ADD COLUMN ${col.name} ${col.definition}`);
    }
  }
}

export async function initDb() {
  let dbPath = process.env.DB_PATH || 'data/db.sqlite';
  if (dbPath.endsWith('.json')) {
    dbPath = dbPath.replace(/\.json$/, '.sqlite');
  }

  const parentDir = path.dirname(dbPath);
  if (parentDir && parentDir !== '.' && !fs.existsSync(parentDir)) {
    fs.mkdirSync(parentDir, { recursive: true });
  }

  const url = dbPath.startsWith('file:') ? dbPath : `file:${dbPath}`;
  client = createClient({ url });

  // Create SQLite tables
  await client.batch([
    `CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      email TEXT UNIQUE,
      phone TEXT,
      password TEXT,
      name TEXT,
      role TEXT,
      sellerApproved INTEGER DEFAULT 0,
      producerName TEXT,
      productionPlace TEXT,
      driverProfile TEXT,
      registeredDriverIds TEXT,
      score INTEGER DEFAULT 0,
      avatarUrl TEXT,
      joinedAt TEXT,
      createdAt TEXT,
      isBanned INTEGER DEFAULT 0
    );`,
    `CREATE TABLE IF NOT EXISTS products (
      id TEXT PRIMARY KEY,
      name TEXT,
      producer TEXT,
      productionPlace TEXT,
      sellerId TEXT,
      price REAL,
      originalPrice REAL,
      unit TEXT,
      category TEXT,
      imageUrl TEXT,
      images TEXT,
      description TEXT,
      stock REAL,
      origin TEXT,
      isBio INTEGER DEFAULT 0,
      isAntiGaspi INTEGER DEFAULT 0,
      discountPercent REAL,
      wholesaleTiers TEXT,
      rating REAL,
      reviewCount INTEGER,
      depositPercentage REAL DEFAULT 0
    );`,
    `CREATE TABLE IF NOT EXISTS orders (
      id TEXT PRIMARY KEY,
      buyerId TEXT,
      clientName TEXT,
      clientPhone TEXT,
      deliveryAddress TEXT,
      coordinates TEXT,
      subtotal REAL,
      deliveryFee REAL,
      referralDiscount REAL,
      referralCodeUsed TEXT,
      totalAmount REAL,
      status TEXT,
      createdAt TEXT,
      assignedDriverId TEXT,
      depositRequiredAmount REAL,
      depositPaid INTEGER DEFAULT 0,
      items TEXT,
      messages TEXT,
      notes TEXT,
      rating INTEGER,
      feedback TEXT
    );`,
    `CREATE TABLE IF NOT EXISTS logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      message TEXT,
      createdAt TEXT
    );`,
    `CREATE TABLE IF NOT EXISTS platform_settings (
      id TEXT PRIMARY KEY,
      data TEXT
    );`,
    `CREATE TABLE IF NOT EXISTS app_meta (
      key TEXT PRIMARY KEY,
      value TEXT
    );`
  ], 'write');

  // Safe schema migrations for existing SQLite databases
  await ensureColumns('users', [
    { name: 'sellerApproved', definition: 'INTEGER DEFAULT 0' },
    { name: 'registeredDriverIds', definition: 'TEXT' },
    { name: 'score', definition: 'INTEGER DEFAULT 0' }
  ]);
  await ensureColumns('products', [
    { name: 'images', definition: 'TEXT' },
    { name: 'depositPercentage', definition: 'REAL DEFAULT 0' }
  ]);
  await ensureColumns('orders', [
    { name: 'coordinates', definition: 'TEXT' },
    { name: 'subtotal', definition: 'REAL' },
    { name: 'deliveryFee', definition: 'REAL' },
    { name: 'referralDiscount', definition: 'REAL' },
    { name: 'referralCodeUsed', definition: 'TEXT' },
    { name: 'depositRequiredAmount', definition: 'REAL' },
    { name: 'rating', definition: 'INTEGER' },
    { name: 'feedback', definition: 'TEXT' }
  ]);

  dbWrapper = new SQLiteDatabaseWrapper();
  await dbWrapper.reload();

  let needsWrite = false;

  // Seed initial catalog products only (no hardcoded 'password123' accounts!)
  if (dbWrapper.data.products.length === 0) {
    dbWrapper.data.products = LOCAL_PRODUCTS.map((p) => ({
      ...p,
      productionPlace: p.productionPlace || 'Ferme Locale'
    }));
    needsWrite = true;
  }

  if (needsWrite) {
    await dbWrapper.write();
  }

  console.log('[SQLite DB] Base de données SQLite initialisée avec succès à:', url);
  return dbWrapper;
}

export function getDb() {
  if (!dbWrapper) {
    throw new Error('SQLite Database non initialisée');
  }
  return dbWrapper;
}

export function getSQLiteClient() {
  return client;
}
