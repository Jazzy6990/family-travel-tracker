-- Run once against your database (default name: world)

CREATE TABLE IF NOT EXISTS countries (
  id           SERIAL PRIMARY KEY,
  country_code CHAR(2) NOT NULL UNIQUE,
  country_name VARCHAR(100) NOT NULL
);

CREATE TABLE IF NOT EXISTS users (
  id    SERIAL PRIMARY KEY,
  name  VARCHAR(15) UNIQUE NOT NULL,
  color VARCHAR(15) NOT NULL
);

-- One row per (family member, visited country). The UNIQUE constraint stops duplicates.
CREATE TABLE IF NOT EXISTS visited_countries (
  id           SERIAL PRIMARY KEY,
  country_code CHAR(2) NOT NULL REFERENCES countries(country_code),
  user_id      INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  UNIQUE (user_id, country_code)
);

-- Sample data
INSERT INTO users (name, color) VALUES ('Alex', 'teal'), ('Sam', 'powderblue')
ON CONFLICT (name) DO NOTHING;

-- Example query behind the home page: countries visited by one user
-- SELECT c.country_name
-- FROM visited_countries v
-- JOIN countries c ON c.country_code = v.country_code
-- WHERE v.user_id = 1;
