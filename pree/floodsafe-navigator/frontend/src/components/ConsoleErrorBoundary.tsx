"use client";

import React from "react";

export class ConsoleErrorBoundary extends React.Component<React.PropsWithChildren, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(error: Error) { console.error("Console rendering failed", error); }
  render() {
    if (this.state.failed) return <div className="error-card">This console encountered an error. Reload the page to restore it.</div>;
    return this.props.children;
  }
}
