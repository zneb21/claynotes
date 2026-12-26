import { Component, type ReactNode } from 'react'

export class ErrorScreen extends Component<{ children: ReactNode }, { error?: Error }> {
  state: { error?: Error } = {}
  static getDerivedStateFromError(error: Error) {
    return { error }
  }
  render() {
    if (!this.state.error) return this.props.children
    return (
      <main className="app broken">
        <h1>Claynotes hit a problem</h1>
        <p>Your saved subjects are still on this device. Reload to carry on.</p>
        <button className="go" onClick={() => location.reload()}>
          Reload
        </button>
        <p className="hint">Details: {this.state.error.message}</p>
      </main>
    )
  }
}
