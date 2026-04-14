import React, { useState, useCallback } from 'react';
import { useDropzone } from 'react-dropzone';
import api from '../../api/client';

const ENTITIES = ['Perso', 'Ali Baba Kebab'];

const MONTH_NAMES = [
  'Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin',
  'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre',
];

export default function UploadStatement({ onSaved }) {
  const [entity, setEntity] = useState('Perso');
  const [step, setStep] = useState('idle'); // idle | extracting | review | saving
  const [extracted, setExtracted] = useState([]);
  const [documentId, setDocumentId] = useState(null);
  const [error, setError] = useState('');
  const [editRow, setEditRow] = useState(null);

  const onDrop = useCallback(async (files) => {
    if (!files.length) return;
    setError('');
    setStep('extracting');
    try {
      const formData = new FormData();
      formData.append('file', files[0]);
      const { data } = await api.post('/finances/extract', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setExtracted(data.entries.map((e, i) => ({ ...e, _id: i })));
      setDocumentId(data.documentId);
      setStep('review');
    } catch (err) {
      setError(err.response?.data?.error || err.message || 'Erreur extraction');
      setStep('idle');
    }
  }, []);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: { 'application/pdf': [], 'image/*': [] },
    multiple: false,
    disabled: step !== 'idle',
  });

  async function handleSave() {
    setStep('saving');
    try {
      const { data } = await api.post('/finances/extract/save', {
        entries: extracted,
        entity,
        documentId,
      });
      onSaved?.(data);
      setStep('idle');
      setExtracted([]);
      setDocumentId(null);
    } catch (err) {
      setError(err.response?.data?.error || 'Erreur lors de la sauvegarde');
      setStep('review');
    }
  }

  function toggleType(id) {
    setExtracted((prev) =>
      prev.map((e) => (e._id === id ? { ...e, type: e.type === 'in' ? 'out' : 'in' } : e))
    );
  }

  function removeEntry(id) {
    setExtracted((prev) => prev.filter((e) => e._id !== id));
  }

  if (step === 'review' || step === 'saving') {
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm font-medium text-gray-200">{extracted.length} opérations extraites</p>
            <p className="text-xs text-gray-500 mt-0.5">Vérifiez et corrigez avant d'importer</p>
          </div>
          <div className="flex gap-2">
            <select className="select text-sm w-44" value={entity} onChange={(e) => setEntity(e.target.value)}>
              {ENTITIES.map((en) => <option key={en}>{en}</option>)}
            </select>
            <button onClick={() => { setStep('idle'); setExtracted([]); }} className="btn-ghost text-sm">
              Annuler
            </button>
            <button onClick={handleSave} disabled={step === 'saving' || !extracted.length} className="btn-accent text-sm">
              {step === 'saving' ? 'Importation...' : `Importer (${extracted.length})`}
            </button>
          </div>
        </div>

        <div className="overflow-x-auto rounded-xl border border-gray-800">
          <table className="w-full text-sm">
            <thead className="bg-gray-800/60">
              <tr>
                <th className="text-left text-xs text-gray-500 font-medium px-3 py-2">Date</th>
                <th className="text-left text-xs text-gray-500 font-medium px-3 py-2">Libellé</th>
                <th className="text-left text-xs text-gray-500 font-medium px-3 py-2">Type</th>
                <th className="text-right text-xs text-gray-500 font-medium px-3 py-2">Montant</th>
                <th className="px-3 py-2" />
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-800">
              {extracted.map((e) => (
                <tr key={e._id} className="hover:bg-gray-800/30">
                  <td className="px-3 py-2 text-gray-400 whitespace-nowrap">{e.date}</td>
                  <td className="px-3 py-2 text-gray-200 max-w-xs truncate">{e.label}</td>
                  <td className="px-3 py-2">
                    <button
                      onClick={() => toggleType(e._id)}
                      className={`badge text-xs cursor-pointer ${
                        e.type === 'in'
                          ? 'bg-green-900/50 text-green-300'
                          : 'bg-red-900/50 text-red-300'
                      }`}
                    >
                      {e.type === 'in' ? 'Entrée' : 'Sortie'}
                    </button>
                  </td>
                  <td className={`px-3 py-2 text-right font-medium ${e.type === 'in' ? 'text-green-400' : 'text-red-400'}`}>
                    {Number(e.amount).toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' })}
                  </td>
                  <td className="px-3 py-2 text-right">
                    <button onClick={() => removeEntry(e._id)} className="text-gray-600 hover:text-red-400 transition-colors">
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                      </svg>
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {error && <p className="text-red-400 text-sm">{error}</p>}
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <p className="text-xs text-gray-500">
        Importez un relevé bancaire ou une facture (PDF ou image). L'IA extraira automatiquement les opérations.
      </p>
      <div
        {...getRootProps()}
        className={`border-2 border-dashed rounded-xl p-6 text-center cursor-pointer transition-colors ${
          isDragActive ? 'border-accent bg-accent/10' : 'border-gray-700 hover:border-accent/60'
        } ${step === 'extracting' ? 'opacity-60 cursor-wait' : ''}`}
      >
        <input {...getInputProps()} />
        {step === 'extracting' ? (
          <div className="flex flex-col items-center gap-3 text-accent">
            <div className="w-6 h-6 border-2 border-accent border-t-transparent rounded-full animate-spin" />
            <p className="text-sm font-medium">Extraction en cours via Claude AI...</p>
          </div>
        ) : (
          <>
            <svg className="w-8 h-8 mx-auto mb-2 text-gray-600" fill="none" stroke="currentColor" strokeWidth={1.4} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
            </svg>
            <p className="text-sm text-gray-400">
              {isDragActive ? 'Déposez le fichier ici...' : 'Glissez un relevé bancaire (PDF/image)'}
            </p>
          </>
        )}
      </div>
      {error && <p className="text-red-400 text-sm bg-red-950 border border-red-800 rounded-lg px-3 py-2">{error}</p>}
    </div>
  );
}
