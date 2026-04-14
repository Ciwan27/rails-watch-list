import React, { useState, useEffect, useCallback } from 'react';
import api from '../api/client';
import DocumentUpload from '../components/documents/DocumentUpload';
import DocumentList from '../components/documents/DocumentList';

const CATEGORIES = [
  'Administratif', 'Contrats', 'Factures reçues',
  'Assurances', 'Médical', 'Chalet', 'Restaurant', 'Suisse/Frontalier',
];

export default function Documents() {
  const [documents, setDocuments] = useState([]);
  const [loading, setLoading]   = useState(true);
  const [showUpload, setShowUpload] = useState(false);
  const [search, setSearch]   = useState('');
  const [category, setCategory] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');

  // Debounce search
  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search), 300);
    return () => clearTimeout(t);
  }, [search]);

  const fetchDocuments = useCallback(async () => {
    setLoading(true);
    try {
      const params = {};
      if (debouncedSearch) params.search = debouncedSearch;
      if (category)        params.category = category;
      const { data } = await api.get('/documents', { params });
      setDocuments(data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, category]);

  useEffect(() => { fetchDocuments(); }, [fetchDocuments]);

  function handleUploaded(newDocs) {
    setDocuments((prev) => [...newDocs, ...prev]);
    setShowUpload(false);
  }

  function handleDeleted(id) {
    setDocuments((prev) => prev.filter((d) => d.id !== id));
  }

  return (
    <div className="p-6 max-w-5xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-xl font-semibold text-gray-100">Documents</h1>
          <p className="text-sm text-gray-500 mt-0.5">{documents.length} document{documents.length !== 1 ? 's' : ''}</p>
        </div>
        <button
          onClick={() => setShowUpload(!showUpload)}
          className={showUpload ? 'btn-ghost' : 'btn-primary'}
        >
          {showUpload ? 'Annuler' : '+ Ajouter'}
        </button>
      </div>

      {/* Upload panel */}
      {showUpload && (
        <div className="card mb-6">
          <h2 className="text-sm font-semibold text-gray-300 mb-4">Importer des fichiers</h2>
          <DocumentUpload onUploaded={handleUploaded} />
        </div>
      )}

      {/* Filters */}
      <div className="flex gap-3 mb-5">
        <div className="relative flex-1">
          <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
          <input
            className="input pl-9 text-sm"
            placeholder="Rechercher par nom ou notes..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <select
          className="select text-sm w-52"
          value={category}
          onChange={(e) => setCategory(e.target.value)}
        >
          <option value="">Toutes les catégories</option>
          {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
        </select>
      </div>

      {/* List */}
      <div className="card">
        {loading ? (
          <div className="text-center py-16 text-gray-600">
            <div className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-3" />
            Chargement...
          </div>
        ) : (
          <DocumentList documents={documents} onDeleted={handleDeleted} />
        )}
      </div>
    </div>
  );
}
