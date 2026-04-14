import React, { useState } from 'react';
import { Document, Page, pdfjs } from 'react-pdf';
import 'react-pdf/dist/Page/AnnotationLayer.css';
import 'react-pdf/dist/Page/TextLayer.css';

pdfjs.GlobalWorkerOptions.workerSrc = `//unpkg.com/pdfjs-dist@${pdfjs.version}/build/pdf.worker.min.mjs`;

export default function DocumentPreview({ doc, onClose }) {
  const [numPages, setNumPages] = useState(null);
  const [pageNumber, setPageNumber] = useState(1);
  const isPdf = doc.mime_type === 'application/pdf';
  const url = `/${doc.path}`;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
      <div className="bg-gray-900 rounded-2xl w-full max-w-4xl max-h-[90vh] flex flex-col border border-gray-800 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-800 shrink-0">
          <div>
            <p className="font-medium text-gray-100 truncate max-w-md">{doc.original_name}</p>
            <p className="text-xs text-gray-500 mt-0.5">{doc.category}</p>
          </div>
          <div className="flex items-center gap-2">
            <a
              href={url}
              download={doc.original_name}
              className="btn-ghost text-sm"
            >
              Télécharger
            </a>
            <button onClick={onClose} className="btn-ghost text-sm">
              Fermer
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto flex items-start justify-center p-6 bg-gray-950">
          {isPdf ? (
            <div className="flex flex-col items-center gap-4">
              <Document
                file={url}
                onLoadSuccess={({ numPages }) => setNumPages(numPages)}
                loading={<div className="text-gray-500 py-20">Chargement du PDF...</div>}
                error={<div className="text-red-400 py-20">Erreur de chargement du PDF</div>}
              >
                <Page
                  pageNumber={pageNumber}
                  width={Math.min(window.innerWidth - 80, 760)}
                  renderTextLayer
                  renderAnnotationLayer
                />
              </Document>
              {numPages > 1 && (
                <div className="flex items-center gap-3 bg-gray-900 px-4 py-2 rounded-lg">
                  <button
                    onClick={() => setPageNumber((p) => Math.max(1, p - 1))}
                    disabled={pageNumber <= 1}
                    className="btn-ghost text-sm py-1 px-2 disabled:opacity-40"
                  >
                    ←
                  </button>
                  <span className="text-sm text-gray-400">
                    Page {pageNumber} / {numPages}
                  </span>
                  <button
                    onClick={() => setPageNumber((p) => Math.min(numPages, p + 1))}
                    disabled={pageNumber >= numPages}
                    className="btn-ghost text-sm py-1 px-2 disabled:opacity-40"
                  >
                    →
                  </button>
                </div>
              )}
            </div>
          ) : (
            <img
              src={url}
              alt={doc.original_name}
              className="max-w-full max-h-full object-contain rounded-lg"
            />
          )}
        </div>
      </div>
    </div>
  );
}
