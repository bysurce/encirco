// Refreshes the server-rendered [data-live] sections with the latest rows from Supabase,
// so edits in the database show up without waiting for a redeploy.
import cfg from './config.js';
import { fetchContent, fetchPost, render, renderPost, relatedPosts, helpers } from './content.js';

const NEEDS = {
  heroTrust: ['settings'], ctaTrust: ['settings'], rating: ['settings'], logos: ['logos'], logosRow: ['logos'],
  reviews: ['reviews', 'settings'], services: ['services'], plans: ['plans'], filings: ['filings'],
  faqHome: ['faqs'], contactEmail: ['settings'], planPick: ['plans'], faqPricing: ['faqs'], tools: ['tools'], blogFeatured: ['posts'], blogGrid: ['posts'], guidesGrid: ['posts'], libraryGrid: ['posts'], enterprise: ['plans'], menuPost: ['posts'], ann: ['settings'], footer: ['footer'],
};

async function refresh() {
  if (!cfg.url || !cfg.key) return;
  const slots = [...document.querySelectorAll('[data-live]')];
  const only = [...new Set(slots.flatMap((el) => NEEDS[el.dataset.live] || []))];
  if (only.length) {
    const data = await fetchContent(cfg.url, cfg.key, only);
    for (const el of slots) {
      const html = render[el.dataset.live]?.(data);
      if (html != null && html !== el.innerHTML) el.innerHTML = html;
    }
    // Keep the pricing billing toggle in sync after a re-render.
    const period = document.querySelector('[data-billing] [aria-selected="true"]')?.dataset.period;
    if (period) document.querySelectorAll('[data-' + period + ']').forEach((n) => (n.textContent = n.dataset[period]));
    document.dispatchEvent(new CustomEvent('content:updated'));
  }

  // A built article page: show the latest version from the CMS (edits appear without a redeploy).
  const built = document.querySelector('article[data-postslug]');
  if (built && !document.querySelector('[data-post]')) {
    const post = await fetchPost(cfg.url, cfg.key, built.dataset.postslug);
    if (post) {
      const fresh = renderPost(post);
      if (fresh !== built.outerHTML) { built.outerHTML = fresh; document.title = `Encirco | ${post.title}`; }
    } else {
      // Taken off the site in the CMS since the last build.
      built.outerHTML = '<section class="w-sec w-ahead"><h1 class="w-h1-52">This article isn’t available</h1><p class="w-lead">It may have moved or been taken down.</p><a class="w-btn w-btn-acc" href="/blog/">Back to the blog</a></section>';
    }
  }

  // Blog post published after the last build: /blog/<slug>/ is rewritten to /blog/_post/.
  const holder = document.querySelector('[data-post]');
  if (holder) {
    const slug = location.pathname.split('/').filter(Boolean)[1];
    const [post, list] = await Promise.all([fetchPost(cfg.url, cfg.key, slug), fetchContent(cfg.url, cfg.key, ['posts'])]);
    if (!post) {
      holder.outerHTML = '<section class="w-sec w-ahead"><h1 class="w-h1-52">We couldn’t find that article</h1><p class="w-lead">It may have moved or been unpublished.</p><a class="w-btn w-btn-acc" href="/blog/">See all articles</a></section>';
      return;
    }
    document.title = `Encirco | ${post.title}`;
    holder.outerHTML = renderPost(post);
    const rel = document.querySelector('[data-related]');
    if (rel) rel.outerHTML = relatedPosts(list.posts, slug);
  }
}

refresh().catch((e) => console.warn('[encirco] live content refresh skipped:', e.message));
export { helpers };
