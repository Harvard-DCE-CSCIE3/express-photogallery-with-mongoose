const express = require('express');
const os = require('os');
const path = require('path');
const serveStatic = require('serve-static');
const photosRouter = require('./routes/photos');
const indexRouter = require('./routes/index');
const session = require('express-session');
const app = express();
const PORT = 3000;  

// connect to MongoDB using Mongoose
const mongoose = require('mongoose');      
// mongoose.connect('mongodb+srv://<db_username>:<db_password>@cluster0.njksd.mongodb.net/cscie31?appName=Cluster0')
mongoose.connect(`mongodb+srv://${process.env.DB_USER}:${process.env.DB_PWD}@cluster0.njksd.mongodb.net/cscie31?appName=Cluster0`)
 .then(()=>console.log('Connected to MongoDB...'))
 .catch(err => {
    console.error('Could not connect to MongoDB...', err);
    process.exit(1);
    });   

// Session middleware adds req.session so route handlers can persist
// small per-user state across requests (via cookie + server-side session store).
app.use(session({
  secret: 'CSCIE31SecretKey',
  resave: false,
  saveUninitialized: true
}));

// Parse URL-encoded form submissions (application/x-www-form-urlencoded)
// and place parsed values on req.body.
app.use(express.urlencoded({ extended: false }));

// Configure where template files live and which template engine to use.
// res.render('name') will look in /views and render with EJS.
app.set('views', path.join(__dirname, 'views'));
app.set('view engine', 'ejs');

// Load sample data once at startup and expose it to all templates
// through app.locals (available in every rendered view).
const data = require('./data');
app.locals.photos = data.photos;

// Route order matters in Express:
// 1) Mount app routers first for dynamic routes.
// 2) Then serve static files from /public for matching paths.
app.use('/', indexRouter);
app.use('/photos', photosRouter);
app.use(serveStatic(path.join(__dirname, 'public'))); 

// Final catch-all 404 handler for any request not handled above.
app.use( (req, res) => {
  res.status(404).send('Sorry - I don\'t have that');
});

// Export app for server startup (and easier testing).
module.exports = app;