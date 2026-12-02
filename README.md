# Family Travel Tracker

A small multi-user web app where each family member tracks the countries they have visited. Visited countries are highlighted on a world map in that person's colour. Built with **Node.js, Express, EJS and PostgreSQL**.

![Family Travel Tracker](screenshot.png)

> **Origin:** this started as a course exercise (the page template, SVG map and styling come from the course). The routes, validation and database design in this repo are mine. <!-- edit this line so it matches exactly what you did -->

## Features

- Switch between family members, each with their own colour and visited list
- Add a country by name; partial names work ("united" finds "United Kingdom"), exact matches win
- Add new family members with a name and colour
- Duplicate countries and duplicate names are handled with clear messages, not crashes

## Database design

```
users              visited_countries            countries
-----              -----------------            ---------
id (PK)     <----  user_id (FK)                 id (PK)
name (UNIQUE)      country_code (FK)  ---->     country_code (UNIQUE)
color              UNIQUE(user_id, country_code) country_name
```

- One `visited_countries` row per (person, country): a one-to-many relationship from `users`, with a `UNIQUE` constraint preventing duplicates
- `ON DELETE CASCADE` removes a person's visits if the person is deleted
- All queries are parameterized (`$1`, `$2`), so user input can't inject SQL

## Setup

**Requirements:** Node.js 18+ and PostgreSQL.

1. Create a database and the tables:
   ```bash
   createdb world
   psql -d world -f schema.sql
   ```
2. Load the countries list (ISO 2-letter code and name) from a CSV with two columns, `country_code,country_name`:
   ```sql
   \copy countries(country_code, country_name) FROM 'countries.csv' CSV HEADER
   ```
3. Configure the database connection:
   ```bash
   cp .env.example .env      # Windows: copy .env.example .env
   ```
   Then edit `.env` and set `DB_PASSWORD`.
4. Install and run:
   ```bash
   npm install
   npm start
   ```
   Open **http://localhost:3000**.

## Limitations

- The "current user" is stored in one server variable, so all browsers share it. It is a local demo, not a real multi-user app
- No authentication
- Country matching is a simple name search, not a full geography lookup
