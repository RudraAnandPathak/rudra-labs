"use client";
import { Component, type ReactNode } from "react";

export class ErrorBoundary extends Component<{ children: ReactNode; label?: string }, { error: Error | null }> {
  state = { error: null as Error | null };
  static getDerivedStateFromError(error: Error) {
    return { error };
  }
  componentDidCatch(error: Error) {
    console.error("SynBioX UI error", error);
  }
  render() {
    if (this.state.error) {
      return (
        <div role="alert" className="rounded-2xl border border-danger/35 bg-danger/8 p-6">
          <p className="text-white font-medium">{this.props.label ?? "This section stopped working."}</p>
          <p className="text-sm text-muted mt-1">{this.state.error.message}</p>
          <button className="mt-3 text-sm text-cyan hover:underline" onClick={() => this.setState({ error: null })}>
            Reload this section
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
