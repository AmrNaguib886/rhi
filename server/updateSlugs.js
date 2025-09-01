const { Pool } = require('pg');
const slugify = require('slugify');

// Connect to PostgreSQL
const pool = new Pool({
  user:process.env.DB_USER,
  host:process.env
.DB_HOST,
  database:process.env
.DB_NAME,
  password: process.env
.DB_PASS,
  port:5432, // Default PostgreSQL port
});

async function updateSlugs() {
  try {
    // Get all rumors that don’t have a slug
    const result = await pool.query('SELECT id, title FROM rumors WHERE slug IS NULL OR slug = \'\'');
    
    for (let row of result.rows) {
      const slug = slugify(row.title, { lower: true, strict: true });
      
      // Update the database with the generated slug
      await pool.query('UPDATE rumors SET slug = $1 WHERE id = $2', [slug, row.id]);
      
      console.log(`Updated rumor ${row.id}: ${slug}`);
    }

    console.log("✅ Slugs updated successfully!");
    pool.end(); // Close database connection
  } catch (err) {
    console.error("❌ Error updating slugs:", err);
    pool.end();
  }
}

// Run the script
updateSlugs();
