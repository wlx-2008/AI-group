const fs = require('fs');
const path = require('path');

function write(relPath, lines) {
  const fullPath = path.join(__dirname, relPath);
  fs.mkdirSync(path.dirname(fullPath), { recursive: true });
  fs.writeFileSync(fullPath, lines.join('\n'), 'utf8');
  console.log('已创建 ' + relPath);
}

// 1. app.js
write('app.js', [
  "require('dotenv').config();",
  "const express = require('express');",
  "const cors = require('cors');",
  "const authRoutes = require('./routes/auth');",
  "const profileRoutes = require('./routes/profile');",
  "const sizeRoutes = require('./routes/size');",
  "const errorHandler = require('./middleware/errorHandler');",
  "",
  "const app = express();",
  "const PORT = process.env.PORT || 3000;",
  "",
  "app.use(cors());",
  "app.use(express.json());",
  "",
  "app.get('/api/health', (req, res) => {",
  "  res.json({ code: 0, message: 'ok', data: { status: 'up' } });",
  "});",
  "",
  "app.use('/api/auth', authRoutes);",
  "app.use('/api/profile', profileRoutes);",
  "app.use('/api/size', sizeRoutes);",
  "",
  "app.use((req, res) => {",
  "  res.status(404).json({ code: 404, message: '接口不存在', data: null });",
  "});",
  "",
  "app.use(errorHandler);",
  "",
  "app.listen(PORT, () => {",
  "  console.log('server running on http://localhost:' + PORT);",
  "});"
]);

// 2. config/db.js
write('config/db.js', [
  "const mysql = require('mysql2/promise');",
  "",
  "const pool = mysql.createPool({",
  "  host: process.env.DB_HOST,",
  "  port: Number(process.env.DB_PORT),",
  "  user: process.env.DB_USER,",
  "  password: process.env.DB_PASS,",
  "  database: process.env.DB_NAME,",
  "  waitForConnections: true,",
  "  connectionLimit: 10,",
  "  queueLimit: 0",
  "});",
  "",
  "module.exports = pool;"
]);

// 3. utils/response.js
write('utils/response.js', [
  "function success(res, data = null, message = 'success') {",
  "  return res.json({ code: 0, message, data });",
  "}",
  "",
  "function fail(res, message = 'fail', code = 400) {",
  "  return res.status(code).json({ code, message, data: null });",
  "}",
  "",
  "module.exports = { success, fail };"
]);

// 4. middleware/auth.js
write('middleware/auth.js', [
  "const jwt = require('jsonwebtoken');",
  "const { fail } = require('../utils/response');",
  "",
  "module.exports = function auth(req, res, next) {",
  "  const header = req.headers.authorization || '';",
  "  const token = header.startsWith('Bearer ') ? header.slice(7) : '';",
  "  if (!token) {",
  "    return fail(res, '未登录', 401);",
  "  }",
  "  try {",
  "    req.user = jwt.verify(token, process.env.JWT_SECRET);",
  "    next();",
  "  } catch (e) {",
  "    return fail(res, '登录已失效', 401);",
  "  }",
  "};"
]);

// 5. middleware/errorHandler.js
write('middleware/errorHandler.js', [
  "module.exports = function errorHandler(err, req, res, next) {",
  "  console.error(err);",
  "  res.status(500).json({",
  "    code: 500,",
  "    message: err.message || '服务器内部错误',",
  "    data: null",
  "  });",
  "};"
]);

// 6. routes/auth.js
write('routes/auth.js', [
  "const express = require('express');",
  "const router = express.Router();",
  "const authService = require('../services/authService');",
  "const { success, fail } = require('../utils/response');",
  "",
  "router.post('/register', async (req, res, next) => {",
  "  try {",
  "    const { username, password } = req.body;",
  "    if (!username || !password) {",
  "      return fail(res, '用户名和密码不能为空');",
  "    }",
  "    const user = await authService.register(username, password);",
  "    return success(res, user, '注册成功');",
  "  } catch (e) {",
  "    next(e);",
  "  }",
  "});",
  "",
  "router.post('/login', async (req, res, next) => {",
  "  try {",
  "    const { username, password } = req.body;",
  "    const result = await authService.login(username, password);",
  "    return success(res, result, '登录成功');",
  "  } catch (e) {",
  "    next(e);",
  "  }",
  "});",
  "",
  "module.exports = router;"
]);

// 7. routes/profile.js
write('routes/profile.js', [
  "const express = require('express');",
  "const router = express.Router();",
  "const auth = require('../middleware/auth');",
  "const profileService = require('../services/profileService');",
  "const { success } = require('../utils/response');",
  "",
  "router.get('/', auth, async (req, res, next) => {",
  "  try {",
  "    const profile = await profileService.getByUserId(req.user.id);",
  "    return success(res, profile);",
  "  } catch (e) {",
  "    next(e);",
  "  }",
  "});",
  "",
  "router.put('/', auth, async (req, res, next) => {",
  "  try {",
  "    const profile = await profileService.upsert(req.user.id, req.body);",
  "    return success(res, profile, '保存成功');",
  "  } catch (e) {",
  "    next(e);",
  "  }",
  "});",
  "",
  "module.exports = router;"
]);

// 8. routes/size.js
write('routes/size.js', [
  "const express = require('express');",
  "const router = express.Router();",
  "const auth = require('../middleware/auth');",
  "const sizeEngine = require('../services/sizeEngine');",
  "const { success } = require('../utils/response');",
  "",
  "router.post('/calculate', auth, async (req, res, next) => {",
  "  try {",
  "    const result = sizeEngine.calculate(req.body);",
  "    return success(res, result);",
  "  } catch (e) {",
  "    next(e);",
  "  }",
  "});",
  "",
  "module.exports = router;"
]);

// 9. services/authService.js
write('services/authService.js', [
  "const bcrypt = require('bcryptjs');",
  "const jwt = require('jsonwebtoken');",
  "const userModel = require('../models/user');",
  "",
  "async function register(username, password) {",
  "  const exist = await userModel.findByUsername(username);",
  "  if (exist) {",
  "    throw new Error('用户名已存在');",
  "  }",
  "  const hash = await bcrypt.hash(password, 10);",
  "  const id = await userModel.create(username, hash);",
  "  return { id, username };",
  "}",
  "",
  "async function login(username, password) {",
  "  const user = await userModel.findByUsername(username);",
  "  if (!user) {",
  "    throw new Error('用户名或密码错误');",
  "  }",
  "  const ok = await bcrypt.compare(password, user.password);",
  "  if (!ok) {",
  "    throw new Error('用户名或密码错误');",
  "  }",
  "  const token = jwt.sign(",
  "    { id: user.id, username: user.username },",
  "    process.env.JWT_SECRET,",
  "    { expiresIn: '7d' }",
  "  );",
  "  return { token, user: { id: user.id, username: user.username } };",
  "}",
  "",
  "module.exports = { register, login };"
]);

// 10. services/profileService.js
write('services/profileService.js', [
  "const profileModel = require('../models/profile');",
  "",
  "async function getByUserId(userId) {",
  "  return profileModel.findByUserId(userId);",
  "}",
  "",
  "async function upsert(userId, data) {",
  "  const existing = await profileModel.findByUserId(userId);",
  "  if (existing) {",
  "    await profileModel.update(userId, data);",
  "  } else {",
  "    await profileModel.create(userId, data);",
  "  }",
  "  return profileModel.findByUserId(userId);",
  "}",
  "",
  "module.exports = { getByUserId, upsert };"
]);

// 11. services/sizeEngine.js
write('services/sizeEngine.js', [
  "function calculate(input) {",
  "  const height = Number(input.height) || 0;",
  "  const weight = Number(input.weight) || 0;",
  "  let size = 'M';",
  "  if (height >= 180 || weight >= 85) size = 'XL';",
  "  else if (height >= 170 || weight >= 70) size = 'L';",
  "  else if (height >= 160 || weight >= 55) size = 'M';",
  "  else size = 'S';",
  "  return { size, height, weight };",
  "}",
  "",
  "module.exports = { calculate };"
]);

// 12. models/user.js
write('models/user.js', [
  "const pool = require('../config/db');",
  "",
  "async function findByUsername(username) {",
  "  const [rows] = await pool.query(",
  "    'SELECT id, username, password FROM users WHERE username = ? LIMIT 1',",
  "    [username]",
  "  );",
  "  return rows[0] || null;",
  "}",
  "",
  "async function create(username, passwordHash) {",
  "  const [result] = await pool.query(",
  "    'INSERT INTO users (username, password) VALUES (?, ?)',",
  "    [username, passwordHash]",
  "  );",
  "  return result.insertId;",
  "}",
  "",
  "module.exports = { findByUsername, create };"
]);

// 13. models/profile.js
write('models/profile.js', [
  "const pool = require('../config/db');",
  "",
  "async function findByUserId(userId) {",
  "  const [rows] = await pool.query(",
  "    'SELECT id, user_id, nickname, height, weight FROM profiles WHERE user_id = ? LIMIT 1',",
  "    [userId]",
  "  );",
  "  return rows[0] || null;",
  "}",
  "",
  "async function create(userId, data) {",
  "  const nickname = data.nickname || '';",
  "  const height = Number(data.height) || null;",
  "  const weight = Number(data.weight) || null;",
  "  await pool.query(",
  "    'INSERT INTO profiles (user_id, nickname, height, weight) VALUES (?, ?, ?, ?)',",
  "    [userId, nickname, height, weight]",
  "  );",
  "}",
  "",
  "async function update(userId, data) {",
  "  const nickname = data.nickname || '';",
  "  const height = Number(data.height) || null;",
  "  const weight = Number(data.weight) || null;",
  "  await pool.query(",
  "    'UPDATE profiles SET nickname = ?, height = ?, weight = ? WHERE user_id = ?',",
  "    [nickname, height, weight, userId]",
  "  );",
  "}",
  "",
  "module.exports = { findByUserId, create, update };"
]);

// 14. sql/init.sql
write('sql/init.sql', [
  "CREATE TABLE IF NOT EXISTS users (",
  "  id INT PRIMARY KEY AUTO_INCREMENT,",
  "  username VARCHAR(50) NOT NULL UNIQUE,",
  "  password VARCHAR(100) NOT NULL,",
  "  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,",
  "  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP",
  ") ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;",
  "",
  "CREATE TABLE IF NOT EXISTS profiles (",
  "  id INT PRIMARY KEY AUTO_INCREMENT,",
  "  user_id INT NOT NULL UNIQUE,",
  "  nickname VARCHAR(50) DEFAULT '',",
  "  height INT DEFAULT NULL,",
  "  weight INT DEFAULT NULL,",
  "  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,",
  "  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,",
  "  CONSTRAINT fk_profiles_user FOREIGN KEY (user_id) REFERENCES users(id)",
  ") ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;"
]);

console.log('共生成 14 个文件');