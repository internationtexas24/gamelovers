# Game Lovers Portal

A secure, modern-styled game hub with user authentication and an admin console. Administrators can manage users and curate the game catalog, including Ultraviolet-proxied titles.

## Features

- 🔐 Login required for everyone, including an automatically provisioned admin account.
- 🧑‍💼 Admin dashboard for adding/removing users, promoting admins, and rotating passwords.
- 🎮 Game library with launch pages that embed content directly or through an Ultraviolet proxy.
- 🛡️ CSRF protection, session-backed authentication, and hashed passwords.
- 🪄 Stylish glassmorphism-inspired UI built with EJS templates and vanilla CSS.

## Getting started

1. Install dependencies:

   ```bash
   npm install
   ```

2. Copy the example environment file and adjust values as needed:

   ```bash
   cp .env.example .env
   ```

   - `SESSION_SECRET` – unique string for session signing.
   - `ULTRAVIOLET_BASE_URL` – base URL for your Ultraviolet deployment (e.g. `https://my-uv.example.com/service/`).
   - `DEFAULT_ADMIN_USERNAME` / `DEFAULT_ADMIN_PASSWORD` – credentials created on first boot if the user is missing.

3. Start the server:

   ```bash
   npm start
   ```

4. Visit [http://localhost:3000](http://localhost:3000) and log in with the default admin credentials. Immediately create your own admin account and remove the default one for security.

## Managing games

When adding a game via the admin panel, provide the game URL and toggle **Use Ultraviolet proxy** if the link should be routed through Ultraviolet. The embed frame will then load the proxied URL so players stay inside the site experience.

## Database

A SQLite database is created at `data/app.db`. Session data is stored in `data/sessions.db`. These paths are ignored by Git.

## Scripts

- `npm start` – launch the production server.
- `npm run dev` – alias to `npm start` for platforms expecting a `dev` script.

## Security notes

- Passwords are stored using bcrypt hashes.
- CSRF protection is enforced globally; ensure each form includes the provided hidden token.
- Sessions expire after 24 hours of inactivity. Adjust in `server.js` if needed.

## License

MIT
