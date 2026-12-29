import { Component } from "react";
import { ErrorState } from "./ui";

export default class ErrorBoundary extends Component {
  state = { error: null };
  static getDerivedStateFromError(error) { return { error }; }
  componentDidCatch(error) { console.error(error); }
  render() {
    if (!this.state.error) return this.props.children;
    return <ErrorState message="This screen failed to load. Your data is safe." onRetry={() => window.location.reload()} />;
  }
}
