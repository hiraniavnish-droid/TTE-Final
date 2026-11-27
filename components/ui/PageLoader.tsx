import React from 'react';
import { Compass } from 'lucide-react';

export const PageLoader = () => (
  <div className="guide-loader" role="status">
    <Compass aria-hidden="true" size={28} strokeWidth={1.6} />
    <p>Opening your workspace…</p>
  </div>
);

export const NavigationBar = () => (
  <div role="progressbar" aria-label="Opening page" className="guide-route-progress" />
);
