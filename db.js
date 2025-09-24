const path = require('path');
const sqlite3 = require('sqlite3').verbose();

const dbPath = path.join(__dirname, 'data', 'app.db');
const db = new sqlite3.Database(dbPath);

db.serialize(() => {
  db.run(
    `CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      is_admin INTEGER NOT NULL DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`
  );

  db.run(
    `CREATE TABLE IF NOT EXISTS games (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      url TEXT NOT NULL,
      is_ultraviolet INTEGER NOT NULL DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`
  );
});

const dbHelpers = {
  getUserByUsername(username) {
    return new Promise((resolve, reject) => {
      db.get(`SELECT * FROM users WHERE username = ?`, [username], (err, row) => {
        if (err) return reject(err);
        resolve(row);
      });
    });
  },

  getUserById(id) {
    return new Promise((resolve, reject) => {
      db.get(`SELECT * FROM users WHERE id = ?`, [id], (err, row) => {
        if (err) return reject(err);
        resolve(row);
      });
    });
  },

  listUsers() {
    return new Promise((resolve, reject) => {
      db.all(`SELECT id, username, is_admin, created_at FROM users ORDER BY username`, [], (err, rows) => {
        if (err) return reject(err);
        resolve(rows);
      });
    });
  },

  createUser({ username, passwordHash, isAdmin }) {
    return new Promise((resolve, reject) => {
      db.run(
        `INSERT INTO users (username, password_hash, is_admin) VALUES (?, ?, ?)` ,
        [username, passwordHash, isAdmin ? 1 : 0],
        function (err) {
          if (err) return reject(err);
          resolve(this.lastID);
        }
      );
    });
  },

  updateUserPassword(id, passwordHash) {
    return new Promise((resolve, reject) => {
      db.run(
        `UPDATE users SET password_hash = ? WHERE id = ?`,
        [passwordHash, id],
        function (err) {
          if (err) return reject(err);
          resolve(this.changes);
        }
      );
    });
  },

  updateUserRole(id, isAdmin) {
    return new Promise((resolve, reject) => {
      db.run(
        `UPDATE users SET is_admin = ? WHERE id = ?`,
        [isAdmin ? 1 : 0, id],
        function (err) {
          if (err) return reject(err);
          resolve(this.changes);
        }
      );
    });
  },

  deleteUser(id) {
    return new Promise((resolve, reject) => {
      db.run(`DELETE FROM users WHERE id = ?`, [id], function (err) {
        if (err) return reject(err);
        resolve(this.changes);
      });
    });
  },

  listGames() {
    return new Promise((resolve, reject) => {
      db.all(`SELECT * FROM games ORDER BY created_at DESC`, [], (err, rows) => {
        if (err) return reject(err);
        resolve(rows);
      });
    });
  },

  getGameById(id) {
    return new Promise((resolve, reject) => {
      db.get(`SELECT * FROM games WHERE id = ?`, [id], (err, row) => {
        if (err) return reject(err);
        resolve(row);
      });
    });
  },

  createGame({ title, url, isUltraviolet }) {
    return new Promise((resolve, reject) => {
      db.run(
        `INSERT INTO games (title, url, is_ultraviolet) VALUES (?, ?, ?)`,
        [title, url, isUltraviolet ? 1 : 0],
        function (err) {
          if (err) return reject(err);
          resolve(this.lastID);
        }
      );
    });
  },

  updateGame(id, { title, url, isUltraviolet }) {
    return new Promise((resolve, reject) => {
      db.run(
        `UPDATE games SET title = ?, url = ?, is_ultraviolet = ? WHERE id = ?`,
        [title, url, isUltraviolet ? 1 : 0, id],
        function (err) {
          if (err) return reject(err);
          resolve(this.changes);
        }
      );
    });
  },

  deleteGame(id) {
    return new Promise((resolve, reject) => {
      db.run(`DELETE FROM games WHERE id = ?`, [id], function (err) {
        if (err) return reject(err);
        resolve(this.changes);
      });
    });
  }
};

module.exports = {
  db,
  ...dbHelpers
};
