import 'dotenv/config'
import express from 'express'
import helmet from 'helmet'
import cookieParser from 'cookie-parser'
import rateLimit from 'express-rate-limit'
import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import initSqlJs from 'sql.js'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createRequire } from 'node:module'
import crypto from 'node:crypto'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const require = createRequire(import.meta.url)
const app = express()
const port = Number(process.env.PORT || 4000)
const jwtSecret = process.env.JWT_SECRET || 'rogue-development-secret-change-before-deploying'
const databasePath = path.join(__dirname, 'data', 'rogue.sqlite')
const isProduction = process.env.NODE_ENV === 'production'

let db

const PLAN_CATALOG = [
  {
    id: 'essencial', name: 'Rogue Essencial', priceCents: 0, label: 'Livre para começar',
    description: 'Organização financeira com os recursos fundamentais.', maxPots: 1,
    features: ['Conta digital demonstrativa', 'Saldo e extrato', '1 cofrinho', 'Acesso ao shopping Rogue'],
  },
  {
    id: 'pulse', name: 'Rogue Pulse', priceCents: 1490, label: 'Mais possibilidades',
    description: 'Mais espaço para organizar metas e explorar benefícios.', maxPots: 3,
    features: ['Tudo do Essencial', 'Até 3 cofrinhos', 'Ofertas Pulse no shopping', 'Análises financeiras ampliadas', 'Cartão virtual com visual Pulse'],
  },
  {
    id: 'black', name: 'Rogue Black', priceCents: 2990, label: 'Experiência completa',
    description: 'A experiência demonstrativa mais completa do Banco Rogue.', maxPots: 10,
    features: ['Tudo do Pulse', 'Até 10 cofrinhos', 'Ofertas exclusivas Black', 'Benefícios demonstrativos ampliados', 'Cartão virtual com visual Black'],
  },
]

const SHOPPING_OFFERS = [
  { id: 'nuvem-play', partner: 'Nuvem Play', category: 'Streaming', title: 'Entre na sua próxima história.', description: 'Cupom demonstrativo para experimentar uma assinatura de entretenimento.', discount: '20% OFF', requiredPlan: 'pulse', codePrefix: 'NUVEM' },
  { id: 'sonora-music', partner: 'Sonora Music', category: 'Música', title: 'Sua trilha, do seu jeito.', description: 'Benefício ilustrativo para um plano de música digital.', discount: '15% OFF', requiredPlan: 'pulse', codePrefix: 'SONORA' },
  { id: 'casa-viva', partner: 'Casa Viva', category: 'Casa & estilo', title: 'Pequenos detalhes, novas ideias.', description: 'Oferta demonstrativa para produtos selecionados de casa e decoração.', discount: '12% OFF', requiredPlan: 'essencial', codePrefix: 'CASA' },
  { id: 'rogue-market', partner: 'Rogue Market', category: 'Compras', title: 'Uma seleção para o cotidiano.', description: 'Cupom de demonstração para uma vitrine de produtos fictícia.', discount: '10% OFF', requiredPlan: 'essencial', codePrefix: 'ROGUE' },
  { id: 'cine-aurora', partner: 'Cine Aurora', category: 'Streaming', title: 'Uma pausa para assistir.', description: 'Benefício de entretenimento reservado ao plano Rogue Black.', discount: '25% OFF', requiredPlan: 'black', codePrefix: 'AURORA' },
  { id: 'movimento-club', partner: 'Movimento Club', category: 'Bem-estar', title: 'Mais espaço para se movimentar.', description: 'Oferta demonstrativa de bem-estar para membros Rogue Black.', discount: '20% OFF', requiredPlan: 'black', codePrefix: 'MOVE' },
]

function getUserPlan(userId) {
  const selected = queryOne('SELECT plan_id, status, updated_at FROM user_plans WHERE user_id = ?', [userId])
  const plan = PLAN_CATALOG.find((item) => item.id === selected?.plan_id) || PLAN_CATALOG[0]
  return { ...plan, status: selected?.status || 'active', updatedAt: selected?.updated_at || null }
}

function ensurePersonalFeatures() {
  execute(`
    CREATE TABLE IF NOT EXISTS user_plans (
      user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      plan_id TEXT NOT NULL DEFAULT 'essencial',
      status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active', 'cancelled')),
      updated_at TEXT NOT NULL
    )
  `)
  execute(`
    CREATE TABLE IF NOT EXISTS savings_pots (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      target_cents INTEGER NOT NULL DEFAULT 0 CHECK(target_cents >= 0),
      balance_cents INTEGER NOT NULL DEFAULT 0 CHECK(balance_cents >= 0),
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    )
  `)
  execute(`
    CREATE TABLE IF NOT EXISTS savings_transactions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id),
      pot_id INTEGER NOT NULL REFERENCES savings_pots(id),
      account_id INTEGER NOT NULL REFERENCES accounts(id),
      transaction_type TEXT NOT NULL CHECK(transaction_type IN ('deposit', 'withdrawal')),
      amount_cents INTEGER NOT NULL CHECK(amount_cents > 0),
      description TEXT NOT NULL,
      created_at TEXT NOT NULL
    )
  `)
  execute(`
    CREATE TABLE IF NOT EXISTS shopping_redemptions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id),
      offer_id TEXT NOT NULL,
      offer_title TEXT NOT NULL,
      coupon_code TEXT NOT NULL UNIQUE,
      redeemed_at TEXT NOT NULL,
      UNIQUE(user_id, offer_id)
    )
  `)
  execute('CREATE INDEX IF NOT EXISTS idx_savings_pots_user ON savings_pots(user_id)')
  execute('CREATE INDEX IF NOT EXISTS idx_savings_transactions_user ON savings_transactions(user_id, created_at)')
  execute('CREATE INDEX IF NOT EXISTS idx_shopping_redemptions_user ON shopping_redemptions(user_id)')

  const clients = queryAll("SELECT id FROM users WHERE role = 'client'")
  clients.forEach(({ id }) => {
    if (!queryOne('SELECT user_id FROM user_plans WHERE user_id = ?', [id])) {
      execute('INSERT INTO user_plans (user_id, plan_id, status, updated_at) VALUES (?, ?, ?, ?)', [id, 'essencial', 'active', now()])
    }
    if (!queryOne('SELECT id FROM savings_pots WHERE user_id = ? LIMIT 1', [id])) {
      execute('INSERT INTO savings_pots (user_id, name, target_cents, balance_cents, created_at, updated_at) VALUES (?, ?, 0, 0, ?, ?)', [id, 'Meu cofrinho', now(), now()])
    }
  })
  persist()
}

function savingsPayload(userId) {
  const pots = queryAll('SELECT id, name, target_cents AS targetCents, balance_cents AS balanceCents, created_at AS createdAt, updated_at AS updatedAt FROM savings_pots WHERE user_id = ? ORDER BY created_at ASC, id ASC', [userId])
  const transactions = queryAll(`
    SELECT st.id, st.pot_id AS potId, sp.name AS potName, st.transaction_type AS type,
      st.amount_cents AS amountCents, st.description, st.created_at AS createdAt,
      a.account_number AS accountNumber
    FROM savings_transactions st
    JOIN savings_pots sp ON sp.id = st.pot_id
    JOIN accounts a ON a.id = st.account_id
    WHERE st.user_id = ? ORDER BY st.created_at DESC, st.id DESC LIMIT 80
  `, [userId])
  const accounts = userAccounts(userId).map((account) => ({ id: account.id, accountNumber: account.account_number, balanceCents: account.balance_cents, status: account.status }))
  const plan = getUserPlan(userId)
  return {
    pots, transactions, accounts, plan,
    totalSavedCents: pots.reduce((sum, pot) => sum + Number(pot.balanceCents), 0),
    maxPots: plan.maxPots,
    simulationRateAnnual: 0.10,
    cdiLabel: '100% CDI · simulação didática',
  }
}

function queryAll(sql, params = []) {
  const statement = db.prepare(sql)
  statement.bind(params)
  const rows = []
  while (statement.step()) rows.push(statement.getAsObject())
  statement.free()
  return rows
}

function queryOne(sql, params = []) {
  return queryAll(sql, params)[0] || null
}

function execute(sql, params = []) {
  db.run(sql, params)
  return db.getRowsModified()
}

function persist() {
  fs.mkdirSync(path.dirname(databasePath), { recursive: true })
  fs.writeFileSync(databasePath, Buffer.from(db.export()))
}

function withTransaction(callback) {
  db.run('BEGIN IMMEDIATE')
  try {
    const result = callback()
    db.run('COMMIT')
    persist()
    return result
  } catch (error) {
    db.run('ROLLBACK')
    throw error
  }
}

function now() {
  return new Date().toISOString()
}

function moneyText(cents = 0) {
  return (Number(cents) / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}

function createAccountNumber() {
  let number
  do {
    number = `0001-${String(crypto.randomInt(10000000, 99999999))}`
  } while (queryOne('SELECT id FROM accounts WHERE account_number = ?', [number]))
  return number
}

function recordAudit(actorId, action, entityType, entityId, details = {}) {
  execute(
    'INSERT INTO audit_logs (actor_user_id, action, entity_type, entity_id, details_json, created_at) VALUES (?, ?, ?, ?, ?, ?)',
    [actorId || null, action, entityType, entityId == null ? null : String(entityId), JSON.stringify(details), now()],
  )
}

function createUser({ name, email, passwordHash, role = 'client', active = 1 }) {
  execute(
    'INSERT INTO users (name, email, password_hash, role, active, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
    [name, email.toLowerCase().trim(), passwordHash, role, active, now(), now()],
  )
  return queryOne('SELECT * FROM users WHERE email = ?', [email.toLowerCase().trim()])
}

function createAccountForUser(userId, balanceCents = 0, accountType = 'Conta digital') {
  const accountNumber = createAccountNumber()
  execute(
    'INSERT INTO accounts (user_id, account_number, branch, account_type, balance_cents, currency, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
    [userId, accountNumber, '0001', accountType, balanceCents, 'BRL', 'active', now()],
  )
  return queryOne('SELECT * FROM accounts WHERE account_number = ?', [accountNumber])
}

function seedDatabase() {
  execute(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE COLLATE NOCASE,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('client', 'admin')),
      active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    )
  `)
  execute(`
    CREATE TABLE IF NOT EXISTS accounts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id),
      account_number TEXT NOT NULL UNIQUE,
      branch TEXT NOT NULL DEFAULT '0001',
      account_type TEXT NOT NULL DEFAULT 'Conta digital',
      balance_cents INTEGER NOT NULL DEFAULT 0 CHECK(balance_cents >= 0),
      currency TEXT NOT NULL DEFAULT 'BRL',
      status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active', 'blocked', 'closed')),
      created_at TEXT NOT NULL
    )
  `)
  execute(`
    CREATE TABLE IF NOT EXISTS transactions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      from_account_id INTEGER REFERENCES accounts(id),
      to_account_id INTEGER REFERENCES accounts(id),
      transaction_type TEXT NOT NULL CHECK(transaction_type IN ('deposit', 'transfer', 'payment')),
      amount_cents INTEGER NOT NULL CHECK(amount_cents > 0),
      description TEXT NOT NULL,
      reference_code TEXT NOT NULL UNIQUE,
      status TEXT NOT NULL DEFAULT 'completed',
      created_at TEXT NOT NULL
    )
  `)
  execute(`
    CREATE TABLE IF NOT EXISTS payments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id),
      account_id INTEGER NOT NULL REFERENCES accounts(id),
      payee TEXT NOT NULL,
      description TEXT NOT NULL,
      amount_cents INTEGER NOT NULL CHECK(amount_cents > 0),
      status TEXT NOT NULL DEFAULT 'paid',
      transaction_id INTEGER REFERENCES transactions(id),
      created_at TEXT NOT NULL
    )
  `)
  execute(`
    CREATE TABLE IF NOT EXISTS audit_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      actor_user_id INTEGER REFERENCES users(id),
      action TEXT NOT NULL,
      entity_type TEXT NOT NULL,
      entity_id TEXT,
      details_json TEXT NOT NULL DEFAULT '{}',
      created_at TEXT NOT NULL
    )
  `)
  execute('CREATE INDEX IF NOT EXISTS idx_accounts_user ON accounts(user_id)')
  execute('CREATE INDEX IF NOT EXISTS idx_transactions_from ON transactions(from_account_id)')
  execute('CREATE INDEX IF NOT EXISTS idx_transactions_to ON transactions(to_account_id)')
  execute('CREATE INDEX IF NOT EXISTS idx_audit_created ON audit_logs(created_at)')

  const existing = queryOne('SELECT COUNT(*) AS total FROM users')
  if (Number(existing.total) === 0) {
    const client = createUser({
      name: 'Cliente Rogue',
      email: 'clienterogue@gmail.com',
      passwordHash: bcrypt.hashSync('@Clienterogue', 12),
      role: 'client',
    })
    const admin = createUser({
      name: 'Administrador Rogue',
      email: 'adminrogue@gmail.com',
      passwordHash: bcrypt.hashSync('@Adminrogue', 12),
      role: 'admin',
    })
    const clientAccount = createAccountForUser(client.id, 1250000)
    const adminAccount = createAccountForUser(admin.id, 3290000)
    execute(
      'INSERT INTO transactions (from_account_id, to_account_id, transaction_type, amount_cents, description, reference_code, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      [null, clientAccount.id, 'deposit', 1300000, 'Saldo inicial demonstrativo', 'RGDEMO-DEP-CLIENT', 'completed', now()],
    )
    execute(
      'INSERT INTO transactions (from_account_id, to_account_id, transaction_type, amount_cents, description, reference_code, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      [clientAccount.id, null, 'payment', 35000, 'Mercado Verde · Compra demonstrativa', 'RGDEMO-PAY-CLIENT', 'completed', now()],
    )
    const seededPayment = queryOne('SELECT id FROM transactions WHERE reference_code = ?', ['RGDEMO-PAY-CLIENT'])
    execute(
      'INSERT INTO payments (user_id, account_id, payee, description, amount_cents, status, transaction_id, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      [client.id, clientAccount.id, 'Mercado Verde', 'Compra demonstrativa', 35000, 'paid_demo', seededPayment.id, now()],
    )
    execute(
      'INSERT INTO transactions (from_account_id, to_account_id, transaction_type, amount_cents, description, reference_code, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      [clientAccount.id, adminAccount.id, 'transfer', 15000, 'Transferência demonstrativa', 'RGDEMO-TRF-CLIENT', 'completed', now()],
    )
    execute(
      'INSERT INTO transactions (from_account_id, to_account_id, transaction_type, amount_cents, description, reference_code, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      [null, adminAccount.id, 'deposit', 3275000, 'Saldo inicial demonstrativo', 'RGDEMO-DEP-ADMIN', 'completed', now()],
    )
    recordAudit(admin.id, 'DEMO_ACCOUNTS_CREATED', 'user', client.id, { seeded: true })
    recordAudit(admin.id, 'DEMO_ADMIN_CREATED', 'user', admin.id, { seeded: true })
  }
  persist()
}

function publicUser(user) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    active: Boolean(user.active),
    createdAt: user.created_at,
  }
}

function issueSession(res, user) {
  const token = jwt.sign({ sub: String(user.id), role: user.role }, jwtSecret, { expiresIn: '8h' })
  res.cookie('rogue_session', token, {
    httpOnly: true,
    secure: isProduction,
    sameSite: 'lax',
    maxAge: 8 * 60 * 60 * 1000,
    path: '/',
  })
}

function requireAuth(req, res, next) {
  const token = req.cookies.rogue_session
  if (!token) return res.status(401).json({ error: 'Faça login para continuar.' })
  try {
    const payload = jwt.verify(token, jwtSecret)
    const user = queryOne('SELECT * FROM users WHERE id = ? AND active = 1', [Number(payload.sub)])
    if (!user) return res.status(401).json({ error: 'Sessão inválida ou usuário inativo.' })
    req.user = user
    next()
  } catch {
    return res.status(401).json({ error: 'Sua sessão expirou. Entre novamente.' })
  }
}

function requireAdmin(req, res, next) {
  if (req.user.role !== 'admin') return res.status(403).json({ error: 'Acesso restrito ao administrador.' })
  next()
}

function parseAmount(value) {
  const raw = String(value ?? '').trim()
  const normalized = raw.includes(',') ? raw.replace(/\./g, '').replace(',', '.') : raw
  const amount = Number(normalized)
  if (!Number.isFinite(amount) || amount <= 0 || amount > 1000000) return null
  const cents = Math.round(amount * 100)
  return cents > 0 ? cents : null
}

function userAccounts(userId) {
  return queryAll('SELECT * FROM accounts WHERE user_id = ? AND status = \'active\' ORDER BY id', [userId])
}

function getTransactionsForUser(userId, limit = 100) {
  return queryAll(`
    SELECT t.*,
      fa.account_number AS from_account_number,
      ta.account_number AS to_account_number,
      fu.name AS from_user_name,
      tu.name AS to_user_name
    FROM transactions t
    LEFT JOIN accounts fa ON fa.id = t.from_account_id
    LEFT JOIN accounts ta ON ta.id = t.to_account_id
    LEFT JOIN users fu ON fu.id = fa.user_id
    LEFT JOIN users tu ON tu.id = ta.user_id
    WHERE fa.user_id = ? OR ta.user_id = ?
    ORDER BY t.created_at DESC, t.id DESC
    LIMIT ?
  `, [userId, userId, limit]).map((item) => {
    const incoming = item.to_user_name && queryOne('SELECT user_id FROM accounts WHERE id = ?', [item.to_account_id])?.user_id === userId
    const isDeposit = item.transaction_type === 'deposit'
    return {
      id: item.id,
      type: item.transaction_type,
      amountCents: item.amount_cents,
      description: item.description,
      reference: item.reference_code,
      status: item.status,
      createdAt: item.created_at,
      direction: isDeposit || incoming ? 'in' : 'out',
      counterparty: isDeposit ? 'Banco Rogue' : (incoming ? item.from_user_name : item.to_user_name) || 'Operação',
      accountNumber: incoming ? item.to_account_number : item.from_account_number,
    }
  })
}

function getAdminOverview() {
  return {
    users: Number(queryOne('SELECT COUNT(*) AS value FROM users WHERE role = \'client\' AND active = 1').value),
    admins: Number(queryOne('SELECT COUNT(*) AS value FROM users WHERE role = \'admin\' AND active = 1').value),
    accounts: Number(queryOne('SELECT COUNT(*) AS value FROM accounts WHERE status = \'active\'').value),
    blockedAccounts: Number(queryOne('SELECT COUNT(*) AS value FROM accounts WHERE status = \'blocked\'').value),
    operations: Number(queryOne('SELECT COUNT(*) AS value FROM transactions').value),
    volumeCents: Number(queryOne('SELECT COALESCE(SUM(amount_cents), 0) AS value FROM transactions WHERE status = \'completed\'').value),
    payments: Number(queryOne('SELECT COUNT(*) AS value FROM payments').value),
  }
}

function getMonthlyBreakdown(accountIds) {
  const labels = []
  const buckets = new Map()
  for (let index = 5; index >= 0; index -= 1) {
    const date = new Date()
    date.setDate(1)
    date.setMonth(date.getMonth() - index)
    const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
    const label = date.toLocaleDateString('pt-BR', { month: 'short' }).replace('.', '')
    labels.push({ key, label })
    buckets.set(key, { month: label, incoming: 0, outgoing: 0 })
  }
  if (accountIds.length) {
    const placeholders = accountIds.map(() => '?').join(',')
    const rows = queryAll(`SELECT transaction_type, from_account_id, to_account_id, amount_cents, created_at FROM transactions WHERE (from_account_id IN (${placeholders}) OR to_account_id IN (${placeholders})) AND created_at >= ?`, [...accountIds, ...accountIds, labels[0].key])
    rows.forEach((row) => {
      const key = row.created_at.slice(0, 7)
      const bucket = buckets.get(key)
      if (!bucket) return
      const isIncoming = row.transaction_type === 'deposit' || accountIds.includes(row.to_account_id)
      if (isIncoming) bucket.incoming += row.amount_cents
      else bucket.outgoing += row.amount_cents
    })
  }
  return [...buckets.values()]
}

function ensureDemoEnvironment() {
  execute(`
    CREATE TABLE IF NOT EXISTS demo_accounts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      label TEXT NOT NULL,
      account_number TEXT NOT NULL UNIQUE,
      opening_balance_cents INTEGER NOT NULL CHECK(opening_balance_cents >= 0),
      balance_cents INTEGER NOT NULL CHECK(balance_cents >= 0),
      status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active', 'blocked')),
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    )
  `)
  execute(`
    CREATE TABLE IF NOT EXISTS demo_transactions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      from_account_id INTEGER REFERENCES demo_accounts(id),
      to_account_id INTEGER REFERENCES demo_accounts(id),
      operation_type TEXT NOT NULL CHECK(operation_type IN ('opening', 'transfer', 'payment')),
      amount_cents INTEGER NOT NULL CHECK(amount_cents > 0),
      description TEXT NOT NULL,
      reference_code TEXT NOT NULL UNIQUE,
      status TEXT NOT NULL DEFAULT 'completed',
      actor_user_id INTEGER REFERENCES users(id),
      created_at TEXT NOT NULL
    )
  `)
  execute(`
    CREATE TABLE IF NOT EXISTS demo_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      actor_user_id INTEGER REFERENCES users(id),
      event_type TEXT NOT NULL,
      details_json TEXT NOT NULL DEFAULT '{}',
      success INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL
    )
  `)
  execute('CREATE INDEX IF NOT EXISTS idx_demo_transactions_created ON demo_transactions(created_at)')
  execute('CREATE INDEX IF NOT EXISTS idx_demo_events_created ON demo_events(created_at)')

  const total = Number(queryOne('SELECT COUNT(*) AS value FROM demo_accounts').value)
  if (total === 0) {
    const timestamp = now()
    execute('INSERT INTO demo_accounts (label, account_number, opening_balance_cents, balance_cents, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)', ['Conta Rogue 001', '0001-ROGUE001', 500000, 500000, 'active', timestamp, timestamp])
    execute('INSERT INTO demo_accounts (label, account_number, opening_balance_cents, balance_cents, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)', ['Conta Rogue 002', '0001-ROGUE002', 200000, 200000, 'active', timestamp, timestamp])
    const accounts = queryAll('SELECT * FROM demo_accounts ORDER BY id')
    accounts.forEach((account) => {
      execute('INSERT INTO demo_transactions (from_account_id, to_account_id, operation_type, amount_cents, description, reference_code, status, actor_user_id, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)', [null, account.id, 'opening', account.opening_balance_cents, 'Saldo inicial do Laboratório Rogue', `LAB-OPEN-${account.id}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`, 'completed', null, timestamp])
    })
  }
  persist()
}

function recordDemoEvent(actorId, eventType, details = {}, success = true) {
  execute('INSERT INTO demo_events (actor_user_id, event_type, details_json, success, created_at) VALUES (?, ?, ?, ?, ?)', [actorId || null, eventType, JSON.stringify(details), success ? 1 : 0, now()])
}

function getDemoState() {
  const accounts = queryAll('SELECT id, label, account_number AS accountNumber, opening_balance_cents AS openingBalanceCents, balance_cents AS balanceCents, status FROM demo_accounts ORDER BY id')
  const transactions = queryAll(`
    SELECT t.id, t.operation_type AS type, t.amount_cents AS amountCents, t.description,
      t.reference_code AS reference, t.status, t.created_at AS createdAt,
      fa.label AS fromLabel, ta.label AS toLabel, u.name AS actorName
    FROM demo_transactions t
    LEFT JOIN demo_accounts fa ON fa.id = t.from_account_id
    LEFT JOIN demo_accounts ta ON ta.id = t.to_account_id
    LEFT JOIN users u ON u.id = t.actor_user_id
    ORDER BY t.created_at DESC, t.id DESC LIMIT 60
  `)
  const events = queryAll(`
    SELECT e.id, e.event_type AS eventType, e.details_json AS details, e.success,
      e.created_at AS createdAt, u.name AS actorName, u.email AS actorEmail
    FROM demo_events e LEFT JOIN users u ON u.id = e.actor_user_id
    ORDER BY e.created_at DESC, e.id DESC LIMIT 40
  `).map((event) => ({ ...event, details: JSON.parse(event.details || '{}'), success: Boolean(event.success) }))
  const operations = transactions.filter((item) => item.type !== 'opening')
  const eventsOf = (type) => events.some((event) => event.eventType === type && event.success)
  return {
    accounts,
    transactions,
    events,
    summary: {
      operations: operations.length,
      transfers: operations.filter((item) => item.type === 'transfer').length,
      payments: operations.filter((item) => item.type === 'payment').length,
      volumeCents: operations.reduce((sum, item) => sum + Number(item.amountCents), 0),
      totalBalanceCents: accounts.reduce((sum, account) => sum + Number(account.balanceCents), 0),
    },
    challenge: {
      balance: eventsOf('balance_viewed'),
      transfer: operations.some((item) => item.type === 'transfer'),
      security: eventsOf('security_passed'),
      statement: eventsOf('statement_viewed'),
      adminMonitor: eventsOf('admin_monitor_viewed'),
    },
    updatedAt: transactions[0]?.createdAt || events[0]?.createdAt || now(),
  }
}

function getDemoInsights() {
  const state = getDemoState()
  const transfers = state.transactions.filter((item) => item.type === 'transfer')
  const payments = state.transactions.filter((item) => item.type === 'payment')
  const openings = state.transactions.filter((item) => item.type === 'opening')
  const incomingTransfers = transfers.reduce((sum, item) => sum + Number(item.amountCents), 0)
  const outgoingTransfers = incomingTransfers
  const paymentsTotal = payments.reduce((sum, item) => sum + Number(item.amountCents), 0)
  const openingTotal = openings.reduce((sum, item) => sum + Number(item.amountCents), 0)
  return {
    incomingCents: openingTotal + incomingTransfers,
    outgoingCents: outgoingTransfers + paymentsTotal,
    netCents: openingTotal - paymentsTotal,
    categories: [
      { name: 'Transferências', amountCents: outgoingTransfers },
      { name: 'Pagamentos', amountCents: paymentsTotal },
    ].filter((item) => item.amountCents > 0),
    tips: state.summary.operations
      ? ['Os dados refletem exclusivamente as contas fictícias do Laboratório Rogue.', 'Transferências movimentam o saldo entre contas; pagamentos demonstrativos registram uma saída.', 'Reinicie o laboratório para repetir a apresentação com os saldos iniciais.']
      : ['Realize uma transferência ou pagamento demonstrativo para gerar indicadores.', 'Os dados do laboratório são separados das contas normais do sistema.'],
    mode: 'demo-ledger-rules-v1',
  }
}

function validateDemoTransfer(source, target, amountCents) {
  if (!Number.isInteger(amountCents) || amountCents <= 0) return 'VALOR'
  if (!source || !target || source.status !== 'active' || target.status !== 'active') return 'CONTA'
  if (Number(source.id) === Number(target.id)) return 'MESMA_CONTA'
  if (Number(source.balance_cents) < amountCents) return 'SALDO'
  return null
}

function resetDemoEnvironment() {
  withTransaction(() => {
    execute('DELETE FROM demo_transactions')
    execute('DELETE FROM demo_events')
    execute('UPDATE demo_accounts SET balance_cents = opening_balance_cents, status = \'active\', updated_at = ?', [now()])
    const accounts = queryAll('SELECT * FROM demo_accounts ORDER BY id')
    accounts.forEach((account) => {
      execute('INSERT INTO demo_transactions (from_account_id, to_account_id, operation_type, amount_cents, description, reference_code, status, actor_user_id, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)', [null, account.id, 'opening', account.opening_balance_cents, 'Saldo inicial do Laboratório Rogue', `LAB-RESET-${account.id}-${crypto.randomBytes(4).toString('hex').toUpperCase()}`, 'completed', null, now()])
    })
  })
}

function getInsights(userId) {
  const accounts = userAccounts(userId)
  const ids = accounts.map((account) => account.id)
  const transactions = getTransactionsForUser(userId, 300)
  const outgoing = transactions.filter((item) => item.direction === 'out')
  const incoming = transactions.filter((item) => item.direction === 'in')
  const totalOut = outgoing.reduce((sum, item) => sum + Number(item.amountCents), 0)
  const totalIn = incoming.reduce((sum, item) => sum + Number(item.amountCents), 0)
  const spending = new Map()
  outgoing.forEach((item) => {
    const category = item.type === 'payment' ? 'Pagamentos' : 'Transferências'
    spending.set(category, (spending.get(category) || 0) + Number(item.amountCents))
  })
  const categories = [...spending.entries()].map(([name, cents]) => ({ name, amountCents: cents })).sort((a, b) => b.amountCents - a.amountCents)
  const balance = accounts.reduce((sum, account) => sum + Number(account.balance_cents), 0)
  const tips = []
  if (totalOut > totalIn && totalOut > 0) tips.push('Suas saídas superaram as entradas no histórico disponível. Revise os próximos pagamentos antes de assumir novos compromissos.')
  if (categories.length && categories[0].amountCents > totalOut * 0.6) tips.push(`${categories[0].name} representa a maior parte das saídas registradas. Vale acompanhar esse grupo ao longo do mês.`)
  if (balance > 0) tips.push('Você possui saldo positivo. Considere manter uma reserva para despesas inesperadas, de acordo com seus objetivos.')
  if (!tips.length) tips.push('Assim que novas movimentações forem registradas, você verá tendências e sugestões baseadas no seu histórico.')
  return {
    balanceCents: balance,
    incomingCents: totalIn,
    outgoingCents: totalOut,
    netCents: totalIn - totalOut,
    categories,
    monthly: getMonthlyBreakdown(ids),
    tips,
    generatedAt: now(),
    mode: 'analysis-rules-v1',
  }
}

app.use(helmet({
  crossOriginResourcePolicy: { policy: 'same-site' },
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
      fontSrc: ["'self'", 'https://fonts.gstatic.com', 'data:'],
      imgSrc: ["'self'", 'data:', 'blob:'],
      connectSrc: ["'self'"],
    },
  },
}))
app.use(express.json({ limit: '32kb' }))
app.use(cookieParser())

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 12,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: 'Muitas tentativas. Aguarde alguns minutos e tente novamente.' },
})

app.get('/api/health', (req, res) => res.json({ status: 'ok', service: 'Banco Rogue API' }))

app.post('/api/auth/register', async (req, res) => {
  const name = String(req.body.name || '').trim()
  const email = String(req.body.email || '').trim().toLowerCase()
  const password = String(req.body.password || '')
  if (name.length < 3 || name.length > 100) return res.status(400).json({ error: 'Informe seu nome completo.' })
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 180) return res.status(400).json({ error: 'Informe um e-mail válido.' })
  if (password.length < 10 || password.length > 72) return res.status(400).json({ error: 'A senha deve ter entre 10 e 72 caracteres.' })
  if (queryOne('SELECT id FROM users WHERE email = ?', [email])) return res.status(409).json({ error: 'Este e-mail já está cadastrado.' })
  try {
    const passwordHash = await bcrypt.hash(password, 12)
    const user = withTransaction(() => {
      const created = createUser({ name, email, passwordHash, role: 'client' })
      const account = createAccountForUser(created.id, 0)
      execute('INSERT INTO user_plans (user_id, plan_id, status, updated_at) VALUES (?, ?, ?, ?)', [created.id, 'essencial', 'active', now()])
      execute('INSERT INTO savings_pots (user_id, name, target_cents, balance_cents, created_at, updated_at) VALUES (?, ?, 0, 0, ?, ?)', [created.id, 'Meu cofrinho', now(), now()])
      recordAudit(created.id, 'USER_REGISTERED', 'user', created.id, { accountId: account.id })
      return created
    })
    const freshUser = queryOne('SELECT * FROM users WHERE id = ?', [user.id])
    issueSession(res, freshUser)
    return res.status(201).json({ user: publicUser(freshUser) })
  } catch {
    return res.status(500).json({ error: 'Não foi possível concluir o cadastro.' })
  }
})

app.post('/api/auth/login', loginLimiter, async (req, res) => {
  const email = String(req.body.email || '').trim().toLowerCase()
  const password = String(req.body.password || '')
  const user = queryOne('SELECT * FROM users WHERE email = ?', [email])
  const valid = user && user.active && await bcrypt.compare(password, user.password_hash)
  if (!valid) return res.status(401).json({ error: 'E-mail ou senha inválidos.' })
  issueSession(res, user)
  recordAudit(user.id, 'LOGIN_SUCCESS', 'session', null, { role: user.role })
  persist()
  return res.json({ user: publicUser(user) })
})

app.post('/api/auth/logout', requireAuth, (req, res) => {
  recordAudit(req.user.id, 'LOGOUT', 'session', null)
  persist()
  res.clearCookie('rogue_session', { httpOnly: true, secure: isProduction, sameSite: 'lax', path: '/' })
  res.json({ ok: true })
})

app.get('/api/auth/me', requireAuth, (req, res) => res.json({ user: publicUser(req.user) }))

app.get('/api/dashboard', requireAuth, (req, res) => {
  if (req.user.role === 'admin') {
    return res.json({ role: 'admin', overview: getAdminOverview(), transactions: queryAll(`
      SELECT t.id, t.transaction_type AS type, t.amount_cents AS amountCents, t.description,
        t.status, t.created_at AS createdAt, t.reference_code AS reference,
        fu.name AS fromName, tu.name AS toName
      FROM transactions t
      LEFT JOIN accounts fa ON fa.id = t.from_account_id
      LEFT JOIN accounts ta ON ta.id = t.to_account_id
      LEFT JOIN users fu ON fu.id = fa.user_id
      LEFT JOIN users tu ON tu.id = ta.user_id
      ORDER BY t.created_at DESC LIMIT 8
    `) })
  }
  const accounts = userAccounts(req.user.id)
  const balanceCents = accounts.reduce((sum, account) => sum + Number(account.balance_cents), 0)
  const transactions = getTransactionsForUser(req.user.id, 8)
  const insights = getInsights(req.user.id)
  return res.json({
    role: 'client',
    balanceCents,
    accounts: accounts.map((account) => ({ id: account.id, accountNumber: account.account_number, branch: account.branch, type: account.account_type, balanceCents: account.balance_cents, status: account.status })),
    transactions,
    insights: { incomingCents: insights.incomingCents, outgoingCents: insights.outgoingCents, netCents: insights.netCents },
  })
})

app.get('/api/accounts', requireAuth, (req, res) => {
  const accounts = req.user.role === 'admin'
    ? queryAll(`SELECT a.*, u.name AS owner_name, u.email AS owner_email FROM accounts a JOIN users u ON u.id = a.user_id ORDER BY a.created_at DESC`)
    : queryAll('SELECT * FROM accounts WHERE user_id = ? ORDER BY created_at DESC', [req.user.id])
  res.json({ accounts: accounts.map((account) => ({
    id: account.id,
    accountNumber: account.account_number,
    branch: account.branch,
    type: account.account_type,
    balanceCents: account.balance_cents,
    status: account.status,
    createdAt: account.created_at,
    ownerName: account.owner_name,
    ownerEmail: account.owner_email,
  })) })
})

app.post('/api/accounts', requireAuth, (req, res) => {
  if (req.user.role !== 'client') return res.status(403).json({ error: 'Abertura de conta adicional disponível para clientes.' })
  const account = withTransaction(() => {
    const created = createAccountForUser(req.user.id, 0, 'Conta digital adicional')
    recordAudit(req.user.id, 'ACCOUNT_CREATED', 'account', created.id, { accountNumber: created.account_number })
    return created
  })
  res.status(201).json({ account: { id: account.id, accountNumber: account.account_number, branch: account.branch, type: account.account_type, balanceCents: account.balance_cents, status: account.status } })
})

app.get('/api/transactions', requireAuth, (req, res) => {
  if (req.user.role === 'admin') {
    const transactions = queryAll(`
      SELECT t.id, t.transaction_type AS type, t.amount_cents AS amountCents, t.description,
        t.status, t.created_at AS createdAt, t.reference_code AS reference,
        fu.name AS fromName, fu.email AS fromEmail, tu.name AS toName, tu.email AS toEmail
      FROM transactions t
      LEFT JOIN accounts fa ON fa.id = t.from_account_id
      LEFT JOIN accounts ta ON ta.id = t.to_account_id
      LEFT JOIN users fu ON fu.id = fa.user_id
      LEFT JOIN users tu ON tu.id = ta.user_id
      ORDER BY t.created_at DESC LIMIT 250
    `)
    return res.json({ transactions })
  }
  res.json({ transactions: getTransactionsForUser(req.user.id, 250) })
})

app.post('/api/transfers', requireAuth, (req, res) => {
  if (req.user.role !== 'client') return res.status(403).json({ error: 'Transferências de demonstração disponíveis para clientes.' })
  const accountNumber = String(req.body.accountNumber || '').trim()
  const amountCents = parseAmount(req.body.amount)
  const description = String(req.body.description || 'Transferência Rogue').trim().slice(0, 140)
  if (!accountNumber || !amountCents) return res.status(400).json({ error: 'Informe uma conta de destino e um valor válido.' })
  try {
    const result = withTransaction(() => {
      const source = queryOne('SELECT * FROM accounts WHERE user_id = ? AND status = \'active\' ORDER BY id LIMIT 1', [req.user.id])
      const target = queryOne('SELECT * FROM accounts WHERE account_number = ? AND status = \'active\'', [accountNumber])
      if (!source) throw new Error('CONTA_ORIGEM')
      if (!target) throw new Error('CONTA_DESTINO')
      if (source.id === target.id || Number(target.user_id) === Number(req.user.id)) throw new Error('MESMA_CONTA')
      if (Number(source.balance_cents) < amountCents) throw new Error('SALDO_INSUFICIENTE')
      execute('UPDATE accounts SET balance_cents = balance_cents - ? WHERE id = ?', [amountCents, source.id])
      execute('UPDATE accounts SET balance_cents = balance_cents + ? WHERE id = ?', [amountCents, target.id])
      const reference = `RG${crypto.randomBytes(5).toString('hex').toUpperCase()}`
      execute('INSERT INTO transactions (from_account_id, to_account_id, transaction_type, amount_cents, description, reference_code, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)', [source.id, target.id, 'transfer', amountCents, description, reference, 'completed', now()])
      const transaction = queryOne('SELECT * FROM transactions WHERE reference_code = ?', [reference])
      recordAudit(req.user.id, 'TRANSFER_COMPLETED', 'transaction', transaction.id, { amountCents, destinationAccount: target.account_number })
      return { reference, amountCents, destination: target.account_number }
    })
    return res.status(201).json({ transfer: result })
  } catch (error) {
    const errors = {
      CONTA_ORIGEM: 'Não encontramos uma conta ativa para esta operação.',
      CONTA_DESTINO: 'A conta de destino não foi encontrada ou não está ativa.',
      MESMA_CONTA: 'Escolha uma conta diferente da sua conta de origem.',
      SALDO_INSUFICIENTE: 'Saldo insuficiente para concluir a transferência.',
    }
    return res.status(400).json({ error: errors[error.message] || 'Não foi possível concluir a transferência.' })
  }
})

app.post('/api/payments', requireAuth, (req, res) => {
  if (req.user.role !== 'client') return res.status(403).json({ error: 'Pagamentos de demonstração disponíveis para clientes.' })
  const payee = String(req.body.payee || '').trim().slice(0, 100)
  const description = String(req.body.description || 'Pagamento').trim().slice(0, 140)
  const amountCents = parseAmount(req.body.amount)
  if (payee.length < 2 || !amountCents) return res.status(400).json({ error: 'Informe o beneficiário e um valor válido.' })
  try {
    const payment = withTransaction(() => {
      const account = queryOne('SELECT * FROM accounts WHERE user_id = ? AND status = \'active\' ORDER BY id LIMIT 1', [req.user.id])
      if (!account) throw new Error('CONTA')
      if (Number(account.balance_cents) < amountCents) throw new Error('SALDO')
      execute('UPDATE accounts SET balance_cents = balance_cents - ? WHERE id = ?', [amountCents, account.id])
      const reference = `PG${crypto.randomBytes(5).toString('hex').toUpperCase()}`
      execute('INSERT INTO transactions (from_account_id, to_account_id, transaction_type, amount_cents, description, reference_code, status, created_at) VALUES (?, NULL, ?, ?, ?, ?, ?, ?)', [account.id, 'payment', amountCents, `${payee} · ${description}`, reference, 'completed', now()])
      const transaction = queryOne('SELECT id FROM transactions WHERE reference_code = ?', [reference])
      execute('INSERT INTO payments (user_id, account_id, payee, description, amount_cents, status, transaction_id, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)', [req.user.id, account.id, payee, description, amountCents, 'paid_demo', transaction.id, now()])
      recordAudit(req.user.id, 'PAYMENT_SIMULATED', 'payment', transaction.id, { amountCents, payee })
      return { reference, amountCents, payee, status: 'paid_demo' }
    })
    return res.status(201).json({ payment })
  } catch (error) {
    return res.status(400).json({ error: error.message === 'SALDO' ? 'Saldo insuficiente para concluir o pagamento.' : 'Não foi possível realizar o pagamento.' })
  }
})

app.get('/api/insights', requireAuth, (req, res) => {
  if (req.user.role !== 'client') return res.status(403).json({ error: 'Análise individual disponível na área do cliente.' })
  res.json({ insights: getInsights(req.user.id) })
})

app.post('/api/assistant', requireAuth, (req, res) => {
  const message = String(req.body.message || '').trim().slice(0, 800)
  if (!message) return res.status(400).json({ error: 'Escreva uma mensagem para continuar.' })
  const normalized = message.toLowerCase()
  const insights = req.user.role === 'client' ? getInsights(req.user.id) : null
  const balance = req.user.role === 'client' ? Number(queryOne('SELECT COALESCE(SUM(balance_cents), 0) AS amount FROM accounts WHERE user_id = ? AND status = \'active\'', [req.user.id]).amount) : 0
  let answer
  if (/saldo|quanto tenho|dinheiro/.test(normalized) && req.user.role === 'client') {
    answer = `Seu saldo disponível nas contas ativas é de R$ ${(balance / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}. Você pode conferir os detalhes na área “Contas”.`
  } else if (/gasto|despesa|sa[ií]da|categor/.test(normalized) && req.user.role === 'client') {
    answer = `No histórico disponível, suas saídas somam R$ ${(insights.outgoingCents / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}. ${insights.tips[0]}`
  } else if (/transfer/.test(normalized)) {
    answer = 'Para transferir, acesse “Transferências”, informe o número da conta Rogue de destino e o valor. Nesta versão acadêmica, as transferências ocorrem apenas entre contas internas do projeto.'
  } else if (/pagamento|boleto/.test(normalized)) {
    answer = 'Na seção “Pagamentos”, você pode registrar um pagamento demonstrativo. O valor é debitado do seu saldo e a operação fica no extrato. Não há integração com concessionárias ou gateway real nesta versão.'
  } else if (/extrato|hist[oó]rico/.test(normalized)) {
    answer = 'Abra “Movimentações” para consultar entradas, transferências e pagamentos, com data, valor e referência de cada operação.'
  } else if (/cofrinho|guardar|reserva|cdi/.test(normalized)) {
    answer = 'Na área “Cofrinho & CDI”, você pode criar objetivos, transferir valores da conta para uma reserva e resgatar quando precisar. A projeção de CDI é didática e usa uma taxa fictícia; não há rendimento real.'
  } else if (/shopping|cupom|oferta|desconto|streaming/.test(normalized)) {
    answer = 'No Shopping Rogue, você encontra ofertas e cupons de marcas fictícias para demonstração. Alguns benefícios são desbloqueados conforme o plano selecionado. Não existem parcerias comerciais ou descontos reais nesta versão.'
  } else if (/plano|assinatura|mensalidade/.test(normalized)) {
    answer = 'Acesse “Planos Rogue” para selecionar Essencial, Pulse ou Black. A troca é registrada no sistema e altera limites de cofrinhos e ofertas disponíveis, mas não gera cobrança.'
  } else if (/cart[aã]o/.test(normalized)) {
    answer = 'Em “Meu cartão”, você vê uma representação visual vinculada ao seu perfil e à conta selecionada. O nome acompanha o cadastro, mas o cartão não possui número de pagamento, CVV ou validade operacional.'
  } else if (/seguran|senha|privacidade/.test(normalized)) {
    answer = 'As senhas são armazenadas no banco em formato de hash, e a sessão usa cookie HTTP-only. Não compartilhe sua senha nem dados de acesso.'
  } else if (req.user.role === 'admin') {
    answer = 'No painel administrativo você pode acompanhar indicadores, gerenciar usuários e contas, consultar movimentações e verificar o registro de auditoria.'
  } else {
    answer = 'Posso ajudar com dúvidas sobre saldo, movimentações, transferências, pagamentos e organização financeira. Experimente perguntar, por exemplo: “Como vejo meu extrato?”'
  }
  recordAudit(req.user.id, 'ASSISTANT_QUERY', 'assistant', null, { length: message.length })
  persist()
  res.json({ answer, mode: 'assistant-demo-rules-v1' })
})

app.get('/api/profile', requireAuth, (req, res) => res.json({ user: publicUser(req.user) }))

app.patch('/api/profile', requireAuth, (req, res) => {
  const name = String(req.body.name || '').trim()
  if (name.length < 3 || name.length > 100) return res.status(400).json({ error: 'Informe um nome com pelo menos 3 caracteres.' })
  execute('UPDATE users SET name = ?, updated_at = ? WHERE id = ?', [name, now(), req.user.id])
  recordAudit(req.user.id, 'PROFILE_UPDATED', 'user', req.user.id, { name })
  persist()
  res.json({ user: publicUser(queryOne('SELECT * FROM users WHERE id = ?', [req.user.id])) })
})


app.get('/api/savings', requireAuth, (req, res) => {
  if (req.user.role !== 'client') return res.status(403).json({ error: 'Cofrinhos disponíveis para clientes.' })
  res.json({ savings: savingsPayload(req.user.id) })
})

app.post('/api/savings/pots', requireAuth, (req, res) => {
  if (req.user.role !== 'client') return res.status(403).json({ error: 'Cofrinhos disponíveis para clientes.' })
  const name = String(req.body.name || '').trim().slice(0, 48)
  const targetInput = String(req.body.target ?? '').trim()
  const targetCents = targetInput ? parseAmount(targetInput) : 0
  if (name.length < 3) return res.status(400).json({ error: 'Informe um nome com pelo menos 3 caracteres.' })
  if (targetInput && !targetCents) return res.status(400).json({ error: 'Informe uma meta válida ou deixe o campo vazio.' })
  const plan = getUserPlan(req.user.id)
  const count = Number(queryOne('SELECT COUNT(*) AS total FROM savings_pots WHERE user_id = ?', [req.user.id]).total)
  if (count >= plan.maxPots) return res.status(403).json({ error: `Seu plano ${plan.name} permite até ${plan.maxPots} cofrinho(s). Conheça os planos para ampliar seu limite.` })
  const id = withTransaction(() => {
    execute('INSERT INTO savings_pots (user_id, name, target_cents, balance_cents, created_at, updated_at) VALUES (?, ?, ?, 0, ?, ?)', [req.user.id, name, targetCents, now(), now()])
    const pot = queryOne('SELECT id FROM savings_pots WHERE user_id = ? ORDER BY id DESC LIMIT 1', [req.user.id])
    recordAudit(req.user.id, 'SAVINGS_POT_CREATED', 'savings_pot', pot.id, { name, targetCents })
    return pot.id
  })
  res.status(201).json({ pot: queryOne('SELECT id, name, target_cents AS targetCents, balance_cents AS balanceCents FROM savings_pots WHERE id = ?', [id]) })
})

app.post('/api/savings/pots/:id/deposit', requireAuth, (req, res) => {
  if (req.user.role !== 'client') return res.status(403).json({ error: 'Operação disponível para clientes.' })
  const potId = Number(req.params.id)
  const accountId = Number(req.body.accountId)
  const amountCents = parseAmount(req.body.amount)
  if (!Number.isInteger(potId) || !Number.isInteger(accountId) || !amountCents) return res.status(400).json({ error: 'Informe um cofrinho, uma conta e um valor válido.' })
  try {
    const result = withTransaction(() => {
      const pot = queryOne('SELECT * FROM savings_pots WHERE id = ? AND user_id = ?', [potId, req.user.id])
      const account = queryOne("SELECT * FROM accounts WHERE id = ? AND user_id = ? AND status = 'active'", [accountId, req.user.id])
      if (!pot || !account) throw new Error('CONTA')
      if (Number(account.balance_cents) < amountCents) throw new Error('SALDO')
      execute('UPDATE accounts SET balance_cents = balance_cents - ? WHERE id = ?', [amountCents, account.id])
      execute('UPDATE savings_pots SET balance_cents = balance_cents + ?, updated_at = ? WHERE id = ?', [amountCents, now(), pot.id])
      execute('INSERT INTO savings_transactions (user_id, pot_id, account_id, transaction_type, amount_cents, description, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)', [req.user.id, pot.id, account.id, 'deposit', amountCents, 'Depósito no cofrinho', now()])
      recordAudit(req.user.id, 'SAVINGS_DEPOSIT', 'savings_pot', pot.id, { accountId, amountCents })
      return { potId, amountCents, balanceCents: Number(pot.balance_cents) + amountCents }
    })
    res.status(201).json({ deposit: result, savings: savingsPayload(req.user.id) })
  } catch (error) {
    res.status(400).json({ error: error.message === 'SALDO' ? 'Saldo insuficiente na conta selecionada.' : 'Conta ou cofrinho não encontrado.' })
  }
})

app.post('/api/savings/pots/:id/withdraw', requireAuth, (req, res) => {
  if (req.user.role !== 'client') return res.status(403).json({ error: 'Operação disponível para clientes.' })
  const potId = Number(req.params.id)
  const accountId = Number(req.body.accountId)
  const amountCents = parseAmount(req.body.amount)
  if (!Number.isInteger(potId) || !Number.isInteger(accountId) || !amountCents) return res.status(400).json({ error: 'Informe um cofrinho, uma conta e um valor válido.' })
  try {
    const result = withTransaction(() => {
      const pot = queryOne('SELECT * FROM savings_pots WHERE id = ? AND user_id = ?', [potId, req.user.id])
      const account = queryOne("SELECT * FROM accounts WHERE id = ? AND user_id = ? AND status = 'active'", [accountId, req.user.id])
      if (!pot || !account) throw new Error('CONTA')
      if (Number(pot.balance_cents) < amountCents) throw new Error('SALDO')
      execute('UPDATE savings_pots SET balance_cents = balance_cents - ?, updated_at = ? WHERE id = ?', [amountCents, now(), pot.id])
      execute('UPDATE accounts SET balance_cents = balance_cents + ? WHERE id = ?', [amountCents, account.id])
      execute('INSERT INTO savings_transactions (user_id, pot_id, account_id, transaction_type, amount_cents, description, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)', [req.user.id, pot.id, account.id, 'withdrawal', amountCents, 'Resgate do cofrinho', now()])
      recordAudit(req.user.id, 'SAVINGS_WITHDRAWAL', 'savings_pot', pot.id, { accountId, amountCents })
      return { potId, amountCents, balanceCents: Number(pot.balance_cents) - amountCents }
    })
    res.status(201).json({ withdrawal: result, savings: savingsPayload(req.user.id) })
  } catch (error) {
    res.status(400).json({ error: error.message === 'SALDO' ? 'O cofrinho não possui saldo suficiente para esse resgate.' : 'Conta ou cofrinho não encontrado.' })
  }
})

app.get('/api/plans', requireAuth, (req, res) => {
  if (req.user.role !== 'client') return res.status(403).json({ error: 'Planos disponíveis para clientes.' })
  res.json({ plans: PLAN_CATALOG, currentPlan: getUserPlan(req.user.id), billingMode: 'simulation' })
})

app.post('/api/plans/select', requireAuth, (req, res) => {
  if (req.user.role !== 'client') return res.status(403).json({ error: 'Planos disponíveis para clientes.' })
  const plan = PLAN_CATALOG.find((item) => item.id === String(req.body.planId || ''))
  if (!plan) return res.status(400).json({ error: 'Plano não encontrado.' })
  withTransaction(() => {
    execute(`INSERT INTO user_plans (user_id, plan_id, status, updated_at) VALUES (?, ?, 'active', ?)
      ON CONFLICT(user_id) DO UPDATE SET plan_id = excluded.plan_id, status = 'active', updated_at = excluded.updated_at`, [req.user.id, plan.id, now()])
    recordAudit(req.user.id, 'PLAN_SELECTED', 'user_plan', req.user.id, { planId: plan.id, billingMode: 'simulation' })
  })
  res.json({ currentPlan: getUserPlan(req.user.id), message: 'Plano atualizado em modo demonstrativo. Nenhuma cobrança foi realizada.' })
})

app.get('/api/shopping/offers', requireAuth, (req, res) => {
  if (req.user.role !== 'client') return res.status(403).json({ error: 'Shopping disponível para clientes.' })
  const plan = getUserPlan(req.user.id)
  const redemptions = queryAll('SELECT offer_id AS offerId, coupon_code AS couponCode, redeemed_at AS redeemedAt FROM shopping_redemptions WHERE user_id = ?', [req.user.id])
  const redeemedMap = new Map(redemptions.map((item) => [item.offerId, item]))
  const planRank = { essencial: 0, pulse: 1, black: 2 }
  const offers = SHOPPING_OFFERS.map((offer) => ({ ...offer, unlocked: planRank[plan.id] >= planRank[offer.requiredPlan], redeemed: redeemedMap.has(offer.id), redemption: redeemedMap.get(offer.id) || null }))
  res.json({ offers, redemptions, currentPlan: plan, notice: 'Marcas, descontos e cupons são fictícios e demonstrativos; não representam parcerias comerciais reais.' })
})

app.post('/api/shopping/redeem', requireAuth, (req, res) => {
  if (req.user.role !== 'client') return res.status(403).json({ error: 'Shopping disponível para clientes.' })
  const offer = SHOPPING_OFFERS.find((item) => item.id === String(req.body.offerId || ''))
  if (!offer) return res.status(404).json({ error: 'Oferta não encontrada.' })
  const plan = getUserPlan(req.user.id)
  const planRank = { essencial: 0, pulse: 1, black: 2 }
  if (planRank[plan.id] < planRank[offer.requiredPlan]) return res.status(403).json({ error: `Esta oferta está disponível a partir do plano ${PLAN_CATALOG.find((item) => item.id === offer.requiredPlan).name}.` })
  const existing = queryOne('SELECT coupon_code AS couponCode, redeemed_at AS redeemedAt FROM shopping_redemptions WHERE user_id = ? AND offer_id = ?', [req.user.id, offer.id])
  if (existing) return res.json({ redemption: { ...existing, offerId: offer.id, offerTitle: offer.title }, message: 'Você já ativou esta oferta.' })
  const couponCode = `${offer.codePrefix}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`
  withTransaction(() => {
    execute('INSERT INTO shopping_redemptions (user_id, offer_id, offer_title, coupon_code, redeemed_at) VALUES (?, ?, ?, ?, ?)', [req.user.id, offer.id, offer.title, couponCode, now()])
    recordAudit(req.user.id, 'SHOPPING_OFFER_REDEEMED', 'shopping_offer', offer.id, { partner: offer.partner, couponCode })
  })
  res.status(201).json({ redemption: { offerId: offer.id, offerTitle: offer.title, couponCode, redeemedAt: now() }, message: 'Cupom demonstrativo ativado. Nenhuma compra ou cobrança foi realizada.' })
})

app.get('/api/admin/overview', requireAuth, requireAdmin, (req, res) => res.json({ overview: getAdminOverview() }))

app.get('/api/admin/users', requireAuth, requireAdmin, (req, res) => {
  const users = queryAll(`
    SELECT u.id, u.name, u.email, u.role, u.active, u.created_at,
      (SELECT COUNT(*) FROM accounts a WHERE a.user_id = u.id) AS accounts_count,
      (SELECT COALESCE(SUM(a.balance_cents), 0) FROM accounts a WHERE a.user_id = u.id) AS balance_cents
    FROM users u ORDER BY u.created_at DESC
  `)
  res.json({ users: users.map((user) => ({ id: user.id, name: user.name, email: user.email, role: user.role, active: Boolean(user.active), createdAt: user.created_at, accountsCount: user.accounts_count, balanceCents: user.balance_cents })) })
})

app.post('/api/admin/users', requireAuth, requireAdmin, async (req, res) => {
  const name = String(req.body.name || '').trim()
  const email = String(req.body.email || '').trim().toLowerCase()
  const password = String(req.body.password || '')
  const role = req.body.role === 'admin' ? 'admin' : 'client'
  if (name.length < 3 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || password.length < 10 || password.length > 72) return res.status(400).json({ error: 'Confira nome, e-mail e senha (mínimo de 10 caracteres).' })
  if (queryOne('SELECT id FROM users WHERE email = ?', [email])) return res.status(409).json({ error: 'Este e-mail já está cadastrado.' })
  const created = withTransaction(() => {
    const user = createUser({ name, email, passwordHash: bcrypt.hashSync(password, 12), role })
    if (role === 'client') {
      createAccountForUser(user.id, 0)
      execute('INSERT INTO user_plans (user_id, plan_id, status, updated_at) VALUES (?, ?, ?, ?)', [user.id, 'essencial', 'active', now()])
      execute('INSERT INTO savings_pots (user_id, name, target_cents, balance_cents, created_at, updated_at) VALUES (?, ?, 0, 0, ?, ?)', [user.id, 'Meu cofrinho', now(), now()])
    }
    recordAudit(req.user.id, 'ADMIN_USER_CREATED', 'user', user.id, { role })
    return user
  })
  res.status(201).json({ user: publicUser(created) })
})

app.patch('/api/admin/users/:id', requireAuth, requireAdmin, (req, res) => {
  const id = Number(req.params.id)
  const user = queryOne('SELECT * FROM users WHERE id = ?', [id])
  if (!user) return res.status(404).json({ error: 'Usuário não encontrado.' })
  if (user.id === req.user.id && req.body.active === false) return res.status(400).json({ error: 'Você não pode desativar seu próprio acesso.' })
  if (user.id === req.user.id && req.body.role === 'client') return res.status(400).json({ error: 'Você não pode remover seu próprio perfil administrativo.' })
  const name = req.body.name == null ? user.name : String(req.body.name).trim()
  const active = req.body.active == null ? user.active : (req.body.active ? 1 : 0)
  const role = req.body.role === 'admin' || req.body.role === 'client' ? req.body.role : user.role
  if (name.length < 3) return res.status(400).json({ error: 'Nome inválido.' })
  execute('UPDATE users SET name = ?, active = ?, role = ?, updated_at = ? WHERE id = ?', [name, active, role, now(), id])
  recordAudit(req.user.id, 'ADMIN_USER_UPDATED', 'user', id, { name, active, role })
  persist()
  res.json({ user: publicUser(queryOne('SELECT * FROM users WHERE id = ?', [id])) })
})

app.delete('/api/admin/users/:id', requireAuth, requireAdmin, (req, res) => {
  const id = Number(req.params.id)
  if (id === req.user.id) return res.status(400).json({ error: 'Você não pode desativar seu próprio acesso.' })
  const user = queryOne('SELECT id FROM users WHERE id = ?', [id])
  if (!user) return res.status(404).json({ error: 'Usuário não encontrado.' })
  execute('UPDATE users SET active = 0, updated_at = ? WHERE id = ?', [now(), id])
  recordAudit(req.user.id, 'ADMIN_USER_DEACTIVATED', 'user', id)
  persist()
  res.json({ ok: true })
})

app.patch('/api/admin/accounts/:id', requireAuth, requireAdmin, (req, res) => {
  const id = Number(req.params.id)
  const account = queryOne('SELECT * FROM accounts WHERE id = ?', [id])
  if (!account) return res.status(404).json({ error: 'Conta não encontrada.' })
  const status = ['active', 'blocked', 'closed'].includes(req.body.status) ? req.body.status : account.status
  execute('UPDATE accounts SET status = ? WHERE id = ?', [status, id])
  recordAudit(req.user.id, 'ADMIN_ACCOUNT_STATUS_UPDATED', 'account', id, { status })
  persist()
  res.json({ ok: true, status })
})

app.get('/api/admin/audit', requireAuth, requireAdmin, (req, res) => {
  const logs = queryAll(`
    SELECT l.id, l.action, l.entity_type AS entityType, l.entity_id AS entityId,
      l.details_json AS details, l.created_at AS createdAt, u.name AS actorName, u.email AS actorEmail
    FROM audit_logs l LEFT JOIN users u ON u.id = l.actor_user_id
    ORDER BY l.created_at DESC, l.id DESC LIMIT 300
  `).map((log) => ({ ...log, details: JSON.parse(log.details || '{}') }))
  res.json({ logs })
})

app.get('/api/demo/state', requireAuth, (req, res) => {
  const state = getDemoState()
  if (req.user.role !== 'admin') state.events = []
  res.json({ state })
})

app.get('/api/demo/insights', requireAuth, (req, res) => {
  res.json({ insights: getDemoInsights() })
})

app.post('/api/demo/events', requireAuth, (req, res) => {
  const eventType = String(req.body.eventType || '')
  const allowed = ['balance_viewed', 'statement_viewed', 'admin_monitor_viewed']
  if (!allowed.includes(eventType)) return res.status(400).json({ error: 'Evento de demonstração inválido.' })
  if (eventType === 'admin_monitor_viewed' && req.user.role !== 'admin') return res.status(403).json({ error: 'Monitoramento disponível apenas para administradores.' })
  recordDemoEvent(req.user.id, eventType, { role: req.user.role })
  persist()
  res.status(201).json({ ok: true })
})

app.post('/api/demo/transfers', requireAuth, (req, res) => {
  const fromId = Number(req.body.fromAccountId)
  const toId = Number(req.body.toAccountId)
  const amountCents = parseAmount(req.body.amount)
  const description = String(req.body.description || 'Transferência do Laboratório Rogue').trim().slice(0, 120)
  if (!Number.isInteger(fromId) || !Number.isInteger(toId) || fromId === toId || !amountCents) return res.status(400).json({ error: 'Informe contas diferentes e um valor positivo válido.' })
  try {
    const transfer = withTransaction(() => {
      const source = queryOne('SELECT * FROM demo_accounts WHERE id = ? AND status = \'active\'', [fromId])
      const target = queryOne('SELECT * FROM demo_accounts WHERE id = ? AND status = \'active\'', [toId])
      const validationError = validateDemoTransfer(source, target, amountCents)
      if (validationError) throw new Error(validationError)
      execute('UPDATE demo_accounts SET balance_cents = balance_cents - ?, updated_at = ? WHERE id = ?', [amountCents, now(), source.id])
      execute('UPDATE demo_accounts SET balance_cents = balance_cents + ?, updated_at = ? WHERE id = ?', [amountCents, now(), target.id])
      const reference = `LAB-TRF-${crypto.randomBytes(5).toString('hex').toUpperCase()}`
      execute('INSERT INTO demo_transactions (from_account_id, to_account_id, operation_type, amount_cents, description, reference_code, status, actor_user_id, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)', [source.id, target.id, 'transfer', amountCents, description, reference, 'completed', req.user.id, now()])
      recordDemoEvent(req.user.id, 'transfer_completed', { amountCents, fromAccountId: source.id, toAccountId: target.id })
      return { reference, amountCents, from: source.label, to: target.label }
    })
    return res.status(201).json({ transfer, state: getDemoState() })
  } catch (error) {
    const message = error.message === 'SALDO' ? 'Saldo insuficiente para concluir a transferência demonstrativa.' : error.message === 'CONTA' ? 'Uma das contas demonstrativas não está disponível.' : 'Não foi possível concluir a transferência.'
    recordDemoEvent(req.user.id, 'transfer_rejected', { reason: error.message }, false)
    persist()
    return res.status(400).json({ error: message })
  }
})

app.post('/api/demo/payments', requireAuth, (req, res) => {
  const accountId = Number(req.body.accountId)
  const payee = String(req.body.payee || '').trim().slice(0, 90)
  const amountCents = parseAmount(req.body.amount)
  const description = String(req.body.description || 'Pagamento demonstrativo').trim().slice(0, 120)
  if (!Number.isInteger(accountId) || payee.length < 2 || !amountCents) return res.status(400).json({ error: 'Informe uma conta, um beneficiário e um valor válido.' })
  try {
    const payment = withTransaction(() => {
      const account = queryOne('SELECT * FROM demo_accounts WHERE id = ? AND status = \'active\'', [accountId])
      if (!account) throw new Error('CONTA')
      if (Number(account.balance_cents) < amountCents) throw new Error('SALDO')
      execute('UPDATE demo_accounts SET balance_cents = balance_cents - ?, updated_at = ? WHERE id = ?', [amountCents, now(), account.id])
      const reference = `LAB-PAY-${crypto.randomBytes(5).toString('hex').toUpperCase()}`
      execute('INSERT INTO demo_transactions (from_account_id, to_account_id, operation_type, amount_cents, description, reference_code, status, actor_user_id, created_at) VALUES (?, NULL, ?, ?, ?, ?, ?, ?, ?)', [account.id, 'payment', amountCents, `${payee} · ${description}`, reference, 'paid_demo', req.user.id, now()])
      recordDemoEvent(req.user.id, 'payment_completed', { amountCents, payee, accountId: account.id })
      return { reference, amountCents, payee, status: 'paid_demo' }
    })
    return res.status(201).json({ payment, state: getDemoState() })
  } catch (error) {
    const message = error.message === 'SALDO' ? 'Saldo insuficiente para registrar este pagamento.' : error.message === 'CONTA' ? 'Conta demonstrativa não encontrada.' : 'Não foi possível registrar o pagamento.'
    recordDemoEvent(req.user.id, 'payment_rejected', { reason: error.message }, false)
    persist()
    return res.status(400).json({ error: message })
  }
})

app.post('/api/demo/security-tests', requireAuth, (req, res) => {
  const testId = String(req.body.testId || '')
  let result
  if (testId === 'insufficient_funds') {
    const source = queryOne('SELECT * FROM demo_accounts ORDER BY id LIMIT 1')
    const target = queryOne('SELECT * FROM demo_accounts ORDER BY id LIMIT 1 OFFSET 1')
    const attemptedAmount = Number(source?.balance_cents || 0) + 10000
    result = { passed: validateDemoTransfer(source, target, attemptedAmount) === 'SALDO', title: 'Saldo insuficiente', message: 'A mesma validação usada pela transferência recusou o valor acima do saldo disponível.', expected: 'Operação bloqueada; saldo preservado.' }
  } else if (testId === 'negative_amount') {
    result = { passed: parseAmount(-10) === null && parseAmount(0) === null, title: 'Valor inválido', message: 'A mesma validação de entrada usada nas operações rejeita valores negativos ou iguais a zero.', expected: 'HTTP 400; nenhuma movimentação criada.' }
  } else if (testId === 'unknown_destination') {
    const source = queryOne('SELECT * FROM demo_accounts ORDER BY id LIMIT 1')
    const missing = queryOne('SELECT * FROM demo_accounts WHERE id = ?', [-999999])
    result = { passed: validateDemoTransfer(source, missing, 100) === 'CONTA', title: 'Conta de destino inexistente', message: 'A validação usada pela transferência recusou uma conta que não pertence ao laboratório.', expected: 'Operação bloqueada; saldos preservados.' }
  } else if (testId === 'unauthenticated') {
    const observedStatus = Number(req.body.observedStatus)
    result = { passed: observedStatus === 401, title: 'Sessão ausente', message: observedStatus === 401 ? 'O servidor recusou a requisição sem cookie de sessão (HTTP 401).' : `Resposta observada: HTTP ${observedStatus || 'indisponível'}. Esperado: HTTP 401.`, expected: 'HTTP 401 sem autenticação.' }
  } else if (testId === 'role_access') {
    const observedStatus = Number(req.body.observedStatus)
    const expectedStatus = req.user.role === 'admin' ? 200 : 403
    result = { passed: observedStatus === expectedStatus, title: 'Controle de permissões', message: observedStatus === expectedStatus ? (expectedStatus === 200 ? 'O middleware autorizou o perfil administrador.' : 'O middleware bloqueou o perfil cliente com HTTP 403.') : `Resposta observada: HTTP ${observedStatus || 'indisponível'}. Esperado: HTTP ${expectedStatus}.`, expected: `HTTP ${expectedStatus} para o perfil ${req.user.role}.` }
  } else {
    return res.status(400).json({ error: 'Teste de segurança não reconhecido.' })
  }
  recordDemoEvent(req.user.id, 'security_test', { testId, title: result.title, expected: result.expected }, result.passed)
  if (result.passed) recordDemoEvent(req.user.id, 'security_passed', { testId, title: result.title }, true)
  persist()
  res.json({ result })
})

app.get('/api/demo/security/admin-check', requireAuth, requireAdmin, (req, res) => {
  res.json({ allowed: true, role: req.user.role, message: 'Acesso administrativo autorizado pelo middleware.' })
})

app.post('/api/demo/assistant', requireAuth, (req, res) => {
  const message = String(req.body.message || '').trim().slice(0, 500)
  if (!message) return res.status(400).json({ error: 'Escreva uma pergunta para o Assistente do Laboratório.' })
  const normalized = message.toLowerCase()
  const state = getDemoState()
  const insights = getDemoInsights()
  let answer
  if (/saldo|quanto/.test(normalized)) {
    answer = `As contas do laboratório possuem saldo consolidado de ${moneyText(state.summary.totalBalanceCents)}. A Conta 001 tem ${moneyText(state.accounts[0]?.balanceCents || 0)} e a Conta 002 tem ${moneyText(state.accounts[1]?.balanceCents || 0)}.`
  } else if (/transfer/.test(normalized)) {
    answer = `O laboratório registrou ${state.summary.transfers} transferência(s). Transferências movimentam o valor entre as duas contas demonstrativas e atualizam ambos os saldos dentro de uma transação no banco de dados.`
  } else if (/pagamento|despesa|gasto/.test(normalized)) {
    answer = `Os pagamentos demonstrativos somam ${moneyText(insights.categories.find((item) => item.name === 'Pagamentos')?.amountCents || 0)}. Eles debitam a conta selecionada e ficam no extrato do laboratório, sem liquidar boletos reais.`
  } else if (/seguran|teste|bloque/.test(normalized)) {
    answer = 'O Rogue Security Lab permite testar saldo insuficiente, valores inválidos, conta inexistente, sessão ausente e permissões por perfil. Os testes não debitam valores.'
  } else if (/reset|reiniciar/.test(normalized)) {
    answer = 'O reinício é exclusivo do perfil administrador e restaura apenas as duas contas e os registros do Laboratório Rogue. Usuários e operações regulares permanecem intactos.'
  } else {
    answer = `O Laboratório Rogue possui ${state.summary.operations} operação(ões) registradas, sendo ${state.summary.transfers} transferência(s) e ${state.summary.payments} pagamento(s). Pergunte sobre saldo, transferências, pagamentos, segurança ou reinício.`
  }
  recordDemoEvent(req.user.id, 'demo_assistant_query', { length: message.length })
  persist()
  res.json({ answer, mode: 'demo-local-rules' })
})

app.post('/api/demo/reset', requireAuth, requireAdmin, (req, res) => {
  resetDemoEnvironment()
  recordDemoEvent(req.user.id, 'demo_environment_reset', { scope: 'demo_tables_only' })
  persist()
  res.json({ ok: true, message: 'Laboratório reiniciado. Cadastros e operações regulares foram preservados.', state: getDemoState() })
})

const clientDist = path.resolve(__dirname, '../dist')
if (fs.existsSync(clientDist)) {
  app.use(express.static(clientDist))
  app.get(/^(?!\/api).*/, (req, res) => res.sendFile(path.join(clientDist, 'index.html')))
}

app.use((error, req, res, next) => {
  if (res.headersSent) return next(error)
  console.error(error)
  res.status(500).json({ error: 'Ocorreu um erro interno. Tente novamente.' })
})

async function start() {
  if (isProduction && !process.env.JWT_SECRET) throw new Error('Defina JWT_SECRET antes de iniciar em produção.')
  const SQL = await initSqlJs({ locateFile: (file) => path.join(path.dirname(require.resolve('sql.js')), file) })
  const dataDir = path.dirname(databasePath)
  fs.mkdirSync(dataDir, { recursive: true })
  db = fs.existsSync(databasePath) ? new SQL.Database(new Uint8Array(fs.readFileSync(databasePath))) : new SQL.Database()
  db.run('PRAGMA foreign_keys = ON')
  seedDatabase()
  ensureDemoEnvironment()
  ensurePersonalFeatures()
  app.listen(port, () => {
    console.log(`Banco Rogue API disponível em http://localhost:${port}`)
    if (!process.env.JWT_SECRET) console.log('Aviso: configure JWT_SECRET antes de publicar o projeto.')
  })
}

start().catch((error) => {
  console.error('Falha ao iniciar o Banco Rogue:', error)
  process.exit(1)
})
