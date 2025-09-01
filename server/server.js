// server/server.js
const express = require('express');
const path = require('path');
const bodyParser = require('body-parser');
const methodOverride = require('method-override');
const session = require('express-session');
const { Pool } = require('pg');
require('dotenv').config();
const helmet = require('helmet');


const app = express();
const port = 3000;
app.set('trust proxy', 1);
// --- 1) PostgreSQL Pool Setup ---
const pool = new Pool({
  user: process.env.DB_USER,
  host:process.env.DB_HOST,
  database:process.env.DB_NAME,
  password: process.env.DB_PASSWORD,
  port: process.env.DB_PORT,
});

// --- 2) View Engine & Public Folder ---
app.set('view engine', 'ejs');
// We'll look for EJS files in "server/views"
app.set('views', path.join(__dirname, 'views'));

// Serve static files (CSS, images) from "public" folder


// Serve everything in "public" at the root URL ("/")
app.use(express.static(path.join(__dirname, '..', 'public')));

// --- 3) Middleware ---
app.use(bodyParser.urlencoded({ extended: true }));
app.use(methodOverride('_method'));
app.use(helmet());


// --- 4) Session Middleware (for admin login) ---
app.use(session({
  secret:process.env.SESSION_SECRET,
  resave: false,
  saveUninitialized: false,
  cookie: {
    secure: process.env.NODE_ENV, // Only send cookie over HTTPS in production
    httpOnly: true,  // Helps mitigate XSS
    maxAge: 24 * 60 * 60 * 1000 // 1 day (or adjust as needed)
  }
}));

// Define fixed categories (since you mentioned they are static)
app.use((req, res, next) => {
  res.locals.categories = [  "أخري" , "فن", "اقتصاد", "مشاهير", "ثانوية عامة", "تكنولوجيا", "صحة", "رياضة"];
  next();
});

// --- 5) Authentication Helper ---
function checkAuth(req, res, next) {
  if (req.session && req.session.isAdmin) {
    return next();
  }
  // If not logged in, redirect to login
  res.redirect('/login');
}




app.get('/adminato-loginato', (req, res) => {
  res.render('login'); // Render login.ejs
});




// Home Page: Lists rumors grouped by category
app.get('/', async (req, res) => {
  try {
    const result = await pool.query('SELECT * FROM rumors ORDER BY created_at DESC');

    const rumors = result.rows;
    // Prepare a categories object with keys for each section
    const categories = {
      "أخري": [],
      "فن": [],
      "اقتصاد": [],
      "مشاهير": [],
      "ثانوية عامة": [],
      "تكنولوجيا": [],
      "صحة": [],
      "رياضة": []
    };
    result.rows.forEach(rumor => {
      if (categories[rumor.category]) {
        categories[rumor.category].push(rumor);
      }
    });
    res.render('index', { categories, rumors, isAdmin: req.session.isAdmin });
  } catch (err) {
    console.error(err);
    res.send('Error: ' + err);
  }
});

// Category page: List rumors by category
app.get('/category/:name', async (req, res) => {
  const categoryName = req.params.name;
  try {
    const result = await pool.query(
      'SELECT * FROM rumors WHERE category = $1 ORDER BY created_at DESC',
      [categoryName]
    );
    res.render('category', { category: categoryName, rumors: result.rows, isAdmin: req.session.isAdmin });
  } catch (err) {
    console.error(err);
    res.send('Error: ' + err);
  }
});



// Show a specific rumor (public view)
app.get('/rumors/:id', async (req, res) => {
  const rumorId = req.params.id;
  const result = await pool.query('SELECT slug FROM rumors WHERE id = $1', [rumorId]);

  if (result.rows.length === 0) {
    return res.status(404).send("Rumor not found");
  }

  const slug = result.rows[0].slug;
  res.redirect(`/rumors/${slug}/${rumorId}`);


});



const slugify = require('slugify');

app.get('/rumors/:slug/:id', async (req, res) => {
  const rumorId = req.params.id;
  try {
    const rumorResult = await pool.query('SELECT * FROM rumors WHERE id = $1', [rumorId]);
    if (rumorResult.rows.length === 0) return res.status(404).send("Rumor not found");

    const rumor = rumorResult.rows[0];
    const affirming = await pool.query('SELECT * FROM articles WHERE rumor_id = $1 AND type = $2', [rumorId, 'affirming']);
    const denying = await pool.query('SELECT * FROM articles WHERE rumor_id = $1 AND type = $2', [rumorId, 'denying']);


 // Fetch associated images
 const imagesResult = await pool.query("SELECT image_url FROM rumor_images WHERE rumor_id = $1", [rumorId]);
 const images = imagesResult.rows;

    res.render('rumor', { rumor, affirming: affirming.rows, denying: denying.rows, images });
  } catch (err) {
    console.error(err);
    res.status(500).send("Error fetching rumor");
  }
});

// --- 7) Login & Logout ---

// Login Page (GET)
app.get('/login', (req, res) => {
 
  // If already logged in, go to admin
  if (req.session && req.session.isAdmin) {
    return res.redirect('/admin');
  }
  res.render('login');
});

// Login Route (POST)

const bcrypt = require('bcrypt');

app.post('/adminato-loginato', async (req, res) => {
  const { username, password } = req.body;
  try {
    const result = await pool.query('SELECT * FROM admins WHERE username = $1', [username]);
    if (result.rows.length === 0) {
      return res.send("Invalid credentials. <a href='/adminato-loginato'>Try again</a>");
    }

    const admin = result.rows[0];
    const passwordMatch = await bcrypt.compare(password, admin.password_hash);

    if (passwordMatch) {
      req.session.isAdmin = true;
      res.redirect('/admin');
    } else {
      res.send("Invalid credentials. <a href='/adminato-loginato'>Try again</a>");
    }
  } catch (err) {
    console.error(err);
    res.send("Error: " + err);
  }
});

// Admin panel access restriction
app.use('/admin', (req, res, next) => {
  if (!req.session.isAdmin) {
    return res.status(403).send("Access denied!");
  }
  next();
});

// Handle Logout
app.post('/logout', (req, res) => {
  req.session.destroy();
  res.redirect('/');
});

// --- 8) Admin Routes ---

// Admin Dashboard
app.get('/admin', checkAuth, async (req, res) => {
  try {
    const result = await pool.query('SELECT * FROM rumors ORDER BY created_at DESC');
    res.render('admin/dashboard', { rumors: result.rows });
  } catch (err) {
    console.error(err);
    res.send('Error: ' + err);
  }
});

// Form: Create new rumor
app.get('/admin/rumors/new', checkAuth, (req, res) => {
  res.render('admin/newRumor');
});


app.post('/admin/rumors', checkAuth, async (req, res) => {
  // Extract values from the form. Note: req.body.images will be an array if provided.
  const { title, image, description, category } = req.body;
  // The primary image is provided in "image"
  // Additional images are provided in "images[]" and will appear as req.body.images
  const slug = slugify(title, { lower: true, strict: true });
 
  try {
    // Insert the rumor record and return its id.
    const result = await pool.query(
      'INSERT INTO rumors (title, slug, image, description, category) VALUES ($1, $2, $3, $4, $5) RETURNING id',
      [title, slug, image, description, category]
    );
    const rumorId = result.rows[0].id;

     


    // Insert additional images if provided.
    const images = req.body.images; // Could be undefined, a string, or an array.
    if (images) {
      // Ensure images is an array. If it's a single string, wrap it in an array.
      const imagesArray = Array.isArray(images) ? images : [images];
      // Loop over each image URL and insert it if it's not empty.
      for (const img of imagesArray) {
        if (img && img.trim() !== '') {
          await pool.query('INSERT INTO rumor_images (rumor_id, image_url) VALUES ($1, $2)', [rumorId, img.trim()]);
        }
      }
    }
    res.redirect('/admin');
  } catch (err) {
    console.error(err);
    // Debug: log the images field.
    console.log("Additional images:", req.body.images);
    res.send('Error: ' + err);
  }
});






// Show & Edit a rumor (with its articles)
app.get('/admin/rumors/:id', checkAuth, async (req, res) => {
  const rumorId = req.params.id;
  try {
    const rumorResult = await pool.query('SELECT * FROM rumors WHERE id = $1', [rumorId]);
    if (rumorResult.rows.length === 0) {
      return res.send('Rumor not found');
    }
    const articlesResult = await pool.query('SELECT * FROM articles WHERE rumor_id = $1', [rumorId]);
    res.render('admin/editRumor', {
      rumor: rumorResult.rows[0],
      articles: articlesResult.rows
    });
  } catch (err) {
    console.error(err);
    res.send('Error: ' + err);
  }
});

// Update a rumor
app.put('/admin/rumors/:id', checkAuth, async (req, res) => {
  const rumorId = req.params.id;
  const { title, image, description } = req.body;
  try {
    await pool.query(
      'UPDATE rumors SET title = $1, image = $2, description = $3, updated_at = NOW() WHERE id = $4',
      [title, image, description, rumorId]
    );
    res.redirect('/admin');
  } catch (err) {
    console.error(err);
    res.send('Error: ' + err);
  }
});

// Delete a rumor (and its articles via ON DELETE CASCADE)
app.delete('/admin/rumors/:id', checkAuth, async (req, res) => {
  const rumorId = req.params.id;
  try {
    await pool.query('DELETE FROM rumors WHERE id = $1', [rumorId]);
    res.redirect('/admin');
  } catch (err) {
    console.error(err);
    res.send('Error: ' + err);
  }
});

// Form: Add new article for a rumor
app.get('/admin/rumors/:id/articles/new', checkAuth, (req, res) => {
  res.render('admin/newArticle', { rumorId: req.params.id });
});

// Create an article
app.post('/admin/rumors/:id/articles', checkAuth, async (req, res) => {
  const rumorId = req.params.id;
  const { type, title, image, description } = req.body;
  try {
    await pool.query(
      'INSERT INTO articles (rumor_id, type, title, image, description) VALUES ($1, $2, $3, $4, $5)',
      [rumorId, type, title, image, description]
    );
    res.redirect('/admin/rumors/' + rumorId);
  } catch (err) {
    console.error(err);
    res.send('Error: ' + err);
  }
});

// Edit an article
app.get('/admin/articles/:id/edit', checkAuth, async (req, res) => {
  const articleId = req.params.id;
  try {
    const result = await pool.query('SELECT * FROM articles WHERE id = $1', [articleId]);
    if (result.rows.length === 0) {
      return res.send('Article not found');
    }
    res.render('admin/editArticle', { article: result.rows[0] });
  } catch (err) {
    console.error(err);
    res.send('Error: ' + err);
  }
});

// Update an article
app.put('/admin/articles/:id', checkAuth, async (req, res) => {
  const articleId = req.params.id;
  const { type, title, image, description } = req.body;
  try {
    const getRumor = await pool.query('SELECT rumor_id FROM articles WHERE id = $1', [articleId]);
    const rumorId = getRumor.rows[0].rumor_id;

    await pool.query(
      'UPDATE articles SET type = $1, title = $2, image = $3, description = $4, updated_at = NOW() WHERE id = $5',
      [type, title, image, description, articleId]
    );

    res.redirect('/admin/rumors/' + rumorId);
  } catch (err) {
    console.error(err);
    res.send('Error: ' + err);
  }
});

// Delete an article
app.delete('/admin/articles/:id', checkAuth, async (req, res) => {
  const articleId = req.params.id;
  try {
    const getRumor = await pool.query('SELECT rumor_id FROM articles WHERE id = $1', [articleId]);
    const rumorId = getRumor.rows[0].rumor_id;

    await pool.query('DELETE FROM articles WHERE id = $1', [articleId]);
    res.redirect('/admin/rumors/' + rumorId);
  } catch (err) {
    console.error(err);
    res.send('Error: ' + err);
  }
});


// New Route: Display a single article
app.get('/articles/:id', async (req, res) => {
  const articleId = req.params.id;
  try {
    const result = await pool.query('SELECT * FROM articles WHERE id = $1', [articleId]);
    if (result.rows.length === 0) {
      return res.send('Article not found');
    }
    const article = result.rows[0];
    res.render('article', { article });
  } catch (err) {
    console.error(err);
    res.send('Error: ' + err);
  }
});


// Search route
app.get('/search', async (req, res) => {
  const q = req.query.q || '';
  try {
    // Simple search in rumors title and description
    const rumorsResult = await pool.query(
      `SELECT * FROM rumors WHERE title ILIKE $1 OR description ILIKE $1 ORDER BY created_at DESC`,
      [`%${q}%`]
    );
    // You might also search in articles if desired
    const articlesResult = await pool.query(
      `SELECT * FROM articles WHERE title ILIKE $1 OR description ILIKE $1 ORDER BY created_at DESC`,
      [`%${q}%`]
    );
    res.render('search', { query: q, rumors: rumorsResult.rows, articles: articlesResult.rows });
  } catch (err) {
    console.error(err);
    res.send('Error: ' + err);
  }
});

// Centralized error-handling middleware
app.use((err, req, res, next) => {
  // Log the full error stack (you can later replace this with a logger like winston)
  console.error(err.stack);

  // Send a generic error message to the client
  res.status(500).send('Something went wrong. Please try again later.');
});




const { SitemapStream, streamToPromise } = require('sitemap');

app.get('/sitemap.xml', async (req, res) => {
  try {
    const result = await pool.query('SELECT id, title FROM rumors');
    const rumors = result.rows;

    const stream = new SitemapStream({ hostname: 'https://yourwebsite.com' });

    rumors.forEach((rumor) => {
      stream.write({ url: `/rumors/${slugify(rumor.title)}/${rumor.id}`, changefreq: 'daily', priority: 0.8 });
    });

    stream.end();
    const sitemap = await streamToPromise(stream);
    
    res.header('Content-Type', 'application/xml');
    res.send(sitemap);
  } catch (err) {
    console.error(err);
    res.status(500).send("Error generating sitemap");
  }
});




// --- 9) Start the Server ---
app.listen(port, () => {
  console.log(`RHI app listening at http://localhost:${port}`);
});

