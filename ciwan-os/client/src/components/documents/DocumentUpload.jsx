import React, { useState, useCallback } from 'react';
import { useDropzone } from 'react-dropzone';
import api from '../../api/client';

const CATEGORIES = [
  'Administratif', 'Contrats', 'Factures reçues',
  'Assurances', 'Médical', 'Chalet', 'Restaurant', 'Suisse/Frontalier',
];

export default function DocumentUpload({ onUploaded }) {
  const [category, setCategory] = useState('Administratif');
  const [notes, setNotes] = useState('');
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState([]);

  const onDrop = useCallback(async (files) => {
    if (!files.length) return;
    setUploading(true);
    const results = [];
    for (const file of files) {
      setProgress((p) => [...p, { name: file.name, status: 'uploading' }]);
      try {
        const formData = new FormData();
        formData.append('file', file);
        formData.append('category', category);
        formData.append('notes', notes);
        const { data } = await api.post('/documents/upload', formData, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
        results.push(data);
        setProgress((p) =>
          p.map((x) => (x.name === file.name ? { ...x, status: 'done' } : x))
        );
      } catch (err) {
        setProgress((p) =>
          p.map((x) =>
            x.name === file.name
              ? { ...x, status: 'error', msg: err.response?.data?.error || err.message }
              : x
          )
        );
      }
    }
    setUploading(false);
    if (results.length) onUploaded?.(results);
    setTimeout(() => setProgress([]), 3000);
  }, [category, notes, onUploaded]);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: { 'application/pdf': [], 'image/*': [] },
    multiple: true,
  });

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="block text-xs font-medium text-gray-400 mb-1">Catégorie</label>
          <select className="select text-sm" value={category} onChange={(e) => setCategory(e.target.value)}>
            {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
          </select>
        </div>
        <div>
          <label className="block text-xs font-medium text-gray-400 mb-1">Notes</label>
          <input className="input text-sm" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Optionnel..." />
        </div>
      </div>

      <div
        {...getRootProps()}
        className={`border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition-colors ${
          isDragActive ? 'border-primary bg-primary/10' : 'border-gray-700 hover:border-primary/60'
        }`}
      >
        <input {...getInputProps()} />
        <svg className="w-10 h-10 mx-auto mb-3 text-gray-600" fill="none" stroke="currentColor" strokeWidth={1.4} viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
        </svg>
        {isDragActive ? (
          <p className="text-primary font-medium">Déposez vos fichiers ici...</p>
        ) : (
          <>
            <p className="text-gray-400 font-medium">Glissez-déposez vos fichiers ici</p>
            <p className="text-gray-600 text-sm mt-1">ou cliquez pour sélectionner (PDF, JPG, PNG)</p>
          </>
        )}
      </div>

      {progress.length > 0 && (
        <div className="space-y-1">
          {progress.map((p, i) => (
            <div key={i} className="flex items-center gap-3 text-sm px-3 py-2 bg-gray-800 rounded-lg">
              <span className={`w-2 h-2 rounded-full shrink-0 ${
                p.status === 'done' ? 'bg-green-400' : p.status === 'error' ? 'bg-red-400' : 'bg-accent animate-pulse'
              }`} />
              <span className="flex-1 truncate text-gray-300">{p.name}</span>
              <span className={`shrink-0 ${p.status === 'error' ? 'text-red-400' : 'text-gray-500'}`}>
                {p.status === 'done' ? 'Importé' : p.status === 'error' ? p.msg : 'En cours...'}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
