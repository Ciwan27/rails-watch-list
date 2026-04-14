import React, { useState } from 'react';
import api from '../../api/client';
import DocumentPreview from './DocumentPreview';

const CATEGORY_COLORS = {
  'Administratif':    'bg-blue-900/50 text-blue-300',
  'Contrats':         'bg-purple-900/50 text-purple-300',
  'Factures reçues':  'bg-orange-900/50 text-orange-300',
  'Assurances':       'bg-green-900/50 text-green-300',
  'Médical':          'bg-red-900/50 text-red-300',
  'Chalet':           'bg-teal-900/50 text-teal-300',
  'Restaurant':       'bg-yellow-900/50 text-yellow-300',
  'Suisse/Frontalier':'bg-indigo-900/50 text-indigo-300',
};

function formatDate(str) {
  return new Date(str).toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

function formatSize(bytes) {
  if (!bytes) return '';
  if (bytes < 1024) return `${bytes} o`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} Ko`;
  return `${(bytes / 1024 / 1024).toFixed(1)} Mo`;
}

function FileIcon({ mime }) {
  if (mime === 'application/pdf')
    return (
      <div className="w-10 h-10 rounded-lg bg-red-900/40 flex items-center justify-center shrink-0">
        <span className="text-red-400 text-xs font-bold">PDF</span>
      </div>
    );
  return (
    <div className="w-10 h-10 rounded-lg bg-blue-900/40 flex items-center justify-center shrink-0">
      <svg className="w-5 h-5 text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
      </svg>
    </div>
  );
}

export default function DocumentList({ documents, onDeleted }) {
  const [preview, setPreview] = useState(null);
  const [deleting, setDeleting] = useState(null);

  async function handleDelete(doc) {
    if (!confirm(`Supprimer "${doc.original_name}" ?`)) return;
    setDeleting(doc.id);
    try {
      await api.delete(`/documents/${doc.id}`);
      onDeleted?.(doc.id);
    } catch (err) {
      alert(err.response?.data?.error || 'Erreur lors de la suppression');
    } finally {
      setDeleting(null);
    }
  }

  if (!documents.length) {
    return (
      <div className="text-center py-20 text-gray-600">
        <svg className="w-12 h-12 mx-auto mb-3 opacity-30" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414A1 1 0 0121 9.414V19a2 2 0 01-2 2z" />
        </svg>
        <p>Aucun document trouvé</p>
      </div>
    );
  }

  return (
    <>
      <div className="divide-y divide-gray-800">
        {documents.map((doc) => (
          <div key={doc.id} className="flex items-center gap-4 py-3 px-1 hover:bg-gray-800/50 rounded-lg transition-colors group">
            <FileIcon mime={doc.mime_type} />
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-gray-200 truncate">{doc.original_name}</p>
              <div className="flex items-center gap-2 mt-1">
                <span className={`badge text-xs ${CATEGORY_COLORS[doc.category] || 'bg-gray-800 text-gray-400'}`}>
                  {doc.category}
                </span>
                <span className="text-xs text-gray-600">{formatDate(doc.created_at)}</span>
                {doc.size && <span className="text-xs text-gray-600">{formatSize(doc.size)}</span>}
                {doc.notes && <span className="text-xs text-gray-500 truncate max-w-xs">{doc.notes}</span>}
              </div>
            </div>
            <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
              <button
                onClick={() => setPreview(doc)}
                className="p-2 text-gray-400 hover:text-accent hover:bg-gray-700 rounded-lg transition-colors"
                title="Aperçu"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                  <path strokeLinecap="round" strokeLinejoin="round" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                </svg>
              </button>
              <a
                href={`/${doc.path}`}
                download={doc.original_name}
                className="p-2 text-gray-400 hover:text-blue-400 hover:bg-gray-700 rounded-lg transition-colors"
                title="Télécharger"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                </svg>
              </a>
              <button
                onClick={() => handleDelete(doc)}
                disabled={deleting === doc.id}
                className="p-2 text-gray-400 hover:text-red-400 hover:bg-gray-700 rounded-lg transition-colors disabled:opacity-50"
                title="Supprimer"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                </svg>
              </button>
            </div>
          </div>
        ))}
      </div>

      {preview && <DocumentPreview doc={preview} onClose={() => setPreview(null)} />}
    </>
  );
}
