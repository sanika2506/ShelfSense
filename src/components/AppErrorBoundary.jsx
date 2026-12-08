import { Component } from 'react';

export default class AppErrorBoundary extends Component {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (!this.state.failed) return this.props.children;

    return (
      <main className="loading-screen">
        <div role="alert">
          <h1>ShelfSense could not open</h1>
          <p>Reload the page to try again.</p>
          <button className="button primary" type="button" onClick={() => window.location.reload()}>
            Reload ShelfSense
          </button>
        </div>
      </main>
    );
  }
}
