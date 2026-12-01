import { useStore, useRef, onMount, onUnMount, Show } from '@builder.io/mitosis';
import { observeLazyMount } from '../utils/lazyObserver';

export interface BannerMedia {
  type?: string;
  url?: string;
  settings?: any;
}

export interface MapLink {
  label?: string;
  url?: string;
}

export interface WidgetItem {
  id?: string;
  title?: string;
  subtitle?: string;
  ctaText?: string;
  textAlignment?: 'left' | 'center' | 'right';
  media?: BannerMedia;
  mapLinks?: MapLink[];
}

export interface AlternatingConfig {
  columns: number;
  autoStart: boolean;
  delayMs: number;
  showArrows: boolean;
  showDots: boolean;
  hideArrowsIfNoScroll?: boolean;
  height?: string;
  minHeight?: string;
  bgPosition?: string;
}

export interface AlternatingSliderProps {
  items: WidgetItem[];
  config?: AlternatingConfig;
  className?: string;
  isLoading?: boolean;
  lazyLoad?: boolean;
  lazyThreshold?: number;
  lazyRootMargin?: string;
}

export default function AlternatingSlider(props: AlternatingSliderProps) {

  const rootRef = useRef<HTMLDivElement>(null);

  const state = useStore({
    currentIndex: 0,
    intervalId: null as any,
    isVisible: false,
    isPaused: false,

    get shouldMount() {
      return props.lazyLoad === false || state.isVisible;
    },
    get showSkeleton() {
      return !!props.isLoading || !state.shouldMount;
    },
    get columns() {
      return props.config?.columns || 2;
    },

    // We group items into sets, each set has length = columns
    get slideSets() {
      const sets: WidgetItem[][] = [];
      const currentItems = props.items || [];
      const cols = state.columns;
      for (let i = 0; i < currentItems.length; i += cols) {
        sets.push(currentItems.slice(i, i + cols));
      }
      return sets;
    },

    get totalSlides() {
      return state.slideSets.length;
    },

    next() {
      if (state.totalSlides <= 1) return;
      state.currentIndex = (state.currentIndex + 1) % state.totalSlides;
    },
    prev() {
      if (state.totalSlides <= 1) return;
      state.currentIndex = (state.currentIndex - 1 + state.totalSlides) % state.totalSlides;
    },
    goTo(index: number) {
      state.currentIndex = index;
    },
    startAutoPlay() {
      if (state.intervalId || state.isPaused) return;
      if (typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        return;
      }
      if (props.config?.autoStart !== false && state.totalSlides > 1) {
        state.intervalId = setInterval(() => {
          state.next();
        }, props.config?.delayMs || 5000);
      }
    },
    stopAutoPlay() {
      if (state.intervalId) {
        clearInterval(state.intervalId);
        state.intervalId = null;
      }
    },
    togglePause() {
      if (state.isPaused) {
        state.isPaused = false;
        state.startAutoPlay();
      } else {
        state.isPaused = true;
        state.stopAutoPlay();
      }
    },
    handleKeyDown(e: any) {
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        state.prev();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        state.next();
      }
    },
    observerBox: { disconnect: null as (() => void) | null }
  });

  onMount(() => {
    if (props.lazyLoad === false) {
      state.isVisible = true;
      state.startAutoPlay();
      return;
    }
    if (rootRef) {
      state.observerBox.disconnect = observeLazyMount(
        rootRef,
        () => { state.isVisible = true; state.startAutoPlay(); },
        props.lazyThreshold ?? 0.1,
        props.lazyRootMargin ?? '200px'
      );
    }
  });

  onUnMount(() => {
    state.stopAutoPlay();
    if (state.observerBox.disconnect) state.observerBox.disconnect();
  });
  return (
    <div
      ref={rootRef}
      class={`cv-alt-slider ${state.showSkeleton ? 'cv-image-shimmer' : ''} ${props.className || ''}`}
      onMouseEnter={() => state.stopAutoPlay()}
      onMouseLeave={() => state.startAutoPlay()}
      onFocus={() => state.stopAutoPlay()}
      onBlur={() => state.startAutoPlay()}
      onKeyDown={(e) => state.handleKeyDown(e)}
      role="region"
      aria-roledescription="carousel"
      aria-label="Alternating slider"
      aria-busy={state.showSkeleton ? 'true' : 'false'}
      style={{
        height: props.config?.height || '',
        minHeight: props.config?.height === 'auto' ? 'auto' : (props.config?.minHeight || '')
      }}
    >
      <Show when={props.config?.height === 'auto' && props.items?.[0]?.media?.url}>
        <img
          src={props.items[0].media.url}
          alt=""
          style={{ width: '100%', height: 'auto', display: 'block', visibility: 'hidden', pointerEvents: 'none' }}
        />
      </Show>

      <div
        class="cv-alt-cols-container"
        style={{
          gridTemplateColumns: `repeat(${state.columns}, 1fr)`,
          position: props.config?.height === 'auto' ? 'absolute' : 'relative',
          top: 0,
          left: 0,
          width: '100%',
          height: '100%'
        }}
      >
        {Array.from({ length: state.columns }).map((_, colIndex) => (
          <div class="cv-alt-col" key={`col-${colIndex}`}>
            <div
              class="cv-alt-track"
              style={{ transform: `translateY(${colIndex % 2 === 0 ? -state.currentIndex * 100 : state.currentIndex * 100}%)` }}
            >
              {state.slideSets.map((slideRow, slideIndex) => (
                <div
                  class="cv-alt-cell"
                  key={`cell-${slideIndex}-${colIndex}`}
                  style={{ top: `${colIndex % 2 === 0 ? slideIndex * 100 : -slideIndex * 100}%` }}
                >
                  <Show when={slideRow[colIndex]}>
                    <Show when={slideRow[colIndex].mapLinks?.[0]?.url}>
                      <a class="cv-alt-content-wrap" href={slideRow[colIndex].mapLinks[0].url} tabIndex={slideIndex === state.currentIndex ? 0 : -1} style={{ display: 'block', textDecoration: 'none', color: 'inherit' }}>
                        <Show when={state.shouldMount && slideRow[colIndex].media?.type === 'video'}>
                          <video
                            src={slideRow[colIndex].media?.url}
                            autoPlay
                            loop
                            muted
                            playsInline
                            aria-hidden="true"
                            class={`cv-alt-bg-video ${state.showSkeleton ? 'cv-image-shimmer' : ''}`}
                            style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', objectFit: 'cover' }}
                          />
                        </Show>
                        <Show when={state.shouldMount && slideRow[colIndex].media?.type !== 'video'}>
                          <div
                            style={{
                              backgroundImage: slideRow[colIndex].media?.url ? `url(${slideRow[colIndex].media.url})` : 'none',
                              backgroundPosition: props.config?.bgPosition || 'center'
                            }}
                            class={`cv-alt-bg ${state.showSkeleton ? 'cv-image-shimmer' : ''}`}
                          />
                        </Show>
                        <div class="cv-alt-overlay" />
                        <div
                          class="cv-alt-content"
                          style={{
                            textAlign: slideRow[colIndex].textAlignment || 'left',
                            display: 'flex',
                            flexDirection: 'column',
                            alignItems: (slideRow[colIndex].textAlignment || 'left') === 'center' ? 'center' : (slideRow[colIndex].textAlignment || 'left') === 'right' ? 'flex-end' : 'flex-start'
                          }}
                        >
                          <Show when={state.showSkeleton}>
                            <div class="cv-skeleton-title cv-image-shimmer" style={{ width: '60%', height: '24px', marginBottom: '12px' }} />
                            <div class="cv-skeleton-text cv-image-shimmer" style={{ width: '80%', height: '14px', marginBottom: '8px' }} />
                            <div class="cv-skeleton-text cv-image-shimmer" style={{ width: '50%', height: '14px', marginBottom: '16px' }} />
                            <div class="cv-skeleton-button cv-image-shimmer" style={{ width: '110px', height: '36px' }} />
                          </Show>
                          <Show when={!state.showSkeleton}>
                            <h2 class="cv-alt-title">{slideRow[colIndex].title}</h2>
                            <Show when={slideRow[colIndex].subtitle}>
                              <p class="cv-alt-subtitle">{slideRow[colIndex].subtitle}</p>
                            </Show>
                            <Show when={slideRow[colIndex].ctaText}>
                              <span class="cv-alt-cta">{slideRow[colIndex].ctaText}</span>
                            </Show>
                          </Show>
                        </div>
                      </a>
                    </Show>
                    <Show when={!slideRow[colIndex].mapLinks?.[0]?.url}>
                      <div class="cv-alt-content-wrap">
                        <Show when={state.shouldMount && slideRow[colIndex].media?.type === 'video'}>
                          <video
                            src={slideRow[colIndex].media?.url}
                            autoPlay
                            loop
                            muted
                            playsInline
                            aria-hidden="true"
                            class={`cv-alt-bg-video ${state.showSkeleton ? 'cv-image-shimmer' : ''}`}
                            style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', objectFit: 'cover' }}
                          />
                        </Show>
                        <Show when={state.shouldMount && slideRow[colIndex].media?.type !== 'video'}>
                          <div
                            style={{
                              backgroundImage: slideRow[colIndex].media?.url ? `url(${slideRow[colIndex].media.url})` : 'none',
                              backgroundPosition: props.config?.bgPosition || 'center'
                            }}
                            class={`cv-alt-bg ${state.showSkeleton ? 'cv-image-shimmer' : ''}`}
                          />
                        </Show>
                        <div class="cv-alt-overlay" />
                        <div
                          class="cv-alt-content"
                          style={{
                            textAlign: slideRow[colIndex].textAlignment || 'left',
                            display: 'flex',
                            flexDirection: 'column',
                            alignItems: (slideRow[colIndex].textAlignment || 'left') === 'center' ? 'center' : (slideRow[colIndex].textAlignment || 'left') === 'right' ? 'flex-end' : 'flex-start'
                          }}
                        >
                          <Show when={state.showSkeleton}>
                            <div class="cv-skeleton-title cv-image-shimmer" style={{ width: '60%', height: '24px', marginBottom: '12px' }} />
                            <div class="cv-skeleton-text cv-image-shimmer" style={{ width: '80%', height: '14px', marginBottom: '8px' }} />
                            <div class="cv-skeleton-text cv-image-shimmer" style={{ width: '50%', height: '14px', marginBottom: '16px' }} />
                            <div class="cv-skeleton-button cv-image-shimmer" style={{ width: '110px', height: '36px' }} />
                          </Show>
                          <Show when={!state.showSkeleton}>
                            <h2 class="cv-alt-title">{slideRow[colIndex].title}</h2>
                            <Show when={slideRow[colIndex].subtitle}>
                              <p class="cv-alt-subtitle">{slideRow[colIndex].subtitle}</p>
                            </Show>
                            <Show when={slideRow[colIndex].ctaText}>
                              <span class="cv-alt-cta">{slideRow[colIndex].ctaText}</span>
                            </Show>
                          </Show>
                        </div>
                      </div>
                    </Show>
                  </Show>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>

      {(props.config?.autoStart !== false && state.totalSlides > 1) && (
        <button
          type="button"
          class="cv-alt-pause"
          aria-label={state.isPaused ? 'Resume slideshow' : 'Pause slideshow'}
          aria-pressed={state.isPaused ? 'true' : 'false'}
          onClick={() => state.togglePause()}
        >
          <Show when={state.isPaused}>
            <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true" focusable="false"><polygon points="6,4 20,12 6,20" /></svg>
          </Show>
          <Show when={!state.isPaused}>
            <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true" focusable="false"><rect x="6" y="4" width="4" height="16" /><rect x="14" y="4" width="4" height="16" /></svg>
          </Show>
        </button>
      )}

      {(props.config?.showArrows &&
        (!props.config?.hideArrowsIfNoScroll || state.slideSets.length > 1)) && (
        <>
          <button type="button" class="cv-alt-arrow prev" aria-label="Previous slide" onClick={() => state.prev()}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true" focusable="false"><path d="M15 19l-7-7 7-7"/></svg>
          </button>
          <button type="button" class="cv-alt-arrow next" aria-label="Next slide" onClick={() => state.next()}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true" focusable="false"><path d="M9 5l7 7-7 7"/></svg>
          </button>
        </>
      )}

      {props.config?.showDots && (
        <div class="cv-alt-dots">
          {state.slideSets.map((_, index) => (
            <button type="button"
              key={`dot-${index}`}
              class={`cv-alt-dot ${index === state.currentIndex ? 'active' : ''}`}
              aria-label={`Go to slide ${index + 1}`}
              onClick={() => state.goTo(index)}
            ></button>
          ))}
        </div>
      )}
    </div>
  );
}
