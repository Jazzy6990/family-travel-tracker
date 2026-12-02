import "dotenv/config";
import express from "express";
import bodyParser from "body-parser";
import pg from "pg";

const app = express();
const port = process.env.PORT || 3000;

// Database settings come from the .env file (never hard-code passwords)
const db = new pg.Pool({
  user: process.env.DB_USER,
  host: process.env.DB_HOST || "localhost",
  database: process.env.DB_NAME || "world",
  password: process.env.DB_PASSWORD,
  port: Number(process.env.DB_PORT) || 5432,
});

app.set("view engine", "ejs");
app.use(bodyParser.urlencoded({ extended: true }));
app.use(express.static("public"));

const ALLOWED_COLORS = new Set([
  "red", "green", "yellow", "olive", "orange",
  "indigo", "blue", "violet", "purple", "pink",
]);

// Shared by all visitors: fine for a local demo, not for a real multi-user app.
let currentUserId = 1;

// Express 4 does not catch errors from async handlers, so wrap them.
const wrap = (fn) => (req, res, next) => fn(req, res, next).catch(next);

async function getUsers() {
  const result = await db.query("SELECT id, name, color FROM users ORDER BY id");
  return result.rows;
}

async function getVisitedCodes(userId) {
  const result = await db.query(
    "SELECT country_code FROM visited_countries WHERE user_id = $1 ORDER BY country_code",
    [userId]
  );
  return result.rows.map((row) => row.country_code);
}

async function renderHome(res, error) {
  const users = await getUsers();
  if (users.length === 0) {
    return res.render("new.ejs", { error: "Create the first family member to get started." });
  }
  const currentUser = users.find((u) => u.id === currentUserId) ?? users[0];
  currentUserId = currentUser.id;

  const countries = await getVisitedCodes(currentUser.id);
  res.render("index.ejs", {
    countries,
    total: countries.length,
    users,
    color: currentUser.color,
    error,
  });
}

app.get("/", wrap(async (req, res) => renderHome(res)));

app.post("/add", wrap(async (req, res) => {
  const input = (req.body.country || "").trim().toLowerCase();
  if (!input) return renderHome(res, "Please enter a country name");

  // Escape LIKE wildcards so "%" or "_" typed by the user are treated as plain text.
  const pattern = input.replace(/[\\%_]/g, "\\$&");

  // Best match first: exact name, then shortest name containing the text.
  const found = await db.query(
    `SELECT country_code FROM countries
     WHERE LOWER(country_name) LIKE '%' || $1 || '%'
     ORDER BY (LOWER(country_name) = $2) DESC, LENGTH(country_name)
     LIMIT 1`,
    [pattern, input]
  );
  if (found.rows.length === 0) return renderHome(res, "Country not found, try again");

  // UNIQUE (user_id, country_code) makes duplicates a no-op instead of a crash.
  const inserted = await db.query(
    `INSERT INTO visited_countries (country_code, user_id) VALUES ($1, $2)
     ON CONFLICT (user_id, country_code) DO NOTHING
     RETURNING id`,
    [found.rows[0].country_code, currentUserId]
  );
  if (inserted.rows.length === 0) return renderHome(res, "Country already added");
  res.redirect("/");
}));

app.post("/user", wrap(async (req, res) => {
  if (req.body.add === "new") return res.render("new.ejs");
  const id = Number.parseInt(req.body.user, 10);
  if (Number.isInteger(id)) currentUserId = id;
  res.redirect("/");
}));

app.post("/new", wrap(async (req, res) => {
  const name = (req.body.name || "").trim();
  const color = req.body.color;

  if (!name || name.length > 15) {
    return res.status(400).render("new.ejs", { error: "Enter a name (1-15 characters)." });
  }
  if (!ALLOWED_COLORS.has(color)) {
    return res.status(400).render("new.ejs", { error: "Please pick a color." });
  }

  try {
    const result = await db.query(
      "INSERT INTO users (name, color) VALUES ($1, $2) RETURNING id",
      [name, color]
    );
    currentUserId = result.rows[0].id;
    res.redirect("/");
  } catch (err) {
    if (err.code === "23505") {  // unique violation on users.name
      return res.status(400).render("new.ejs", { error: "That name is already taken." });
    }
    throw err;
  }
}));

app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).send("Something went wrong. Check the server logs.");
});

try {
  await db.query("SELECT 1");
} catch (err) {
  console.error("Cannot connect to PostgreSQL. Check your .env settings:", err.message);
  process.exit(1);
}

app.listen(port, () => {
  console.log(`Server running on http://localhost:${port}`);
});
