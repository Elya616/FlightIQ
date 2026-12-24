import { Component } from 'react'
import Icon from './Icon'

export default class AppErrorBoundary extends Component {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  render() {
    if (!this.state.failed) return this.props.children
    return <main className="empty-state" style={{ maxWidth: 540, margin: '12vh auto', padding: 36 }}>
      <Icon name="info" size={36} /><h1 style={{ fontSize: 22 }}>页面暂时没有加载成功</h1>
      <p>请重新加载后再试。已经保存在本机的行程不会因为重新加载而被移除。</p>
      <button className="primary-button" onClick={() => window.location.reload()}><Icon name="refresh" size={17} />重新加载页面</button>
    </main>
  }
}
