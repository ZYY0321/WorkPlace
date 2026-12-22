import { Component, type ReactNode } from 'react';

/** 单个页面或弹层渲染出错时只影响自身，避免整个应用白屏 */
export class ErrorBoundary extends Component<{ children: ReactNode; fallback: (retry: () => void) => ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() { return this.state.failed ? this.props.fallback(() => this.setState({ failed: false })) : this.props.children; }
}
