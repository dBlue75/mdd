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
        justifyContent: 'center', minHeight: '100vh', background: '#F5F7FB',
        padding: 32,
      }}>
        <div style={{
          background: '#FFFFFF', borderRadius: 14, padding: '40px 48px',
          maxWidth: 480, width: '100%', textAlign: 'center',
          boxShadow: '0 4px 24px rgba(10,31,68,.08)',
          border: '1px solid #D6E0F0',
        }}>
                    <h2 style={{ color: '#0A1F44', fontSize: 20, fontWeight: 600, marginBottom: 8 }}>
            Something went wrong
          </h2>
          <p style={{ color: '#4A5A78', fontSize: 14, marginBottom: 24 }}>
            An unexpected error occurred. Please try refreshing the page.
          </p>
          <button
            onClick={() => window.location.href = '/'}
            style={{
              background: '#004AAD', color: '#FFFFFF', border: 'none',
              borderRadius: 8, padding: '10px 24px', fontSize: 14,
              fontWeight: 600, cursor: 'pointer',
              marginRight: 12,
            }}
          >
            Go to Home
          </button>
          <button
            onClick={() => window.location.reload()}
            style={{
              background: 'none', color: '#0A1F44', border: '1px solid #D6E0F0',
              borderRadius: 8, padding: '10px 24px', fontSize: 14,
              fontWeight: 600, cursor: 'pointer',
            }}
          >
            Refresh
          </button>
        </div>
      </div>
    );
  }
}
