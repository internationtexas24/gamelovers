require('dotenv').config();

const path = require('path');
const express = require('express');
const session = require('express-session');
const SQLiteStore = require('connect-sqlite3')(session);
const methodOverride = require('method-override');
const csrf = require('csurf');
const bcrypt = require('bcrypt');
const morgan = require('morgan');

const {
  db,
  getUserByUsername,
  getUserById,
  listUsers,
  createUser,
  updateUserPassword,
  updateUserRole,
  deleteUser,
  listGames,
  getGameById,
  createGame,
  updateGame,
  deleteGame
} = require('./db');

const app = express();
const PORT = process.env.PORT || 3000;
const SESSION_SECRET = process.env.SESSION_SECRET || 'super-secret';
const UV_BASE_URL = process.env.ULTRAVIOLET_BASE_URL || '';

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

app.use(express.static(path.join(__dirname, 'public')));
app.use(express.urlencoded({ extended: true }));
app.use(methodOverride('_method'));
app.use(morgan('dev'));

app.use(
  session({
    store: new SQLiteStore({
      db: 'sessions.db',
      dir: path.join(__dirname, 'data')
    }),
    secret: SESSION_SECRET,
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      maxAge: 1000 * 60 * 60 * 24
    }
  })
);

app.use(csrf());

app.use((req, res, next) => {
  res.locals.currentUser = req.session.user;
  res.locals.csrfToken = req.csrfToken();
  res.locals.flash = req.session.flash || [];
  delete req.session.flash;
  next();
});

function addFlash(req, type, message) {
  if (!req.session.flash) {
    req.session.flash = [];
  }
  req.session.flash.push({ type, message });
}

function requireLogin(req, res, next) {
  if (!req.session.user) {
    return res.redirect('/login');
  }
  next();
}

function requireAdmin(req, res, next) {
  if (!req.session.user) {
    return res.redirect('/login');
  }
  if (!req.session.user.is_admin) {
    return res.status(403).render('errors/403');
  }
  next();
}

function buildUltravioletUrl(targetUrl) {
  if (!UV_BASE_URL) {
    return targetUrl;
  }
  const base = UV_BASE_URL.endsWith('/') ? UV_BASE_URL : `${UV_BASE_URL}/`;
  return `${base}${encodeURIComponent(targetUrl)}`;
}

app.get('/', (req, res) => {
  if (req.session.user) {
    return res.redirect('/games');
  }
  res.redirect('/login');
});

app.get('/login', (req, res) => {
  if (req.session.user) {
    return res.redirect('/games');
  }
  res.render('auth/login');
});

app.post('/login', async (req, res, next) => {
  try {
    const { username, password } = req.body;
    const user = await getUserByUsername(username.trim());
    if (!user) {
      addFlash(req, 'danger', 'Invalid username or password.');
      return res.redirect('/login');
    }
    const match = await bcrypt.compare(password, user.password_hash);
    if (!match) {
      addFlash(req, 'danger', 'Invalid username or password.');
      return res.redirect('/login');
    }
    req.session.user = {
      id: user.id,
      username: user.username,
      is_admin: Boolean(user.is_admin)
    };
    res.redirect('/games');
  } catch (error) {
    next(error);
  }
});

app.post('/logout', requireLogin, (req, res, next) => {
  req.session.destroy(err => {
    if (err) {
      return next(err);
    }
    res.redirect('/login');
  });
});

app.get('/games', requireLogin, async (req, res, next) => {
  try {
    const games = await listGames();
    res.render('games/index', { games });
  } catch (error) {
    next(error);
  }
});

app.get('/games/:id', requireLogin, async (req, res, next) => {
  try {
    const game = await getGameById(req.params.id);
    if (!game) {
      return res.status(404).render('errors/404');
    }
    const embedUrl = game.is_ultraviolet ? buildUltravioletUrl(game.url) : game.url;
    res.render('games/show', { game, embedUrl });
  } catch (error) {
    next(error);
  }
});

app.get('/embed/:id', requireLogin, async (req, res, next) => {
  try {
    const game = await getGameById(req.params.id);
    if (!game) {
      return res.status(404).render('errors/404');
    }
    const embedUrl = game.is_ultraviolet ? buildUltravioletUrl(game.url) : game.url;
    res.render('games/embed', { game, embedUrl });
  } catch (error) {
    next(error);
  }
});

app.get('/admin', requireAdmin, async (req, res, next) => {
  try {
    const [users, games] = await Promise.all([listUsers(), listGames()]);
    res.render('admin/index', { users, games });
  } catch (error) {
    next(error);
  }
});

app.get('/admin/users/new', requireAdmin, (req, res) => {
  res.render('admin/users/new');
});

app.post('/admin/users', requireAdmin, async (req, res, next) => {
  try {
    const { username, password, isAdmin } = req.body;
    if (!username || !password) {
      addFlash(req, 'danger', 'Username and password are required.');
      return res.redirect('/admin/users/new');
    }
    const existing = await getUserByUsername(username.trim());
    if (existing) {
      addFlash(req, 'danger', 'Username already exists.');
      return res.redirect('/admin/users/new');
    }
    const passwordHash = await bcrypt.hash(password, 10);
    await createUser({ username: username.trim(), passwordHash, isAdmin: Boolean(isAdmin) });
    addFlash(req, 'success', 'User created successfully.');
    res.redirect('/admin');
  } catch (error) {
    next(error);
  }
});

app.get('/admin/users/:id/edit', requireAdmin, async (req, res, next) => {
  try {
    const user = await getUserById(req.params.id);
    if (!user) {
      return res.status(404).render('errors/404');
    }
    res.render('admin/users/edit', { user });
  } catch (error) {
    next(error);
  }
});

app.post('/admin/users/:id', requireAdmin, async (req, res, next) => {
  try {
    const { password, isAdmin } = req.body;
    const user = await getUserById(req.params.id);
    if (!user) {
      return res.status(404).render('errors/404');
    }
    if (typeof isAdmin !== 'undefined') {
      await updateUserRole(user.id, isAdmin === 'on' || isAdmin === 'true');
    }
    if (password) {
      const passwordHash = await bcrypt.hash(password, 10);
      await updateUserPassword(user.id, passwordHash);
    }
    addFlash(req, 'success', 'User updated successfully.');
    res.redirect('/admin');
  } catch (error) {
    next(error);
  }
});

app.post('/admin/users/:id/delete', requireAdmin, async (req, res, next) => {
  try {
    const userId = Number(req.params.id);
    if (req.session.user.id === userId) {
      addFlash(req, 'danger', 'You cannot delete your own account while logged in.');
      return res.redirect('/admin');
    }
    await deleteUser(userId);
    addFlash(req, 'success', 'User deleted successfully.');
    res.redirect('/admin');
  } catch (error) {
    next(error);
  }
});

app.get('/admin/games/new', requireAdmin, (req, res) => {
  res.render('admin/games/new');
});

app.post('/admin/games', requireAdmin, async (req, res, next) => {
  try {
    const { title, url, isUltraviolet } = req.body;
    if (!title || !url) {
      addFlash(req, 'danger', 'Title and URL are required.');
      return res.redirect('/admin/games/new');
    }
    await createGame({ title: title.trim(), url: url.trim(), isUltraviolet: Boolean(isUltraviolet) });
    addFlash(req, 'success', 'Game added successfully.');
    res.redirect('/admin');
  } catch (error) {
    next(error);
  }
});

app.get('/admin/games/:id/edit', requireAdmin, async (req, res, next) => {
  try {
    const game = await getGameById(req.params.id);
    if (!game) {
      return res.status(404).render('errors/404');
    }
    res.render('admin/games/edit', { game });
  } catch (error) {
    next(error);
  }
});

app.post('/admin/games/:id', requireAdmin, async (req, res, next) => {
  try {
    const { title, url, isUltraviolet } = req.body;
    const game = await getGameById(req.params.id);
    if (!game) {
      return res.status(404).render('errors/404');
    }
    await updateGame(game.id, { title: title.trim(), url: url.trim(), isUltraviolet: Boolean(isUltraviolet) });
    addFlash(req, 'success', 'Game updated successfully.');
    res.redirect('/admin');
  } catch (error) {
    next(error);
  }
});

app.post('/admin/games/:id/delete', requireAdmin, async (req, res, next) => {
  try {
    await deleteGame(req.params.id);
    addFlash(req, 'success', 'Game removed successfully.');
    res.redirect('/admin');
  } catch (error) {
    next(error);
  }
});

app.use((err, req, res, next) => {
  console.error(err);
  if (err.code === 'EBADCSRFTOKEN') {
    return res.status(403).render('errors/csrf');
  }
  res.status(500).render('errors/500', { error: err });
});

async function ensureDefaultAdmin() {
  const username = (process.env.DEFAULT_ADMIN_USERNAME || 'admin').trim();
  const password = process.env.DEFAULT_ADMIN_PASSWORD || 'admin123';
  if (!username || !password) {
    console.warn('DEFAULT_ADMIN_USERNAME or DEFAULT_ADMIN_PASSWORD not set. Skipping default admin creation.');
    return;
  }
  const existing = await getUserByUsername(username);
  if (!existing) {
    const passwordHash = await bcrypt.hash(password, 10);
    await createUser({ username, passwordHash, isAdmin: true });
    console.log(`Default admin '${username}' created.`);
  }
}

ensureDefaultAdmin()
  .then(() => {
    app.listen(PORT, () => {
      console.log(`Server listening on http://localhost:${PORT}`);
    });
  })
  .catch(error => {
    console.error('Failed to ensure default admin user', error);
    process.exit(1);
  });

module.exports = app;
