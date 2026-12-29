<script lang="ts">
  interface Props {
    src?: string;
    title: string;
    author?: string;
    priority?: 'high' | 'low' | 'normal';
    transitionName?: string;
    transitionTarget?: string;
    aspectRatio?: string;
    radius?: string;
  }

  let {
    src,
    title,
    author = '',
    priority = 'normal',
    transitionName,
    transitionTarget,
    aspectRatio = '2 / 3',
    radius = 'var(--radius-sm)'
  }: Props = $props();

  let failedForSrc = $state<string | null>(null);
  let loadedForSrc = $state<string | null>(null);

  // Harmonized monochrome & muted editorial palettes matching Figma Styleguide (1:2035)
  const PALETTES = [
    ['#1e1e1e', '#121212'],
    ['#54408c', '#251554'],
    ['#352368', '#10052f'],
    ['#292929', '#121212'],
    ['#454545', '#1e1e1e'],
    ['#7d64c3', '#352368']
  ];

  function hashTitle(text: string): number {
    let h = 0;
    for (let i = 0; i < text.length; i++) {
      h = (h * 31 + text.charCodeAt(i)) | 0;
    }
    return Math.abs(h);
  }

  const palette = $derived(PALETTES[hashTitle(title) % PALETTES.length]);
  const showFallback = $derived(!src || failedForSrc === src);
  const isLoaded = $derived(Boolean(src && loadedForSrc === src));
</script>

<div
  class="cover-frame"
  style:--cover-c1={palette[0]}
  style:--cover-c2={palette[1]}
  style:--cover-ratio={aspectRatio}
  style:--cover-radius={radius}
  style:view-transition-name={transitionName}
  data-vt-target={transitionTarget}
>
  <div class={['cover-generative', !showFallback && isLoaded && 'is-hidden']} aria-hidden="true">
    <div class="cover-spine"></div>
    <div class="cover-typography">
      <span class="cover-ornament">✦</span>
      <span class="cover-gen-title">{title}</span>
      {#if author}
        <span class="cover-gen-author">{author}</span>
      {/if}
    </div>
  </div>

  {#if src && !showFallback}
    {#if priority === 'high'}
      <img
        {src}
        alt={title}
        width="300"
        height="450"
        fetchpriority="high"
        decoding="async"
        class={['cover-img', isLoaded && 'is-loaded']}
        onload={() => (loadedForSrc = src ?? null)}
        onerror={() => (failedForSrc = src ?? null)}
      />
    {:else if priority === 'low'}
      <img
        {src}
        alt={title}
        width="300"
        height="450"
        loading="lazy"
        fetchpriority="low"
        decoding="async"
        class={['cover-img', isLoaded && 'is-loaded']}
        onload={() => (loadedForSrc = src ?? null)}
        onerror={() => (failedForSrc = src ?? null)}
      />
    {:else}
      <img
        {src}
        alt={title}
        width="300"
        height="450"
        loading="lazy"
        decoding="async"
        class={['cover-img', isLoaded && 'is-loaded']}
        onload={() => (loadedForSrc = src ?? null)}
        onerror={() => (failedForSrc = src ?? null)}
      />
    {/if}
  {/if}
</div>

<style>
  .cover-frame {
    position: relative;
    inline-size: 100%;
    aspect-ratio: var(--cover-ratio, 2 / 3);
    border-radius: var(--cover-radius, 8px);
    overflow: hidden;
    background: linear-gradient(155deg, var(--cover-c1), var(--cover-c2));
    box-shadow: var(--shadow-card);
  }

  .cover-generative {
    position: absolute;
    inset: 0;
    display: flex;
    padding: 12px 10px 12px 16px;
    color: #fafafa;
    transition: opacity 220ms ease;
  }

  .cover-generative.is-hidden {
    opacity: 0;
  }

  .cover-spine {
    position: absolute;
    inset-block: 0;
    inset-inline-start: 0;
    inline-size: 8px;
    background: linear-gradient(
      90deg,
      rgba(0, 0, 0, 0.3),
      rgba(255, 255, 255, 0.12) 55%,
      rgba(0, 0, 0, 0.16)
    );
  }

  .cover-typography {
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    inline-size: 100%;
    border: 1px solid rgba(255, 255, 255, 0.2);
    border-radius: 6px;
    padding: 10px 8px;
    text-align: center;
  }

  .cover-ornament {
    font-size: 0.7rem;
    opacity: 0.7;
  }

  .cover-gen-title {
    font-family: var(--font-heading);
    font-size: 0.8rem;
    font-weight: 700;
    line-height: 1.25;
    display: -webkit-box;
    line-clamp: 4;
    -webkit-line-clamp: 4;
    -webkit-box-orient: vertical;
    overflow: hidden;
  }

  .cover-gen-author {
    font-size: 0.65rem;
    letter-spacing: 0.04em;
    text-transform: uppercase;
    opacity: 0.78;
    display: -webkit-box;
    line-clamp: 2;
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;
    overflow: hidden;
  }

  .cover-img {
    position: absolute;
    inset: 0;
    inline-size: 100%;
    block-size: 100%;
    object-fit: cover;
    opacity: 0;
    transition: opacity 220ms ease;
  }

  .cover-img.is-loaded {
    opacity: 1;
  }
</style>
