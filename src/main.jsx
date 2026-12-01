import { Component, StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import './styles.css';

class AppErrorBoundary extends Component {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (!this.state.failed) return this.props.children;

    return <main className="setup">
      <div className="brand-mark" aria-hidden="true">SS</div>
      <h1>Something Secrets</h1>
      <p role="alert">The site couldn’t load. Please reload the page to try again.</p>
      <a href="/">Reload page</a>
    </main>;
  }
}

createRoot(document.getElementById('root')).render(
  <StrictMode><AppErrorBoundary><App /></AppErrorBoundary></StrictMode>
);
