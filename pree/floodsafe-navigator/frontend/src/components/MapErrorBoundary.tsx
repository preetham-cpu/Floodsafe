"use client";

import React from "react";

export class MapErrorBoundary extends React.Component<React.PropsWithChildren, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(error: Error) { console.error("Map rendering failed", error); }
  render() {
    if (this.state.failed) return <div className="map-fallback">Map unavailable. Use the shelter and route lists or reload the page.</div>;
    return this.props.children;
  }
}
