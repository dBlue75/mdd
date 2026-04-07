import React from 'react';

export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, info) {
    console.error('ErrorBoundary caught:', error, info.componentStack);
  }

  render() {
    if (!this.state.hasError) return this.props.children;

    return (
      <div style={{
        display: 'flex', flexDirection: 'column', alignItems: 'center',
        justifyContent: 'center', minHeight: '100vh', background: '#F5F5F5',
        fontFamily: "'Trebuchet MS', sans-serif", padding: 32,
      }}>
        <div style={{
          background: '#FFFFFF', borderRadius: 12, padding: '40px 48px',
          maxWidth: 480, width: '100%', textAlign: 'center',
          boxShadow: '0 4px 24px rgba(2,128,144,.10)',
          border: '1px solid #D5E4E7',
        }}>
          <div style={{ fontSize: 40, marginBottom: 16 }}>⚠</div>
          <h2 style={{ color: '#028090', fontSize: 20, fontWeight: 700, marginBottom: 8 }}>
            Something went wrong
          </h2>
          <p style={{ color: '#5C7A83', fontSize: 14, marginBottom: 24 }}>
            An unexpected error occurred. Please try refreshing the page.
          </p>
          <button
            onClick={() => window.location.href = '/'}
            style={{
              background: '#028090', color: '#FFFFFF', border: 'none',
              borderRadius: 8, padding: '10px 24px', fontSize: 14,
              fontWeight: 600, cursor: 'pointer', fontFamily: "'Trebuchet MS', sans-serif",
              marginRight: 12,
            }}
          >
            Go to Home
          </button>
          <button
            onClick={() => window.location.reload()}
            style={{
              background: 'none', color: '#028090', border: '1.5px solid #028090',
              borderRadius: 8, padding: '10px 24px', fontSize: 14,
              fontWeight: 600, cursor: 'pointer', fontFamily: "'Trebuchet MS', sans-serif",
            }}
          >
            Refresh
          </button>
        </div>
      </div>
    );
  }
}
