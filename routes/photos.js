const express = require('express');
const { photos } = require('../data');
const multer = require('multer');
const photoMiddleware = require("../middleware/photoUpload/upload");
const Photo = require('../models/photoModel');
const fs = require('fs').promises;
const path = require('path');
const router = express.Router();

// Import shared multer configuration so upload behavior is centralized.
const {storage, imageFilter, MAX_FILE_SIZE} = photoMiddleware;

// Configure multer for this router:
// - storage: where/how files are saved
// - fileFilter: allowed MIME/file types
// - limits: maximum file size accepted
const upload = multer({ 
  storage: storage,
  fileFilter : imageFilter,
  limits: { fileSize: MAX_FILE_SIZE }  // 5MB limit
});

/* GET gallery - list all photos. */
router.get('/', async function(req, res, next) {
  let photos = [];
  try {
    photos = await Photo.find({});
  } catch(err) {
    console.error("Error fetching photos from database:", err);
  }
  
  res.render('photos', { 
    title: 'Photo Gallery',
    photos: photos
  });
});

/* GET new photo form. */
router.get('/new', function(req, res, next) {
  // Optional one-time flash-like values from session (set by error handlers).
  const error = req.session.error || null;
  delete req.session.error;
  const formData = req.session.formData || {};
  delete req.session.formData;
  
  res.render('addPhoto', {
    title: 'Add New Photo',
    formData: formData,
    error: error
  });
});

/* GET edit form for photo. */
router.get('/:photoid/edit', async function(req, res, next) {
  const error = req.session.error || null;
  delete req.session.error;
  const formData = req.session.formData || {};
  delete req.session.formData;
  
  let photo = null;
  try {
    photo = await Photo.findById(req.params.photoid);
  } catch(err) {
    console.error("Error fetching photo from database:", err);
  }
  
  if (!photo) {
    return res.redirect('/photos');
  }
  
  res.render('editPhoto', {
    title: 'Edit Photo',
    photo: photo,
    formData: formData,
    error: error
  });
});

/* GET single photo by id. */
router.get('/:photoid', async function(req, res, next) {
  // Route params are strings; convert to number for numeric id matching.
  let photo = null;
  try{
    photo = await Photo.findById(req.params.photoid); 
  }catch(err){
    console.error("Error fetching photo from database:", err);
  }

  // Use a fallback page title when no photo matches.
  const photoTitle = photo ? photo.title : 'Photo Not Found';
  
  // Render detail template with the selected photo (or null if not found).
  res.render('photo', {
    title: photoTitle,
    photo: photo
  });
});

/* POST new photo. */
router.post('/', upload.single('image'), async function(req, res, next) { 
  // Multer processes multipart form data first; text fields are in req.body,
  // uploaded file metadata is in req.file.
  const path = `/images/${req.file.filename}`
  const photoData  = {
    originalname: req.file.originalname,
    mimetype: req.file.mimetype,
    imageUrl: path,
    title: req.body.title,
    filename: req.file.filename,
    description: req.body.description,
    size: req.file.size / 1024 | 0
  }  
  console.log(req.file);
  
  let newPhoto = new Photo(photoData);
  try{
    await newPhoto.save()
  }catch(err){
    console.error("Error saving photo to database:", err);
    req.session.error = "Error saving photo. Please try again.";
    req.session.formData = req.body;
  }
  // Redirect to gallery page
  res.redirect('/photos');
});

/* POST update photo by id. */
router.post('/:photoid', async function(req, res, next) {
  try {
    const updatedPhoto = await Photo.findByIdAndUpdate(
      req.params.photoid,
      {
        title: req.body.title,
        description: req.body.description,
        updatedAt: new Date()
      },
      { new: true } // Return updated document
    );
    
    if (!updatedPhoto) {
      req.session.error = "Photo not found.";
      return res.redirect('/photos');
    }
    
    // Redirect to detail page after successful update
    res.redirect(`/photos/${req.params.photoid}`);
  } catch(err) {
    console.error("Error updating photo:", err);
    req.session.error = "Error updating photo. Please try again.";
    req.session.formData = req.body;
    res.redirect(`/photos/${req.params.photoid}/edit`);
  }
});

/* POST delete photo by id. */
router.post('/:photoid/delete', async function(req, res, next) {
  try {
    const photo = await Photo.findById(req.params.photoid);
    
    if (photo) {
      // Delete file from disk
      /*const filePath = path.join(__dirname, '..', 'public', photo.imageUrl);
      console.log("Deleting file at path:", filePath);
      try {
        await fs.unlink(filePath);
      } catch(fileErr) {
        console.error("Error deleting file from disk:", fileErr);
        // Continue with database deletion even if file deletion fails
      }
      */
      // Delete from database
      await Photo.findByIdAndDelete(req.params.photoid);
    }
    
    res.redirect('/photos');
  } catch(err) {
    console.error("Error deleting photo:", err);
    req.session.error = "Error deleting photo. Please try again.";
    res.redirect(`/photos/${req.params.photoid}`);
  }
});

// Router-scoped error handler for upload-related errors.
// Handles multer size errors + custom invalid type errors from imageFilter.
router.use(function(err, req, res, next){
  console.error(err.stack);
  if (err.code === 'LIMIT_FILE_SIZE'){
    req.session.error = 'File too large. Maximum file size is 5MB.'; 
    req.session.formData = req.body;  
    res.redirect('/photos/new');
  } else if (err.message === 'InvalidImageType'){
      req.session.error = 'Invalid file type. Only JPEG, PNG, and GIF images are allowed.';
      req.session.formData = req.body;   
      res.redirect('/photos/new');
  } else {
    // Delegate unknown errors to higher-level app error handling.
    next(err);
  }
});

module.exports = router;

