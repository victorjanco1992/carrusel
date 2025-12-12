import React, { useState, useEffect } from 'react';
import { Upload, Play, Pause, Trash2, Monitor, Settings } from 'lucide-react';

const API_URL = process.env.REACT_APP_API_URL || 'http://localhost:3001/api';

export default function PromoCarousel() {
  const [images, setImages] = useState([]);
  const [intervalTime, setIntervalTime] = useState(5);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [mode, setMode] = useState('admin');
  const [uploading, setUploading] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchImages();
    fetchSettings();
  }, []);

  useEffect(() => {
    if (isPlaying && images.length > 0) {
      const timer = setInterval(() => {
        setCurrentIndex((prev) => (prev + 1) % images.length);
      }, intervalTime * 1000);
      return () => clearInterval(timer);
    }
  }, [isPlaying, intervalTime, images.length, currentIndex]);

  const fetchImages = async () => {
    try {
      const res = await fetch(`${API_URL}/images`);
      const data = await res.json();
      setImages(data);
      setLoading(false);
    } catch (error) {
      console.error('Error fetching images:', error);
      alert('⚠️ No se pudo conectar con el servidor. Asegúrate de que el backend esté corriendo en el puerto 3001');
      setLoading(false);
    }
  };

  const fetchSettings = async () => {
    try {
      const res = await fetch(`${API_URL}/settings`);
      const data = await res.json();
      if (data && data.value) {
        setIntervalTime(parseInt(data.value));
      }
    } catch (error) {
      console.error('Error fetching settings:', error);
    }
  };

  const handleImageUpload = async (e) => {
    const files = Array.from(e.target.files);
    if (files.length === 0) return;

    setUploading(true);
    const formData = new FormData();
    files.forEach(file => formData.append('images', file));

    try {
      const res = await fetch(`${API_URL}/upload`, {
        method: 'POST',
        body: formData,
      });
      const data = await res.json();
      setImages([...images, ...data.images]);
    } catch (error) {
      console.error('Error uploading images:', error);
      alert('Error al subir imágenes');
    } finally {
      setUploading(false);
    }
  };

  const deleteImage = async (id) => {
    try {
      await fetch(`${API_URL}/images/${id}`, { method: 'DELETE' });
      setImages(images.filter(img => img.id !== id));
      if (currentIndex >= images.length - 1) {
        setCurrentIndex(0);
      }
    } catch (error) {
      console.error('Error deleting image:', error);
    }
  };

  const updateIntervalTime = async (newInterval) => {
    setIntervalTime(newInterval);
    try {
      const res = await fetch(`${API_URL}/settings`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ interval: newInterval }),
      });
      if (!res.ok) {
        throw new Error('Error al actualizar');
      }
      console.log('✅ Intervalo actualizado a', newInterval, 'segundos');
    } catch (error) {
      console.error('Error updating interval:', error);
      alert('⚠️ No se pudo guardar el intervalo. Verifica que el backend esté corriendo.');
    }
  };

  const moveImage = async (index, direction) => {
    const newImages = [...images];
    const newIndex = index + direction;
    if (newIndex < 0 || newIndex >= images.length) return;

    [newImages[index], newImages[newIndex]] = [newImages[newIndex], newImages[index]];
    setImages(newImages);

    try {
      await fetch(`${API_URL}/images/reorder`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ imageIds: newImages.map(img => img.id) }),
      });
    } catch (error) {
      console.error('Error reordering images:', error);
    }
  };

  if (mode === 'display') {
    return (
      <div className="fixed inset-0 bg-black flex items-center justify-center overflow-hidden">
        {images.length > 0 ? (
          <img
            key={images[currentIndex]?.id}
            src={images[currentIndex]?.url}
            alt="Promoción"
            className="w-full h-full object-contain transition-opacity duration-500"
          />
        ) : (
          <div className="text-white text-4xl">No hay imágenes cargadas</div>
        )}
        <button
          onClick={() => setMode('admin')}
          className="absolute top-6 right-6 bg-gray-900 bg-opacity-70 text-white p-3 rounded-full hover:bg-opacity-90 transition-all z-50"
        >
          <Settings size={28} />
        </button>
        {images.length > 0 && (
          <div className="absolute bottom-6 left-1/2 transform -translate-x-1/2 flex gap-2">
            {images.map((_, idx) => (
              <div
                key={idx}
                className={`h-2 rounded-full transition-all ${
                  idx === currentIndex ? 'w-8 bg-white' : 'w-2 bg-gray-500'
                }`}
              />
            ))}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 to-indigo-900 p-4">
      <div className="max-w-7xl mx-auto">
        <div className="bg-white rounded-2xl shadow-2xl overflow-hidden">
          <div className="bg-gradient-to-r from-indigo-600 to-purple-600 p-6">
            <h1 className="text-3xl font-bold text-white flex items-center gap-3">
              <Monitor size={36} />
              Sistema de Gestión de Promociones
            </h1>
          </div>

          <div className="p-6 border-b bg-gray-50">
            <div className="flex flex-wrap gap-4 items-center justify-between">
              <div className="flex gap-3 flex-wrap items-center">
                <label className={`px-6 py-3 rounded-lg cursor-pointer flex items-center gap-2 transition-all ${
                  uploading ? 'bg-gray-400 cursor-not-allowed' : 'bg-indigo-600 hover:bg-indigo-700'
                } text-white`}>
                  <Upload size={20} />
                  {uploading ? 'Subiendo...' : 'Subir Imágenes'}
                  <input
                    type="file"
                    multiple
                    accept="image/*"
                    onChange={handleImageUpload}
                    disabled={uploading}
                    className="hidden"
                  />
                </label>

                <button
                  onClick={() => setIsPlaying(!isPlaying)}
                  disabled={images.length === 0}
                  className={`px-6 py-3 rounded-lg flex items-center gap-2 transition-all font-semibold ${
                    images.length === 0
                      ? 'bg-gray-300 cursor-not-allowed'
                      : isPlaying
                      ? 'bg-red-600 hover:bg-red-700 text-white shadow-lg'
                      : 'bg-green-600 hover:bg-green-700 text-white shadow-lg'
                  }`}
                >
                  {isPlaying ? <Pause size={20} /> : <Play size={20} />}
                  {isPlaying ? 'Pausar Carrusel' : 'Iniciar Carrusel'}
                </button>

                <button
                  onClick={() => setMode('display')}
                  disabled={images.length === 0}
                  className={`px-6 py-3 rounded-lg flex items-center gap-2 transition-all ${
                    images.length === 0
                      ? 'bg-gray-300 cursor-not-allowed'
                      : 'bg-purple-600 hover:bg-purple-700 text-white'
                  }`}
                >
                  <Monitor size={20} />
                  Modo Pantalla
                </button>
              </div>

              <div className="flex items-center gap-3">
                <label className="text-gray-700 font-semibold">
                  Intervalo (seg):
                </label>
                <input
                  type="number"
                  min="1"
                  max="60"
                  value={intervalTime}
                  onChange={(e) => updateIntervalTime(Number(e.target.value))}
                  className="w-20 px-3 py-2 border-2 border-gray-300 rounded-lg focus:border-indigo-500 focus:outline-none"
                />
              </div>
            </div>
          </div>

          {loading ? (
            <div className="p-12 text-center">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600 mx-auto"></div>
              <p className="mt-4 text-gray-600">Cargando imágenes...</p>
            </div>
          ) : images.length > 0 ? (
            <>
              <div className="p-6 bg-gray-100 border-b">
                <div className="bg-black rounded-xl overflow-hidden shadow-lg" style={{ height: '400px' }}>
                  <img
                    src={images[currentIndex]?.url}
                    alt="Vista previa"
                    className="w-full h-full object-contain"
                  />
                </div>
                <div className="mt-4 text-center">
                  <p className="text-gray-700 font-medium">
                    Imagen {currentIndex + 1} de {images.length}
                  </p>
                </div>
              </div>

              <div className="p-6">
                <h2 className="text-xl font-bold text-gray-800 mb-4">
                  Imágenes Cargadas 
                  <span className="text-sm font-normal text-gray-500 ml-2">
                    (Pasa el mouse sobre las imágenes para reorganizar)
                  </span>
                </h2>
                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                  {images.map((img, idx) => (
                    <div key={img.id} className="relative group bg-gray-100 rounded-lg overflow-hidden shadow-md hover:shadow-xl transition-shadow">
                      <div className="absolute top-2 left-2 bg-indigo-600 text-white rounded-full w-8 h-8 flex items-center justify-center text-sm font-bold z-10">
                        {idx + 1}
                      </div>
                      <img
                        src={img.url}
                        alt={img.name}
                        className="w-full h-48 object-cover"
                      />
                      <div className="absolute inset-0 bg-black bg-opacity-0 group-hover:bg-opacity-70 transition-all flex items-center justify-center gap-3">
                        <button
                          onClick={() => moveImage(idx, -1)}
                          disabled={idx === 0}
                          title="Mover a la izquierda"
                          className={`opacity-0 group-hover:opacity-100 transition-opacity px-4 py-2 rounded-lg font-semibold ${
                            idx === 0 ? 'bg-gray-400 cursor-not-allowed' : 'bg-blue-600 hover:bg-blue-700'
                          } text-white text-lg`}
                        >
                          ←
                        </button>
                        <button
                          onClick={() => deleteImage(img.id)}
                          title="Eliminar imagen"
                          className="opacity-0 group-hover:opacity-100 transition-opacity bg-red-600 hover:bg-red-700 text-white p-3 rounded-full"
                        >
                          <Trash2 size={20} />
                        </button>
                        <button
                          onClick={() => moveImage(idx, 1)}
                          disabled={idx === images.length - 1}
                          title="Mover a la derecha"
                          className={`opacity-0 group-hover:opacity-100 transition-opacity px-4 py-2 rounded-lg font-semibold ${
                            idx === images.length - 1 ? 'bg-gray-400 cursor-not-allowed' : 'bg-blue-600 hover:bg-blue-700'
                          } text-white text-lg`}
                        >
                          →
                        </button>
                      </div>
                      <div className="p-2 bg-white">
                        <p className="text-xs text-gray-600 truncate">{img.name}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </>
          ) : (
            <div className="p-12 text-center">
              <Monitor size={64} className="mx-auto text-gray-400 mb-4" />
              <p className="text-gray-600 text-lg">No hay imágenes cargadas</p>
              <p className="text-gray-500 mt-2">Sube tus primeras imágenes promocionales</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
