import { useStore, useRef, onMount, onUnMount, Show } from '@builder.io/mitosis';
import { observeLazyMount } from '../utils/lazyObserver';

export interface BannerMedia {
  type?: 'image' | 'video' | string;
  url?: string;
  settings?: any;
}

export interface MapLink {
  label?: string;
  url?: string;
}

export interface GridBannerItem {
  id?: string;
  title?: string;
  subtitle?: string;
  ctaText?: string;
  textAlignment?: 'left' | 'center' | 'right';
  media?: BannerMedia;
  mapLinks?: MapLink[];
}

export interface GridBannerConfig {
  height?: string;
  minHeight?: string;
  bgPosition?: string;
}

export interface GridBannerProps {
  items: GridBannerItem[];
  /** Items per row on screens wider than 768px. Defaults to 3. */
  columns?: number;
  /**
   * Items per row at 768px and below. Omit to let the component break by
   * itself, which is 2 across.
   */
  columnsTablet?: number;
  /**
   * Items per row at 480px and below. Omit to inherit whatever the tablet
   * breakpoint resolved to, so setting only `columnsTablet` carries all the
   * way down rather than snapping back to the default on the smallest screens.
   */
  columnsMobile?: number;
  className?: string;
  isLoading?: boolean;
  config?: GridBannerConfig;
  lazyLoad?: boolean;
  lazyThreshold?: number;
  lazyRootMargin?: string;
}

export default function GridBanner(props: GridBannerProps) {

  const rootRef = useRef<HTMLDivElement>(null);

  const state = useStore({
    isVisible: false,
    get shouldMount() {
      return props.lazyLoad === false || state.isVisible;
    },
    get showSkeleton() {
      return !!props.isLoading || !state.shouldMount;
    },
    get gridTemplateColumns() {
      const cols = props.columns || 3;
      return `repeat(${cols}, 1fr)`;
    },
    /**
     * The narrow-screen counts travel to CSS as custom properties rather than
     * as more inline `grid-template-columns`, because an inline declaration
     * cannot be conditional on a media query. GridBanner.css reads these inside
     * its breakpoints.
     *
     * These always resolve to a concrete number — the automatic default when
     * the prop is omitted — rather than to an empty string. That is deliberate:
     * a custom property set to the empty value is *valid but empty*, so
     * `var(--x, 2)` substitutes nothing instead of falling back to 2, and
     * `repeat(, 1fr)` makes the whole declaration invalid at computed-value
     * time. Emitting the default here keeps the three compile targets
     * behaving identically and never depends on that edge of the spec.
     *
     * Mobile falls back to the tablet count before the default, so setting
     * only `columnsTablet` carries all the way down.
     */
    get columnsTabletVar() {
      return `${props.columnsTablet || 2}`;
    },
    get columnsMobileVar() {
      return `${props.columnsMobile || props.columnsTablet || 2}`;
    },
    observerBox: { disconnect: null as (() => void) | null }
  });

  onMount(() => {
    if (props.lazyLoad === false) {
      state.isVisible = true;
      return;
    }
    if (rootRef) {
      state.observerBox.disconnect = observeLazyMount(
        rootRef,
        () => { state.isVisible = true; },
        props.lazyThreshold ?? 0.1,
        props.lazyRootMargin ?? '200px'
      );
    }
  });

  onUnMount(() => {
    if (state.observerBox.disconnect) state.observerBox.disconnect();
  });

  return (
    <div
      ref={rootRef}
      class={`cv-grid-banner ${props.className || ''}`}
      style={{
        gridTemplateColumns: state.gridTemplateColumns,
        '--cv-grid-cols-tablet': state.columnsTabletVar,
        '--cv-grid-cols-mobile': state.columnsMobileVar,
        height: props.config?.height || '',
        minHeight: props.config?.minHeight || ''
      }}
    >
      {props.items?.map((item, index) => (
        <a href={item.mapLinks?.[0]?.url || undefined} class="cv-grid-item" key={item.id || index}>
          <div
            class={`cv-grid-img-wrap ${state.showSkeleton ? 'cv-image-shimmer' : ''}`}
            style={{
              height: props.config?.height || '',
              minHeight: props.config?.minHeight || '',
              aspectRatio: props.config?.height ? 'unset' : '16/9'
            }}
          >
            <Show when={!state.showSkeleton}>
              <Show when={item.media?.type === 'video'}>
                <video
                  src={item.media?.url}
                  autoPlay
                  loop
                  muted
                  playsInline
                  aria-hidden="true"
                  class="cv-grid-img"
                  style={{
                    objectFit: 'cover',
                    width: '100%',
                    height: '100%',
                    objectPosition: props.config?.bgPosition || 'center'
                  }}
                />
              </Show>
              <Show when={item.media?.type !== 'video'}>
                <img
                  src={item.media?.url}
                  alt={item.title || ''}
                  class="cv-grid-img"
                  style={{
                    objectFit: 'cover',
                    width: '100%',
                    height: '100%',
                    objectPosition: props.config?.bgPosition || 'center'
                  }}
                />
              </Show>
            </Show>
          </div>
          <Show when={state.showSkeleton}>
            <div
              class="cv-grid-title"
              style={{
                justifyContent: item.textAlignment === 'left' ? 'flex-start' : item.textAlignment === 'right' ? 'flex-end' : 'center'
              }}
            >
              <div
                class="cv-skeleton-title cv-image-shimmer"
                style={{
                  width: '65%',
                  height: '1rem',
                  margin: 0,
                  borderRadius: 'var(--cv-border-radius-sm, 4px)'
                }}
              />
            </div>
          </Show>
          <Show when={!state.showSkeleton}>
            <div
              class="cv-grid-title"
              style={{
                textAlign: item.textAlignment || 'center',
                justifyContent: item.textAlignment === 'left' ? 'flex-start' : item.textAlignment === 'right' ? 'flex-end' : 'center'
              }}
            >
              {item.title}
            </div>
          </Show>
        </a>
      ))}

    </div>
  );
}
