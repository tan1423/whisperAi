import React, { useState } from 'react';
import './TranscriptionList.css';

const TranscriptionList = ({ transcriptions, onDelete }) => {
  const [summarizing, setSummarizing] = useState({});
  const [summaries, setSummaries] = useState({});

  const formatDate = (date) => {
    return new Date(date).toLocaleString();
  };

  const handleExport = async (id, format) => {
    try {
      const response = await fetch(`/api/transcriptions/${id}/export?format=${format}`);
      if (!response.ok) throw new Error('Export failed');

      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `transcription-${id}.${format}`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
    } catch (error) {
      console.error('Export error:', error);
      alert('Failed to export transcription. Please try again.');
    }
  };

  const handleSummarize = async (id, text) => {
    if (summaries[id]) {
      setSummaries(prev => {
        const newSummaries = { ...prev };
        delete newSummaries[id];
        return newSummaries;
      });
      return;
    }

    setSummarizing(prev => ({ ...prev, [id]: true }));
    try {
      const response = await fetch(`/api/transcriptions/${id}/summarize`, {
        method: 'POST',
      });
      if (!response.ok) throw new Error('Summarization failed');

      const data = await response.json();
      setSummaries(prev => ({ ...prev, [id]: data.summary }));
    } catch (error) {
      console.error('Summarize error:', error);
      alert('Failed to summarize transcription. Please try again.');
    } finally {
      setSummarizing(prev => {
        const newSummarizing = { ...prev };
        delete newSummarizing[id];
        return newSummarizing;
      });
    }
  };

  return (
    <div className="transcription-list">
      <div className="list-header">
        <h2>Transcriptions</h2>
        {transcriptions.length > 0 && (
          <span className="transcription-count">{transcriptions.length} items</span>
        )}
      </div>

      {transcriptions.length === 0 ? (
        <div className="empty-state">
          <div className="empty-icon">🎤</div>
          <h3>No transcriptions yet</h3>
          <p>Start recording to see your speech converted to text</p>
        </div>
      ) : (
        <div className="transcription-items">
          {transcriptions.map((transcription) => (
            <div key={transcription._id} className="transcription-item">
              <div className="item-header">
                <div className="item-timestamp">
                  <span className="timestamp-icon">🕐</span>
                  {formatDate(transcription.timestamp || transcription.createdAt)}
                </div>
                <div className="item-actions">
                  <button
                    className="action-btn summarize"
                    onClick={() => handleSummarize(transcription._id, transcription.text)}
                    disabled={summarizing[transcription._id]}
                  >
                    <span className="action-btn-icon">
                      {summarizing[transcription._id] ? '⏳' : summaries[transcription._id] ? '👁️' : '✨'}
                    </span>
                    <span>{summarizing[transcription._id] ? 'Processing...' : summaries[transcription._id] ? 'Hide' : 'Summarize'}</span>
                  </button>
                  <button
                    className="action-btn export-txt"
                    onClick={() => handleExport(transcription._id, 'txt')}
                  >
                    <span className="action-btn-icon">📄</span>
                    <span>TXT</span>
                  </button>
                  <button
                    className="action-btn export-docx"
                    onClick={() => handleExport(transcription._id, 'docx')}
                  >
                    <span className="action-btn-icon">📑</span>
                    <span>DOCX</span>
                  </button>
                  <button
                    className="action-btn delete"
                    onClick={() => onDelete(transcription._id)}
                  >
                    <span className="action-btn-icon">🗑️</span>
                  </button>
                </div>
              </div>

              {/* Summary Section */}
              {summarizing[transcription._id] && (
                <div className="summary-loading">
                  <div className="mini-spinner"></div>
                  <span>Generating AI summary...</span>
                </div>
              )}

              {summaries[transcription._id] && !summarizing[transcription._id] && (
                <div className="summary-section">
                  <div className="summary-header">
                    <span className="summary-icon">✨</span>
                    AI Summary
                  </div>
                  <p className="summary-text">{summaries[transcription._id]}</p>
                </div>
              )}

              {/* Transcription Text */}
              <div className="transcription-text">
                {transcription.text}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default TranscriptionList;
