import { Component } from 'react'
import Icon from './Icon'

export default class AppErrorBoundary extends Component {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  render() {
    if (!this.state.failed) return this.props.children
    return <main className="empty-state" style={{ maxWidth: 540, margin: '12vh auto', padding: 36 }}>
      <Icon name="info" size={36} /><h1 style={{ fontSize: 22 }}>This page could not load</h1>
      <p>Please reload and try again. Trips already saved in this browser will be retained.</p>
      <button className="primary-button" onClick={() => window.location.reload()}><Icon name="refresh" size={17} />Reload page</button>
    </main>
  }
}
