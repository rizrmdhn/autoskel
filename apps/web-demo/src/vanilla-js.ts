// No React in this file: it is what a page with plain HTML and JavaScript would run.
import { createSkeleton, type CreateSkeletonOptions } from '@rizrmdhn/autoskel-web/vanilla';

interface Profile {
  name: string;
  bio: string;
  tags: string[];
}

// Sample data of a realistic length, so the skeleton gets the right size.
const PLACEHOLDER: Profile = {
  name: 'Full name here',
  bio: 'A bio of about two lines, long enough to wrap the way the real one does once it has been loaded from the server.',
  tags: ['Tag number', 'Another tag'],
};

const PROFILE: Profile = {
  name: 'Maya Santoso',
  bio: 'Builds server-rendered sites with Laravel and a little JavaScript. This card was filled with innerHTML, without any framework.',
  tags: ['Plain HTML', 'No React'],
};

const AVATAR =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 80"><rect width="80" height="80" fill="#0f766e"/><circle cx="40" cy="31" r="14" fill="#ccfbf1"/><path d="M16 68c4-14 14-20 24-20s20 6 24 20" fill="#ccfbf1"/></svg>',
  );

function render(container: HTMLElement, { name, bio, tags }: Profile): void {
  container.innerHTML = `
    <section class="vc-profile-card">
      <div class="vc-profile-main">
        <img class="vc-avatar" src="${AVATAR}" alt="">
        <div>
          <h2 class="vc-profile-title">${name}</h2>
          <p class="vc-profile-bio">${bio}</p>
          <div class="vc-tag-row">
            ${tags.map((tag) => `<span class="vc-badge">${tag}</span>`).join('')}
          </div>
        </div>
      </div>
      <button type="button" class="vc-btn">Follow</button>
    </section>
    <section class="vc-card vc-card-accent">
      <h3 class="vc-card-title">Works with any backend</h3>
      <p class="vc-card-body">Laravel, Rails, Django, WordPress or a static page.</p>
      <div class="vc-card-footer"><span>One import, no framework</span></div>
    </section>`;
}

/** Shows the skeleton over sample content. The returned function fills in the real data. */
export function showLoading(container: HTMLElement, options: CreateSkeletonOptions): () => void {
  render(container, PLACEHOLDER);
  const skeleton = createSkeleton(container, options);
  skeleton.start();

  return () => {
    render(container, PROFILE);
    skeleton.stop();
  };
}
