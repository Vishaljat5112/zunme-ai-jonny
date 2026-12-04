import React, { useState, useMemo, useEffect } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  Search,
  Bookmark,
  Copy,
  Trash2,
  Eye,
  Check,
  X,
  ExternalLink,
  Globe,
  Tag,
  AlertTriangle,
  Folder,
  FolderPlus,
  Plus,
  Pencil,
  RefreshCw,
  FileEdit
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { LibraryCategory, SavedLibraryItem } from '../types';
import './LibraryPage.css';

export const LibraryPage: React.FC = () => {
  const navigate = useNavigate();
  const {
    user,
    libraryItems,
    libraryFolders,
    isLibraryLoading,
    libraryError,
    refreshLibrary,
    saveToLibrary,
    updateLibraryItem,
    deleteFromLibrary,
    createLibraryFolder,
    showToast
  } = useApp();

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<LibraryCategory>('ALL');
  const [selectedFolderId, setSelectedFolderId] = useState<string>('ALL');
  const [sortBy, setSortBy] = useState<'newest' | 'oldest' | 'title'>('newest');

  const [viewingItem, setViewingItem] = useState<SavedLibraryItem | null>(null);
  const [deletingItem, setDeletingItem] = useState<SavedLibraryItem | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newType, setNewType] = useState<'TEXT' | 'RESEARCH' | 'MARKETING'>('TEXT');
  const [newContent, setNewContent] = useState('');
  const [newFolderId, setNewFolderId] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [editingItem, setEditingItem] = useState<SavedLibraryItem | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editContent, setEditContent] = useState('');
  const [editFolderId, setEditFolderId] = useState<string>('');

  const [showFolderModal, setShowFolderModal] = useState(false);
  const [folderName, setFolderName] = useState('');

  useEffect(() => {
    if (user) {
      refreshLibrary();
    }
  }, [user, refreshLibrary]);

  // Filter & Sort items
  const filteredItems = useMemo(() => {
    const base = libraryItems.filter((item) => {
      const matchesCategory =
        selectedCategory === 'ALL' || item.contentType === selectedCategory;
      const matchesFolder =
        selectedFolderId === 'ALL' ||
        (selectedFolderId === 'UNFILED' ? !item.folderId : item.folderId === selectedFolderId);
      const q = searchQuery.toLowerCase();
      const matchesSearch =
        !q ||
        item.title.toLowerCase().includes(q) ||
        item.previewText.toLowerCase().includes(q) ||
        item.content.toLowerCase().includes(q);
      return matchesCategory && matchesFolder && matchesSearch;
    });

    return [...base].sort((a, b) => {
      if (sortBy === 'title') return a.title.localeCompare(b.title);
      const ta = new Date(a.createdAt).getTime() || 0;
      const tb = new Date(b.createdAt).getTime() || 0;
      return sortBy === 'oldest' ? ta - tb : tb - ta;
    });
  }, [libraryItems, selectedCategory, selectedFolderId, searchQuery, sortBy]);

  const counts = useMemo<Record<string, number>>(() => {
    return {
      ALL: libraryItems.length,
      TEXT: libraryItems.filter((i) => i.contentType === 'TEXT').length,
      RESEARCH: libraryItems.filter((i) => i.contentType === 'RESEARCH').length,
      MARKETING: libraryItems.filter((i) => i.contentType === 'MARKETING').length,
      OFFICE: libraryItems.filter((i) => i.contentType === 'OFFICE').length,
      CHART: libraryItems.filter((i) => i.contentType === 'CHART').length
    };
  }, [libraryItems]);

  const handleCopy = (id: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    showToast('Copied to clipboard', 'info');
    setTimeout(() => setCopiedId(null), 2000);
  };

  const confirmDelete = async () => {
    if (!deletingItem) return;
    const ok = await deleteFromLibrary(deletingItem.id);
    if (ok) {
      if (viewingItem?.id === deletingItem.id) {
        setViewingItem(null);
      }
      setDeletingItem(null);
    }
  };

  const handleCreateItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || !newContent.trim()) return;
    setIsSubmitting(true);
    const ok = await saveToLibrary({
      title: newTitle.trim(),
      contentType: newType,
      content: newContent.trim(),
      previewText: newContent.trim().slice(0, 160),
      folderId: newFolderId || null,
      tags: [newType]
    });
    setIsSubmitting(false);
    if (ok) {
      setNewTitle('');
      setNewContent('');
      setNewFolderId('');
      setShowCreateModal(false);
    }
  };

  const openEditModal = (item: SavedLibraryItem) => {
    setEditingItem(item);
    setEditTitle(item.title);
    setEditContent(item.content);
    setEditFolderId(item.folderId || '');
  };

  const handleEditItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingItem || !editTitle.trim()) return;
    setIsSubmitting(true);
    const isProtectedStruct = editingItem.contentType === 'CHART' || editingItem.contentType === 'OFFICE';
    const ok = await updateLibraryItem(editingItem.id, {
      title: editTitle.trim(),
      ...(isProtectedStruct ? {} : {
        content: editContent,
        previewText: editContent.slice(0, 160)
      }),
      folderId: editFolderId || null
    });
    setIsSubmitting(false);
    if (ok) {
      setEditingItem(null);
    }
  };

  const handleCreateFolder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!folderName.trim()) return;
    setIsSubmitting(true);
    const created = await createLibraryFolder(folderName.trim());
    setIsSubmitting(false);
    if (created) {
      setFolderName('');
      setShowFolderModal(false);
    }
  };

  const getBadgeClass = (type: string) => {
    if (type === 'RESEARCH') return 'badge-primary';
    if (type === 'MARKETING') return 'badge-success';
    return 'badge-neutral';
  };

  return (
    <div className="library-page">
      <div className="library-header-area" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '12px' }}>
        <div>
          <h1 className="library-title">My Saved Library</h1>
          <p className="library-desc">
            Your personal repository of curated AI conversations, research summaries, charts, and saved drafts.
          </p>
        </div>
        {user && (
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={() => setShowFolderModal(true)}
            >
              <FolderPlus size={14} />
              <span>New Folder</span>
            </button>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => setShowCreateModal(true)}
            >
              <Plus size={14} />
              <span>New Note</span>
            </button>
          </div>
        )}
      </div>

      {/* Folder & Sort Bar */}
      {user && (
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px', marginBottom: '14px' }}>
          <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', alignItems: 'center' }}>
            <button
              type="button"
              className={`filter-pill ${selectedFolderId === 'ALL' ? 'active' : ''}`}
              onClick={() => setSelectedFolderId('ALL')}
            >
              <Folder size={13} />
              <span>All Folders</span>
            </button>
            <button
              type="button"
              className={`filter-pill ${selectedFolderId === 'UNFILED' ? 'active' : ''}`}
              onClick={() => setSelectedFolderId('UNFILED')}
            >
              <span>Unfiled</span>
            </button>
            {libraryFolders.map((fld) => (
              <button
                key={fld.id}
                type="button"
                className={`filter-pill ${selectedFolderId === fld.id ? 'active' : ''}`}
                onClick={() => setSelectedFolderId(fld.id)}
              >
                <Folder size={13} color={fld.color || '#6E56CF'} />
                <span>{fld.name}</span>
              </button>
            ))}
          </div>

          <select
            className="input-field"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as 'newest' | 'oldest' | 'title')}
            style={{ width: 'auto', minWidth: '150px', height: '34px', fontSize: '12.5px' }}
            aria-label="Sort library items"
          >
            <option value="newest">Sort: Newest First</option>
            <option value="oldest">Sort: Oldest First</option>
            <option value="title">Sort: Title (A-Z)</option>
          </select>
        </div>
      )}

      {/* Toolbar: Search & Category Filters */}
      <div className="library-toolbar">
        <div className="library-search-box" style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
          <Search size={16} />
          <input
            type="text"
            className="input-field library-search-input"
            placeholder="Search saved items by keyword..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            style={{ paddingRight: searchQuery ? '32px' : undefined }}
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              style={{
                position: 'absolute',
                right: '8px',
                background: 'none',
                border: 'none',
                cursor: 'pointer',
                color: '#8C97B0',
                display: 'flex',
                alignItems: 'center',
                padding: '4px'
              }}
              title="Clear search query"
            >
              <X size={14} />
            </button>
          )}
        </div>

        <div className="category-filter-pills" role="tablist">
          {(['ALL', 'TEXT', 'RESEARCH', 'MARKETING', 'OFFICE', 'CHART'] as LibraryCategory[]).map((cat) => (
            <button
              key={cat}
              type="button"
              className={`filter-pill ${selectedCategory === cat ? 'active' : ''}`}
              onClick={() => setSelectedCategory(cat)}
            >
              <span>{cat === 'ALL' ? 'All Items' : cat.charAt(0) + cat.slice(1).toLowerCase()}</span>
              <span className="badge badge-neutral" style={{ padding: '1px 6px', fontSize: '10px' }}>
                {counts[cat] || 0}
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* Grid of Saved Cards or Loading/Error/Empty States */}
      {!user ? (
        <div
          style={{
            textAlign: 'center',
            padding: '56px 24px',
            backgroundColor: '#FFFFFF',
            borderRadius: '16px',
            border: '1px solid #E8ECF5'
          }}
        >
          <Bookmark size={32} color="#6E56CF" style={{ margin: '0 auto 12px' }} />
          <h3 style={{ fontSize: '18px', fontWeight: '800', color: '#111625', marginBottom: '8px' }}>
            Sign in to access your Saved Library
          </h3>
          <p style={{ fontSize: '13.5px', color: '#5F6B85', maxWidth: '420px', margin: '0 auto 20px' }}>
            Your saved notes, folders, and EgoLytics charts are securely persisted per user account.
          </p>
          <NavLink to="/login" className="btn btn-primary btn-sm">
            Sign In
          </NavLink>
        </div>
      ) : isLibraryLoading && libraryItems.length === 0 ? (
        <div style={{ textAlign: 'center', padding: '56px 24px', backgroundColor: '#FFFFFF', borderRadius: '16px', border: '1px solid #E8ECF5' }}>
          <p style={{ fontSize: '14px', color: '#5F6B85', fontWeight: 600 }}>Loading your library from database...</p>
        </div>
      ) : libraryError ? (
        <div style={{ textAlign: 'center', padding: '56px 24px', backgroundColor: '#FFFFFF', borderRadius: '16px', border: '1px solid #FECACA' }}>
          <AlertTriangle size={28} color="#EF4444" style={{ margin: '0 auto 12px' }} />
          <h3 style={{ fontSize: '17px', fontWeight: '700', color: '#111625', marginBottom: '6px' }}>Failed to load library</h3>
          <p style={{ fontSize: '13.5px', color: '#5F6B85', marginBottom: '16px' }}>{libraryError}</p>
          <button type="button" className="btn btn-primary btn-sm" onClick={refreshLibrary}>
            <RefreshCw size={14} />
            <span>Retry</span>
          </button>
        </div>
      ) : filteredItems.length === 0 ? (
        <div
          style={{
            textAlign: 'center',
            padding: '64px 24px',
            backgroundColor: '#FFFFFF',
            borderRadius: '16px',
            border: '1px solid #E8ECF5',
            boxShadow: '0 4px 20px rgba(0,0,0,0.02)'
          }}
        >
          {libraryItems.length === 0 ? (
            /* Case 1: Total library empty */
            <div>
              <div
                style={{
                  width: '56px',
                  height: '56px',
                  borderRadius: '16px',
                  background: '#F5EFFF',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  margin: '0 auto 16px'
                }}
              >
                <Bookmark size={28} color="#6E56CF" />
              </div>
              <h3 style={{ fontSize: '18px', fontWeight: '800', color: '#111625', marginBottom: '8px' }}>
                Your Library is Empty
              </h3>
              <p style={{ fontSize: '13.5px', color: '#5F6B85', maxWidth: '440px', margin: '0 auto 20px', lineHeight: '1.5' }}>
                You haven't saved any conversational research or content blueprints yet. Generate content or run verified web searches and click "Save to Library" to curate your repository.
              </p>
              <div style={{ display: 'flex', justifyContent: 'center', gap: '10px' }}>
                <NavLink to="/user/chat" className="btn btn-outline btn-sm">
                  Start AI Chat
                </NavLink>
                <NavLink to="/user/builders" className="btn btn-primary btn-sm">
                  Explore Content Blueprints
                </NavLink>
              </div>
            </div>
          ) : searchQuery ? (
            /* Case 2: No search matches */
            <div>
              <div
                style={{
                  width: '56px',
                  height: '56px',
                  borderRadius: '16px',
                  background: '#F5EFFF',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  margin: '0 auto 16px'
                }}
              >
                <Search size={28} color="#6E56CF" />
              </div>
              <h3 style={{ fontSize: '18px', fontWeight: '800', color: '#111625', marginBottom: '8px' }}>
                No Results for "{searchQuery}"
              </h3>
              <p style={{ fontSize: '13.5px', color: '#5F6B85', maxWidth: '420px', margin: '0 auto 20px', lineHeight: '1.5' }}>
                No saved items match your search term{selectedCategory !== 'ALL' ? ` within the ${selectedCategory} category` : ''}. Check for spelling errors or try resetting filters.
              </p>
              <div style={{ display: 'flex', justifyContent: 'center', gap: '10px' }}>
                <button
                  className="btn btn-primary btn-sm"
                  onClick={() => setSearchQuery('')}
                >
                  Clear Search Query
                </button>
                {selectedCategory !== 'ALL' && (
                  <button
                    className="btn btn-outline btn-sm"
                    onClick={() => {
                      setSelectedCategory('ALL');
                      setSearchQuery('');
                    }}
                  >
                    Reset All Filters
                  </button>
                )}
              </div>
            </div>
          ) : (
            /* Case 3: Category with 0 items */
            <div>
              <div
                style={{
                  width: '56px',
                  height: '56px',
                  borderRadius: '16px',
                  background: '#F5EFFF',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  margin: '0 auto 16px'
                }}
              >
                <Tag size={28} color="#6E56CF" />
              </div>
              <h3 style={{ fontSize: '18px', fontWeight: '800', color: '#111625', marginBottom: '8px' }}>
                No Items in {selectedCategory === 'TEXT' ? 'Text Drafts' : selectedCategory === 'RESEARCH' ? 'Research Summaries' : 'Marketing Copy'}
              </h3>
              <p style={{ fontSize: '13.5px', color: '#5F6B85', maxWidth: '420px', margin: '0 auto 20px', lineHeight: '1.5' }}>
                You have {counts.ALL} other saved items in your library, but none under category "{selectedCategory}".
              </p>
              <button
                className="btn btn-primary btn-sm"
                onClick={() => setSelectedCategory('ALL')}
              >
                View All Saved Items ({counts.ALL})
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="library-cards-grid">
          {filteredItems.map((item) => (
            <div key={item.id} className="library-item-card">
              <div className="card-top-meta">
                <span className={`badge ${getBadgeClass(item.contentType)}`}>
                  {item.contentType}
                </span>
                <span className="card-date">
                  {new Date(item.createdAt).toLocaleDateString('en-US', {
                    month: 'short',
                    day: 'numeric',
                    year: 'numeric'
                  })}
                </span>
              </div>

              <h3 className="card-item-title" title={item.title}>
                {item.title}
              </h3>

              <p className="card-preview-body">{item.previewText}</p>

              <div className="card-actions-bar">
                <button
                  className="btn btn-outline btn-sm"
                  onClick={() => setViewingItem(item)}
                >
                  <Eye size={13} />
                  <span>View</span>
                </button>

                {item.contentType === 'OFFICE' &&
                  ((item.sourceMetadata as Record<string, unknown> | undefined)?.officeSubtype === 'WORD_PROCESSOR' ||
                    item.tags?.includes('WordProcessor')) && (
                    <button
                      className="btn btn-primary btn-sm"
                      onClick={() => navigate(`/user/office/word-processor/${item.id}`)}
                    >
                      <FileEdit size={13} />
                      <span>Open in Word Processor</span>
                    </button>
                  )}

                <div className="flex items-center gap-1">
                  <button
                    className="btn btn-ghost btn-sm"
                    onClick={() => handleCopy(item.id, item.content)}
                    title="Copy content"
                    style={{ padding: '6px' }}
                  >
                    {copiedId === item.id ? (
                      <Check size={14} color="var(--color-success)" />
                    ) : (
                      <Copy size={14} />
                    )}
                  </button>

                  <button
                    className="btn btn-ghost btn-sm"
                    onClick={() => openEditModal(item)}
                    title="Rename or move to folder"
                    style={{ padding: '6px' }}
                  >
                    <Pencil size={14} />
                  </button>

                  <button
                    className="btn btn-ghost btn-sm"
                    onClick={() => setDeletingItem(item)}
                    title="Delete item"
                    style={{ padding: '6px', color: 'var(--color-error)' }}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Item Detail View Modal */}
      {viewingItem && (
        <div className="modal-backdrop" onClick={() => setViewingItem(null)}>
          <div
            className="modal-container"
            style={{ maxWidth: '720px' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-header-row">
              <div className="flex items-center gap-2">
                <span className={`badge ${getBadgeClass(viewingItem.contentType)}`}>
                  {viewingItem.contentType}
                </span>
                <h3 style={{ fontSize: '17px', fontWeight: '700' }}>
                  {viewingItem.title}
                </h3>
              </div>
              <button
                className="btn-ghost"
                onClick={() => setViewingItem(null)}
                aria-label="Close modal"
              >
                <X size={18} />
              </button>
            </div>

            <div className="modal-body-scroll">
              <div className="modal-body-text">{viewingItem.content}</div>

              {/* Verified Sources display if present */}
              {Array.isArray(viewingItem.sourceMetadata) && viewingItem.sourceMetadata.length > 0 && (
                <div className="modal-sources-box">
                  <h4 style={{ fontSize: '13px', fontWeight: '600', marginBottom: '8px' }}>
                    Referenced Verified Sources ({viewingItem.sourceMetadata.length})
                  </h4>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    {viewingItem.sourceMetadata.map((src) => (
                      <a
                        key={src.id}
                        href={src.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          padding: '8px 12px',
                          backgroundColor: '#FFFFFF',
                          borderRadius: '6px',
                          border: '1px solid var(--color-border)',
                          fontSize: '13px',
                          textDecoration: 'none'
                        }}
                      >
                        <span style={{ fontWeight: '500', color: 'var(--color-text-primary)' }}>
                          {src.title}
                        </span>
                        <ExternalLink size={13} color="var(--color-primary)" />
                      </a>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="modal-footer-row">
              <button
                className="btn btn-outline btn-sm"
                onClick={() => handleCopy(viewingItem.id, viewingItem.content)}
              >
                {copiedId === viewingItem.id ? (
                  <>
                    <Check size={14} color="var(--color-success)" />
                    <span>Copied Content</span>
                  </>
                ) : (
                  <>
                    <Copy size={14} />
                    <span>Copy Full Content</span>
                  </>
                )}
              </button>

              <button
                className="btn btn-secondary btn-sm"
                onClick={() => setViewingItem(null)}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deletingItem && (
        <div className="modal-backdrop" onClick={() => setDeletingItem(null)}>
          <div
            className="modal-container"
            style={{ maxWidth: '440px', padding: '24px' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-3" style={{ marginBottom: '14px' }}>
              <div
                style={{
                  width: '36px',
                  height: '36px',
                  borderRadius: '50%',
                  backgroundColor: 'var(--color-error-light)',
                  color: 'var(--color-error)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center'
                }}
              >
                <AlertTriangle size={18} />
              </div>
              <h3 style={{ fontSize: '17px', fontWeight: '700' }}>Confirm Deletion</h3>
            </div>

            <p style={{ fontSize: '13.5px', color: 'var(--color-text-secondary)', marginBottom: '16px' }}>
              Are you sure you want to permanently delete <strong>{deletingItem.title}</strong>? This action cannot be undone.
            </p>

            {(deletingItem.contentType === 'CHART' || deletingItem.contentType === 'OFFICE') && (
              <div style={{ padding: '10px 12px', background: '#FEF3C7', borderRadius: '8px', fontSize: '12.5px', color: '#92400E', marginBottom: '18px' }}>
                <strong>Warning:</strong> This is a saved <strong>{deletingItem.contentType}</strong> asset. Deleting it will permanently remove it from your {deletingItem.contentType === 'CHART' ? 'EgoLytics BFOV Charts' : 'Office Documents'} workspace.
              </div>
            )}

            <div className="flex justify-end gap-2">
              <button
                className="btn btn-secondary btn-sm"
                onClick={() => setDeletingItem(null)}
              >
                Cancel
              </button>
              <button
                className="btn btn-danger btn-sm"
                onClick={confirmDelete}
              >
                Delete Item
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Create Note Modal */}
      {showCreateModal && (
        <div className="modal-backdrop" onClick={() => setShowCreateModal(false)}>
          <div className="modal-container" style={{ maxWidth: '520px', padding: '24px' }} onClick={(e) => e.stopPropagation()}>
            <h3 style={{ fontSize: '17px', fontWeight: '700', marginBottom: '14px' }}>Save New Library Item</h3>
            <form onSubmit={handleCreateItem}>
              <div className="form-group">
                <label className="form-label">Title</label>
                <input type="text" className="input-field" value={newTitle} onChange={(e) => setNewTitle(e.target.value)} required />
              </div>
              <div className="grid" style={{ gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div className="form-group">
                  <label className="form-label">Category</label>
                  <select className="input-field" value={newType} onChange={(e) => setNewType(e.target.value as 'TEXT' | 'RESEARCH' | 'MARKETING')}>
                    <option value="TEXT">TEXT</option>
                    <option value="RESEARCH">RESEARCH</option>
                    <option value="MARKETING">MARKETING</option>
                  </select>
                </div>
                <div className="form-group">
                  <label className="form-label">Folder (Optional)</label>
                  <select className="input-field" value={newFolderId} onChange={(e) => setNewFolderId(e.target.value)}>
                    <option value="">Unfiled</option>
                    {libraryFolders.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
                  </select>
                </div>
              </div>
              <div className="form-group">
                <label className="form-label">Content</label>
                <textarea className="input-field" rows={5} value={newContent} onChange={(e) => setNewContent(e.target.value)} required />
              </div>
              <div className="flex justify-end gap-2">
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => setShowCreateModal(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary btn-sm" disabled={isSubmitting}>
                  {isSubmitting ? 'Saving...' : 'Save Item'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Rename / Edit / Move Modal */}
      {editingItem && (
        <div className="modal-backdrop" onClick={() => setEditingItem(null)}>
          <div className="modal-container" style={{ maxWidth: '520px', padding: '24px' }} onClick={(e) => e.stopPropagation()}>
            <h3 style={{ fontSize: '17px', fontWeight: '700', marginBottom: '14px' }}>Edit Library Item</h3>
            <form onSubmit={handleEditItem}>
              <div className="form-group">
                <label className="form-label">Title</label>
                <input type="text" className="input-field" value={editTitle} onChange={(e) => setEditTitle(e.target.value)} required />
              </div>
              <div className="form-group">
                <label className="form-label">Folder</label>
                <select className="input-field" value={editFolderId} onChange={(e) => setEditFolderId(e.target.value)}>
                  <option value="">Unfiled</option>
                  {libraryFolders.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
                </select>
              </div>
              {editingItem.contentType !== 'CHART' && editingItem.contentType !== 'OFFICE' && (
                <div className="form-group">
                  <label className="form-label">Content</label>
                  <textarea className="input-field" rows={5} value={editContent} onChange={(e) => setEditContent(e.target.value)} />
                </div>
              )}
              <div className="flex justify-end gap-2">
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => setEditingItem(null)}>Cancel</button>
                <button type="submit" className="btn btn-primary btn-sm" disabled={isSubmitting}>
                  {isSubmitting ? 'Updating...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Create Folder Modal */}
      {showFolderModal && (
        <div className="modal-backdrop" onClick={() => setShowFolderModal(false)}>
          <div className="modal-container" style={{ maxWidth: '400px', padding: '24px' }} onClick={(e) => e.stopPropagation()}>
            <h3 style={{ fontSize: '17px', fontWeight: '700', marginBottom: '14px' }}>Create Library Folder</h3>
            <form onSubmit={handleCreateFolder}>
              <div className="form-group">
                <label className="form-label">Folder Name</label>
                <input type="text" className="input-field" value={folderName} onChange={(e) => setFolderName(e.target.value)} placeholder="e.g. Q4 Research" required />
              </div>
              <div className="flex justify-end gap-2">
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => setShowFolderModal(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary btn-sm" disabled={isSubmitting}>
                  {isSubmitting ? 'Creating...' : 'Create Folder'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
