import { Component, type ErrorInfo, type ReactNode } from "react";
import { ErrorState } from "./ui";

export class ErrorBoundary extends Component<{ children: ReactNode; label?: string }, { error: Error | null }> {
  state = { error: null as Error | null };
  static getDerivedStateFromError(error: Error) { return { error }; }
  componentDidCatch(error: Error, info: ErrorInfo) { console.error("ui_error", error.name, info.componentStack?.split("\n")[1]?.trim()); }
  render() {
    if (!this.state.error) return this.props.children;
    return (
      <ErrorState title={`${this.props.label ?? "This page"} hit an unexpected problem`} onRetry={() => this.setState({ error: null })}>
        Your saved data is untouched. Try again, or reload the page. If it keeps happening, clear EduRoute's saved data from the About page.
      </ErrorState>
    );
  }
}
