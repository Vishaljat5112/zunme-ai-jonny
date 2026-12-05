import React from 'react';
import { useParams } from 'react-router-dom';
import { FileEdit } from 'lucide-react';
import { DocumentCanvas } from '../../components/studio/DocumentCanvas';
import '../../styles/dashboard.css';
import '../../components/studio/StudioStyles.css';

export const DocumentEditorPage: React.FC = () => {
  const { documentId } = useParams<{ documentId?: string }>();

  return (
    <div className="dashboard-page-container" style={{ maxWidth: '1440px', margin: '0 auto', width: '100%' }}>
      {/* Header */}
      <div className="dashboard-header" style={{ marginBottom: '16px' }}>
        <div className="dashboard-title-group">
          <h1>
            <FileEdit size={26} color="#6E56CF" />
            AI Lytics for Office — Word Processor
          </h1>
          <p className="dashboard-subtitle">
            Structured rich-text word processor with Word-style ribbon controls, tables, permanent media storage, auto-save, and My Library integration.
          </p>
        </div>
      </div>

      {/* Main Canvas Component */}
      <DocumentCanvas initialDocumentId={documentId} />
    </div>
  );
};
