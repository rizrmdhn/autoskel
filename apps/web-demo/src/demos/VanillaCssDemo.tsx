import { AutoSkeleton } from '@rizrmdhn/autoskel-web';
import { AVATAR_SVG, BANNER_SVG } from './images';
import type { DemoProps } from './types';

export function VanillaCssDemo({ loading, animation, colorScheme, onScan }: DemoProps) {
  return (
    <AutoSkeleton
      loading={loading}
      animation={animation}
      colorScheme={colorScheme}
      onScan={onScan}
    >
      <div className="vc-scope" data-theme={colorScheme}>
        <section className="vc-profile-card">
          <div className="vc-profile-main">
            <img className="vc-avatar" src={AVATAR_SVG} alt="Avatar" />
            <div>
              <h2 className="vc-profile-title">Alex Rivera</h2>
              <p className="vc-profile-bio">
                Frontend &amp; React Native engineer focused on design systems, rendering performance, and cross-platform architecture.
              </p>
              <div className="vc-tag-row">
                <span className="vc-badge">Vanilla CSS</span>
                <span className="vc-badge">Container Queries</span>
                <span className="vc-badge">Zero Tailwind</span>
              </div>
            </div>
          </div>
          <button type="button" className="vc-btn">
            Follow Profile
          </button>
        </section>

        <section className="vc-article-grid">
          <article className="vc-card">
            <img className="vc-thumb" src={BANNER_SVG} alt="Article 1" />
            <h3 className="vc-card-title">Why DOM Measurement Beats Custom CSS Parsers</h3>
            <p className="vc-card-body">
              Reading computed styles and Range.getClientRects() keeps container queries and CSS grids accurate without rebuilding a parser.
            </p>
            <div className="vc-card-footer">
              <span className="vc-badge">Architecture</span>
              <button type="button" className="vc-btn">Read</button>
            </div>
          </article>

          <article className="vc-card">
            <img className="vc-thumb" src={BANNER_SVG} alt="Article 2" />
            <h3 className="vc-card-title">Empty States &amp; Accessibility While Loading</h3>
            <p className="vc-card-body">
              Use data-skeleton-lines for missing text along with inert and aria-busy so screen readers and keyboard focus stay predictable.
            </p>
            <div className="vc-card-footer">
              <span className="vc-badge">A11y</span>
              <button type="button" className="vc-btn">Read</button>
            </div>
          </article>
        </section>

        <section className="vc-card vc-card-accent">
          <h3 className="vc-card-title">Colored Cards Keep Their Background</h3>
          <p className="vc-card-body">
            The card and its footer are drawn in their own colors while loading.
          </p>
          <div className="vc-card-footer">
            <span>Plain CSS, no extra attributes</span>
          </div>
        </section>

        <section className="vc-newsletter">
          <h3 className="vc-card-title">Subscribe for Package Updates</h3>
          <p className="vc-card-body">Form element example (input + button) styled with pure Vanilla CSS.</p>
          <div className="vc-form-row">
            <input className="vc-input" type="email" placeholder="email@example.com" readOnly />
            <button type="button" className="vc-btn">Subscribe</button>
          </div>
        </section>
      </div>
    </AutoSkeleton>
  );
}
