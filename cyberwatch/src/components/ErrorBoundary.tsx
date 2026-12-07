import { Component, type ReactNode } from 'react';
import { ErrorState } from './ui';

export default class ErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null };
  static getDerivedStateFromError(error: Error) { return { error }; }
  render() {
    if (this.state.error) {
      return <ErrorState title="Something went wrong on this page" message={this.state.error.message} onRetry={() => { this.setState({ error: null }); }} />;
    }
    return this.props.children;
  }
}
