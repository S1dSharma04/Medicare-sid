import app from './app.js';

for (const key of ['DATABASE_URL', 'JWT_SECRET']) {
  if (!process.env[key]) {
    console.error(`Missing ${key}. Copy .env.example to .env and fill it in.`);
    process.exit(1);
  }
}

const port = process.env.PORT || 4000;

app.listen(port, () => {
  console.log(`api listening on http://localhost:${port}`);
});
