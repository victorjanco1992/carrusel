require('dotenv').config();
const express = require('express');
const cors = require('cors');
const multer = require('multer');
const { Pool } = require('pg');
const cloudinary = require('cloudinary').v2;
const { CloudinaryStorage } = require('multer-storage-cloudinary');

const app = express();
const PORT = process.env.PORT || 3001;

// Middlewares
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Configuración de PostgreSQL
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false
});

// Configuración de Cloudinary
cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET
});

const storage = new CloudinaryStorage({
  cloudinary: cloudinary,
  params: {
    folder: 'promo-carousel',
    allowed_formats: ['jpg', 'jpeg', 'png', 'gif', 'webp'],
    transformation: [{ quality: 'auto', fetch_format: 'auto' }]
  }
});

const upload = multer({ storage: storage });

// Inicializar Base de Datos
const initDB = async () => {
  const client = await pool.connect();
  try {
    await client.query(`
      CREATE TABLE IF NOT EXISTS images (
        id SERIAL PRIMARY KEY,
        name VARCHAR(255) NOT NULL,
        url TEXT NOT NULL,
        cloudinary_id VARCHAR(255) NOT NULL,
        order_index INTEGER NOT NULL DEFAULT 0,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS settings (
        id SERIAL PRIMARY KEY,
        key VARCHAR(50) UNIQUE NOT NULL,
        value TEXT NOT NULL,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );

      INSERT INTO settings (key, value) 
      VALUES ('interval', '5') 
      ON CONFLICT (key) DO NOTHING;
    `);
    console.log('✅ Database initialized successfully');
  } catch (error) {
    console.error('❌ Error initializing database:', error);
  } finally {
    client.release();
  }
};

// ==================== RUTAS ====================

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'OK', message: 'Server is running' });
});

// Obtener todas las imágenes
app.get('/api/images', async (req, res) => {
  try {
    const result = await pool.query(
      'SELECT * FROM images ORDER BY order_index ASC'
    );
    res.json(result.rows);
  } catch (error) {
    console.error('Error fetching images:', error);
    res.status(500).json({ error: 'Error al obtener imágenes' });
  }
});

// Subir imágenes
app.post('/api/upload', upload.array('images', 10), async (req, res) => {
  try {
    const files = req.files;
    if (!files || files.length === 0) {
      return res.status(400).json({ error: 'No se subieron archivos' });
    }

    const maxOrderResult = await pool.query(
      'SELECT COALESCE(MAX(order_index), -1) as max_order FROM images'
    );
    let currentOrder = maxOrderResult.rows[0].max_order + 1;

    const uploadedImages = [];
    for (const file of files) {
      const result = await pool.query(
        'INSERT INTO images (name, url, cloudinary_id, order_index) VALUES ($1, $2, $3, $4) RETURNING *',
        [file.originalname, file.path, file.filename, currentOrder++]
      );
      uploadedImages.push(result.rows[0]);
    }

    res.json({ images: uploadedImages });
  } catch (error) {
    console.error('Error uploading images:', error);
    res.status(500).json({ error: 'Error al subir imágenes' });
  }
});

// Eliminar imagen
app.delete('/api/images/:id', async (req, res) => {
  try {
    const { id } = req.params;
    
    const imageResult = await pool.query(
      'SELECT cloudinary_id FROM images WHERE id = $1',
      [id]
    );

    if (imageResult.rows.length === 0) {
      return res.status(404).json({ error: 'Imagen no encontrada' });
    }

    await cloudinary.uploader.destroy(imageResult.rows[0].cloudinary_id);
    await pool.query('DELETE FROM images WHERE id = $1', [id]);

    res.json({ message: 'Imagen eliminada correctamente' });
  } catch (error) {
    console.error('Error deleting image:', error);
    res.status(500).json({ error: 'Error al eliminar imagen' });
  }
});

// Reordenar imágenes
app.put('/api/images/reorder', async (req, res) => {
  const client = await pool.connect();
  try {
    const { imageIds } = req.body;
    
    await client.query('BEGIN');
    
    for (let i = 0; i < imageIds.length; i++) {
      await client.query(
        'UPDATE images SET order_index = $1 WHERE id = $2',
        [i, imageIds[i]]
      );
    }
    
    await client.query('COMMIT');
    res.json({ message: 'Orden actualizado correctamente' });
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Error reordering images:', error);
    res.status(500).json({ error: 'Error al reordenar imágenes' });
  } finally {
    client.release();
  }
});

// Obtener configuración
app.get('/api/settings', async (req, res) => {
  try {
    const result = await pool.query(
      'SELECT * FROM settings WHERE key = $1',
      ['interval']
    );
    res.json(result.rows[0] || { key: 'interval', value: '5' });
  } catch (error) {
    console.error('Error fetching settings:', error);
    res.status(500).json({ error: 'Error al obtener configuración' });
  }
});

// Actualizar configuración
app.put('/api/settings', async (req, res) => {
  try {
    const { interval } = req.body;
    await pool.query(
      'UPDATE settings SET value = $1, updated_at = CURRENT_TIMESTAMP WHERE key = $2',
      [interval.toString(), 'interval']
    );
    res.json({ message: 'Configuración actualizada' });
  } catch (error) {
    console.error('Error updating settings:', error);
    res.status(500).json({ error: 'Error al actualizar configuración' });
  }
});

// Iniciar servidor
initDB().then(() => {
  app.listen(PORT, () => {
    console.log(`🚀 Server running on port ${PORT}`);
  });
});