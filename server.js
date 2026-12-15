const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { DatabaseSync } = require('node:sqlite');
const { CARS, GUEST_PRESETS, UPGRADES, RIMS, TYRES } = require('./data/cars');

const PORT = process.env.PORT || 3000;
const DB_PATH = path.join(__dirname, 'database.sqlite');
const PUBLIC_DIR = path.join(__dirname, 'public');

const db = new DatabaseSync(DB_PATH);

db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    currency INTEGER NOT NULL DEFAULT 2000,
    level INTEGER NOT NULL DEFAULT 1,
    xp INTEGER NOT NULL DEFAULT 0,
    pending_rewards INTEGER NOT NULL DEFAULT 0,
    points INTEGER NOT NULL DEFAULT 0,
    wins INTEGER NOT NULL DEFAULT 0,
    losses INTEGER NOT NULL DEFAULT 0,
    current_streak INTEGER NOT NULL DEFAULT 0,
    best_streak INTEGER NOT NULL DEFAULT 0,
    active_car_id TEXT NOT NULL DEFAULT 'civic-type-r',
    gear_mode TEXT NOT NULL DEFAULT 'automatic'
  );

  CREATE TABLE IF NOT EXISTS user_cars (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    car_id TEXT NOT NULL,
    turbo INTEGER NOT NULL DEFAULT 0,
    supercharger INTEGER NOT NULL DEFAULT 0,
    nitro INTEGER NOT NULL DEFAULT 0,
    bodykit INTEGER NOT NULL DEFAULT 0,
    rims TEXT NOT NULL DEFAULT 'stock',
    tyres TEXT NOT NULL DEFAULT 'street',
    color TEXT,
    crown INTEGER NOT NULL DEFAULT 0,
    UNIQUE(user_id, car_id)
  );

  CREATE TABLE IF NOT EXISTS sessions (
    token TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL,
    created_at INTEGER NOT NULL
  );
`);

try {
  db.exec('ALTER TABLE user_cars ADD COLUMN crown INTEGER NOT NULL DEFAULT 0;');
} catch {}

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

function verifyPassword(password, stored) {
  const [salt, hash] = stored.split(':');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return crypto.timingSafeEqual(Buffer.from(hash, 'hex'), Buffer.from(derived, 'hex'));
}

function getSessionUser(req) {
  const auth = req.headers['authorization'] || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7) : null;
  if (!token) return null;
  const session = db.prepare('SELECT user_id FROM sessions WHERE token = ?').get(token);
  if (!session) return null;
  const user = db.prepare('SELECT id, username, currency, level, xp, pending_rewards, points, wins, losses, current_streak, best_streak, active_car_id, gear_mode FROM users WHERE id = ?').get(session.user_id);
  if (!user) return null;
  const cars = db.prepare('SELECT car_id, turbo, supercharger, nitro, bodykit, rims, tyres, color, crown FROM user_cars WHERE user_id = ?').all(user.id);
  return { user, cars, token };
}

function sendJson(res, status, data) {
  res.writeHead(status, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(data));
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', chunk => {
      body += chunk;
      if (body.length > 1e6) reject(new Error('Payload too large'));
    });
    req.on('end', () => {
      try {
        resolve(body ? JSON.parse(body) : {});
      } catch {
        reject(new Error('Invalid JSON'));
      }
    });
  });
}

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml'
};

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);
  const pathname = url.pathname;

  try {
    if (pathname === '/api/catalog' && req.method === 'GET') {
      return sendJson(res, 200, { CARS, GUEST_PRESETS, UPGRADES, RIMS, TYRES });
    }

    if (pathname === '/api/auth/register' && req.method === 'POST') {
      const { username, password } = await readBody(req);
      if (!username || !password || username.trim().length < 2 || password.length < 3) {
        return sendJson(res, 400, { error: 'Username (min 2 chars) and password (min 3 chars) required.' });
      }
      const cleanName = username.trim();
      const existing = db.prepare('SELECT id FROM users WHERE username = ?').get(cleanName);
      if (existing) {
        return sendJson(res, 409, { error: 'Username already taken.' });
      }
      const pwHash = hashPassword(password);
      const info = db.prepare('INSERT INTO users (username, password_hash, currency, active_car_id) VALUES (?, ?, 2000, ?)').run(cleanName, pwHash, 'civic-type-r');
      const userId = info.lastInsertRowid;
      db.prepare('INSERT INTO user_cars (user_id, car_id) VALUES (?, ?)').run(userId, 'civic-type-r');
      const token = crypto.randomBytes(24).toString('hex');
      db.prepare('INSERT INTO sessions (token, user_id, created_at) VALUES (?, ?, ?)').run(token, userId, Date.now());
      const user = db.prepare('SELECT id, username, currency, level, xp, pending_rewards, points, wins, losses, current_streak, best_streak, active_car_id, gear_mode FROM users WHERE id = ?').get(userId);
      const cars = db.prepare('SELECT car_id, turbo, supercharger, nitro, bodykit, rims, tyres, color, crown FROM user_cars WHERE user_id = ?').all(userId);
      return sendJson(res, 201, { token, user, cars });
    }

    if (pathname === '/api/auth/login' && req.method === 'POST') {
      const { username, password } = await readBody(req);
      if (!username || !password) {
        return sendJson(res, 400, { error: 'Username and password required.' });
      }
      const row = db.prepare('SELECT * FROM users WHERE username = ?').get(username.trim());
      if (!row || !verifyPassword(password, row.password_hash)) {
        return sendJson(res, 401, { error: 'Invalid username or password.' });
      }
      const token = crypto.randomBytes(24).toString('hex');
      db.prepare('INSERT INTO sessions (token, user_id, created_at) VALUES (?, ?, ?)').run(token, row.id, Date.now());
      const { password_hash, ...user } = row;
      const cars = db.prepare('SELECT car_id, turbo, supercharger, nitro, bodykit, rims, tyres, color, crown FROM user_cars WHERE user_id = ?').all(row.id);
      return sendJson(res, 200, { token, user, cars });
    }

    if (pathname === '/api/auth/logout' && req.method === 'POST') {
      const auth = getSessionUser(req);
      if (auth) {
        db.prepare('DELETE FROM sessions WHERE token = ?').run(auth.token);
      }
      return sendJson(res, 200, { ok: true });
    }

    if (pathname === '/api/me' && req.method === 'GET') {
      const auth = getSessionUser(req);
      if (!auth) return sendJson(res, 401, { error: 'Not authenticated' });
      return sendJson(res, 200, { user: auth.user, cars: auth.cars });
    }

    if (pathname === '/api/garage/select' && req.method === 'POST') {
      const auth = getSessionUser(req);
      if (!auth) return sendJson(res, 401, { error: 'Not authenticated' });
      const { carId, gearMode } = await readBody(req);
      if (carId) {
        const owned = auth.cars.find(c => c.car_id === carId);
        if (!owned) return sendJson(res, 403, { error: 'You do not own this car.' });
        db.prepare('UPDATE users SET active_car_id = ? WHERE id = ?').run(carId, auth.user.id);
      }
      if (gearMode && ['realistic', 'automatic', 'manual'].includes(gearMode)) {
        const targetCarId = carId || auth.user.active_car_id;
        const carSpec = CARS.find(c => c.id === targetCarId);
        if (gearMode === 'manual' && carSpec && carSpec.transmission !== 'manual') {
          return sendJson(res, 400, { error: 'Manual mode is only available for manual transmission cars.' });
        }
        db.prepare('UPDATE users SET gear_mode = ? WHERE id = ?').run(gearMode, auth.user.id);
      }
      const updated = getSessionUser(req);
      return sendJson(res, 200, { user: updated.user, cars: updated.cars });
    }

    if (pathname === '/api/garage/remove' && req.method === 'POST') {
      const auth = getSessionUser(req);
      if (!auth) return sendJson(res, 401, { error: 'Not authenticated' });
      const { carId, type } = await readBody(req);
      const owned = auth.cars.find(c => c.car_id === carId);
      if (!owned) return sendJson(res, 404, { error: 'Car not found in your garage.' });

      if (['turbo', 'supercharger', 'nitro', 'bodykit'].includes(type)) {
        if (!owned[type]) return sendJson(res, 400, { error: `${UPGRADES[type].name} is not installed.` });
        const refund = Math.round(UPGRADES[type].price * 0.5);
        db.prepare('UPDATE users SET currency = currency + ? WHERE id = ?').run(refund, auth.user.id);
        db.prepare(`UPDATE user_cars SET ${type} = 0 WHERE user_id = ? AND car_id = ?`).run(auth.user.id, carId);
      } else if (type === 'color') {
        db.prepare('UPDATE user_cars SET color = NULL WHERE user_id = ? AND car_id = ?').run(auth.user.id, carId);
      } else {
        return sendJson(res, 400, { error: 'Cannot remove this modification.' });
      }

      const updated = getSessionUser(req);
      return sendJson(res, 200, { user: updated.user, cars: updated.cars });
    }

    if (pathname === '/api/garage/upgrade' && req.method === 'POST') {
      const auth = getSessionUser(req);
      if (!auth) return sendJson(res, 401, { error: 'Not authenticated' });
      const { carId, type, value } = await readBody(req);
      const owned = auth.cars.find(c => c.car_id === carId);
      const carSpec = CARS.find(c => c.id === carId);
      if (!owned || !carSpec) return sendJson(res, 404, { error: 'Car not found in your garage.' });

      let cost = 0;
      if (['turbo', 'supercharger', 'nitro', 'bodykit'].includes(type)) {
        if (owned[type]) return sendJson(res, 400, { error: `${UPGRADES[type].name} is already installed.` });
        if (type === 'nitro' && carSpec.transmission !== 'automatic') {
          return sendJson(res, 400, { error: 'Nitro is exclusively for automatic vehicles only.' });
        }
        if (type === 'bodykit' && !carSpec.hasBodykit) {
          return sendJson(res, 400, { error: 'This car model does not support a bodykit.' });
        }
        cost = UPGRADES[type].price;
        if (auth.user.currency < cost) return sendJson(res, 400, { error: 'Insufficient currency.' });
        db.prepare('UPDATE users SET currency = currency - ? WHERE id = ?').run(cost, auth.user.id);
        db.prepare(`UPDATE user_cars SET ${type} = 1 WHERE user_id = ? AND car_id = ?`).run(auth.user.id, carId);
      } else if (type === 'rims') {
        const rim = RIMS.find(r => r.id === value);
        if (!rim) return sendJson(res, 400, { error: 'Invalid rims.' });
        cost = rim.price;
        if (auth.user.currency < cost) return sendJson(res, 400, { error: 'Insufficient currency.' });
        db.prepare('UPDATE users SET currency = currency - ? WHERE id = ?').run(cost, auth.user.id);
        db.prepare('UPDATE user_cars SET rims = ? WHERE user_id = ? AND car_id = ?').run(rim.id, auth.user.id, carId);
      } else if (type === 'tyres') {
        const tyre = TYRES.find(t => t.id === value);
        if (!tyre) return sendJson(res, 400, { error: 'Invalid tyres.' });
        cost = tyre.price;
        if (auth.user.currency < cost) return sendJson(res, 400, { error: 'Insufficient currency.' });
        db.prepare('UPDATE users SET currency = currency - ? WHERE id = ?').run(cost, auth.user.id);
        db.prepare('UPDATE user_cars SET tyres = ? WHERE user_id = ? AND car_id = ?').run(tyre.id, auth.user.id, carId);
      } else if (type === 'color') {
        db.prepare('UPDATE user_cars SET color = ? WHERE user_id = ? AND car_id = ?').run(String(value).slice(0, 20), auth.user.id, carId);
      } else if (type === 'crown') {
        if (carId !== 'perodua-myvi') return sendJson(res, 400, { error: 'Crown is exclusive to the Perodua Myvi.' });
        db.prepare('UPDATE user_cars SET crown = ? WHERE user_id = ? AND car_id = ?').run(value ? 1 : 0, auth.user.id, carId);
      } else {
        return sendJson(res, 400, { error: 'Unknown upgrade type.' });
      }

      const updated = getSessionUser(req);
      return sendJson(res, 200, { user: updated.user, cars: updated.cars });
    }

    if (pathname === '/api/garage/remove' && req.method === 'POST') {
      const auth = getSessionUser(req);
      if (!auth) return sendJson(res, 401, { error: 'Not authenticated' });
      const { carId, type } = await readBody(req);
      const owned = auth.cars.find(c => c.car_id === carId);
      if (!owned) return sendJson(res, 404, { error: 'Car not found in your garage.' });

      if (['turbo', 'supercharger', 'nitro', 'bodykit'].includes(type)) {
        if (!owned[type]) return sendJson(res, 400, { error: `${UPGRADES[type].name} is not installed.` });
        const refund = Math.round(UPGRADES[type].price * 0.5);
        db.prepare('UPDATE users SET currency = currency + ? WHERE id = ?').run(refund, auth.user.id);
        db.prepare(`UPDATE user_cars SET ${type} = 0 WHERE user_id = ? AND car_id = ?`).run(auth.user.id, carId);
      } else if (type === 'color') {
        db.prepare('UPDATE user_cars SET color = NULL WHERE user_id = ? AND car_id = ?').run(auth.user.id, carId);
      } else {
        return sendJson(res, 400, { error: 'Cannot remove this modification.' });
      }

      const updated = getSessionUser(req);
      return sendJson(res, 200, { user: updated.user, cars: updated.cars });
    }

    if (pathname === '/api/dealership/buy' && req.method === 'POST') {
      const auth = getSessionUser(req);
      if (!auth) return sendJson(res, 401, { error: 'Not authenticated' });
      const { carId } = await readBody(req);
      const carSpec = CARS.find(c => c.id === carId);
      if (!carSpec) return sendJson(res, 404, { error: 'Car not found.' });
      if (auth.cars.some(c => c.car_id === carId)) {
        return sendJson(res, 400, { error: 'You already own this car.' });
      }
      if (auth.user.currency < carSpec.price) {
        return sendJson(res, 400, { error: 'Insufficient currency.' });
      }
      db.prepare('UPDATE users SET currency = currency - ? WHERE id = ?').run(carSpec.price, auth.user.id);
      db.prepare('INSERT INTO user_cars (user_id, car_id) VALUES (?, ?)').run(auth.user.id, carId);
      const updated = getSessionUser(req);
      return sendJson(res, 200, { user: updated.user, cars: updated.cars });
    }

    if (pathname === '/api/garage/remove' && req.method === 'POST') {
      const auth = getSessionUser(req);
      if (!auth) return sendJson(res, 401, { error: 'Not authenticated' });
      const { carId, type } = await readBody(req);
      const owned = auth.cars.find(c => c.car_id === carId);
      if (!owned) return sendJson(res, 404, { error: 'Car not found in your garage.' });

      if (['turbo', 'supercharger', 'nitro', 'bodykit'].includes(type)) {
        if (!owned[type]) return sendJson(res, 400, { error: `${UPGRADES[type].name} is not installed.` });
        const refund = Math.round(UPGRADES[type].price * 0.5);
        db.prepare('UPDATE users SET currency = currency + ? WHERE id = ?').run(refund, auth.user.id);
        db.prepare(`UPDATE user_cars SET ${type} = 0 WHERE user_id = ? AND car_id = ?`).run(auth.user.id, carId);
      } else if (type === 'color') {
        db.prepare('UPDATE user_cars SET color = NULL WHERE user_id = ? AND car_id = ?').run(auth.user.id, carId);
      } else {
        return sendJson(res, 400, { error: 'Cannot remove this modification.' });
      }

      const updated = getSessionUser(req);
      return sendJson(res, 200, { user: updated.user, cars: updated.cars });
    }

    if (pathname === '/api/race/result' && req.method === 'POST') {
      const auth = getSessionUser(req);
      if (!auth) return sendJson(res, 401, { error: 'Not authenticated' });
      const { won, tie } = await readBody(req);
      const ptsEarned = tie ? 50 : (won ? 150 : 50);
      const cashEarned = tie ? 150 : (won ? 400 : 150);
      const xpEarned = tie ? 50 : (won ? 120 : 50);

      let { level, xp, pending_rewards, current_streak, best_streak, wins, losses } = auth.user;
      xp += xpEarned;
      const xpNeeded = level * 200;
      let leveledUp = false;
      while (xp >= level * 200) {
        xp -= level * 200;
        level += 1;
        pending_rewards += 1;
        leveledUp = true;
      }

      if (!tie) {
        if (won) {
          wins += 1;
          current_streak += 1;
          if (current_streak > best_streak) best_streak = current_streak;
        } else {
          losses += 1;
          current_streak = 0;
        }
      }

      db.prepare(`
        UPDATE users
        SET points = points + ?, currency = currency + ?, xp = ?, level = ?, pending_rewards = ?, wins = ?, losses = ?, current_streak = ?, best_streak = ?
        WHERE id = ?
      `).run(ptsEarned, cashEarned, xp, level, pending_rewards, wins, losses, current_streak, best_streak, auth.user.id);

      const updated = getSessionUser(req);
      return sendJson(res, 200, {
        user: updated.user,
        cars: updated.cars,
        reward: { ptsEarned, cashEarned, xpEarned, leveledUp }
      });
    }

    if (pathname === '/api/level/redeem' && req.method === 'POST') {
      const auth = getSessionUser(req);
      if (!auth) return sendJson(res, 401, { error: 'Not authenticated' });
      if (auth.user.pending_rewards <= 0) {
        return sendJson(res, 400, { error: 'No pending level-up rewards.' });
      }
      const { choice } = await readBody(req);
      let message = '';

      if (choice === 'car_crate') {
        const ownedIds = new Set(auth.cars.map(c => c.car_id));
        const unowned = CARS.filter(c => !ownedIds.has(c.id));
        if (unowned.length > 0) {
          const picked = unowned[Math.floor(Math.random() * unowned.length)];
          db.prepare('INSERT INTO user_cars (user_id, car_id) VALUES (?, ?)').run(auth.user.id, picked.id);
          message = `Car Crate opened! You unlocked: ${picked.name}!`;
        } else {
          db.prepare('UPDATE users SET currency = currency + 1800 WHERE id = ?').run(auth.user.id);
          message = 'You already own all cars! Received $1,800 instead.';
        }
      } else if (choice === 'parts_crate') {
        const activeCar = auth.cars.find(c => c.car_id === auth.user.active_car_id) || auth.cars[0];
        const spec = CARS.find(c => c.id === activeCar.car_id);
        const available = [];
        if (!activeCar.turbo) available.push('turbo');
        if (!activeCar.supercharger) available.push('supercharger');
        if (!activeCar.nitro && spec.transmission === 'automatic') available.push('nitro');
        if (!activeCar.bodykit && spec.hasBodykit) available.push('bodykit');

        if (available.length > 0) {
          const picked = available[Math.floor(Math.random() * available.length)];
          db.prepare(`UPDATE user_cars SET ${picked} = 1 WHERE user_id = ? AND car_id = ?`).run(auth.user.id, activeCar.car_id);
          message = `Car Parts Crate opened! Installed ${UPGRADES[picked].name} on your ${spec.name}!`;
        } else {
          db.prepare('UPDATE users SET currency = currency + 1200 WHERE id = ?').run(auth.user.id);
          message = 'Your active car is maxed out! Received $1,200 instead.';
        }
      } else if (choice === 'currency') {
        db.prepare('UPDATE users SET currency = currency + 1500 WHERE id = ?').run(auth.user.id);
        message = 'Redeemed Extra Currency: +$1,500!';
      } else {
        return sendJson(res, 400, { error: 'Invalid reward choice.' });
      }

      db.prepare('UPDATE users SET pending_rewards = pending_rewards - 1 WHERE id = ?').run(auth.user.id);
      const updated = getSessionUser(req);
      return sendJson(res, 200, { user: updated.user, cars: updated.cars, message });
    }

    // Serve static files from public/
    let filePath = path.join(PUBLIC_DIR, pathname === '/' ? 'index.html' : pathname);
    if (!filePath.startsWith(PUBLIC_DIR)) {
      res.writeHead(403);
      return res.end('Forbidden');
    }
    if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
      filePath = path.join(PUBLIC_DIR, 'index.html');
    }
    const ext = path.extname(filePath);
    res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
    fs.createReadStream(filePath).pipe(res);
  } catch (err) {
    console.error(err);
    sendJson(res, 500, { error: 'Internal server error' });
  }
});

server.listen(PORT, () => {
  console.log(`Apex 1v1 Racing server running at http://localhost:${PORT}`);
});
