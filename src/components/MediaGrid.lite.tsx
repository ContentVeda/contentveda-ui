import { useStore, useRef, onMount, onUnMount, Show } from '@builder.io/mitosis';
import { observeLazyMount } from '../utils/lazyObserver';

export interface MediaGridItem {
  id: string;
  media?: { type: 'image' | 'video'; url: string };
  mapLinks?: { url: string }[];
  altText?: string;
  title?: string;
}

export interface MediaGridProps {
  primaryMedia: MediaGridItem;
  secondaryMedia?: MediaGridItem[];
  className?: string;
  isLoading?: boolean;
  lazyLoad?: boolean;
  lazyThreshold?: number;
  lazyRootMargin?: string;
}

export default function MediaGrid(props: MediaGridProps) {
  const rootRef = useRef<HTMLDivElement>(null);

  const state = useStore({
    isVisible: false,
    get shouldMount() {
      return props.lazyLoad === false || state.isVisible;
    },
    get showSkeleton() {
      return !!props.isLoading || !state.shouldMount;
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
    <div ref={rootRef} class={`cv-media-grid ${props.className || ''}`}>
      <Show when={state.showSkeleton}>
        <div style={{ display: 'contents' }}>
          <div class="cv-media-primary cv-image-shimmer" />
          <div class="cv-media-secondary-col">
            <div class="cv-media-secondary-item cv-image-shimmer" />
            <div class="cv-media-secondary-item cv-image-shimmer" />
          </div>
        </div>
      </Show>

      <Show when={!state.showSkeleton}>
        <div style={{ display: 'contents' }}>
          {props.primaryMedia && (
            <a href={props.primaryMedia.mapLinks?.[0]?.url || undefined} class="cv-media-primary" aria-label={props.primaryMedia.mapLinks?.[0]?.url ? (props.primaryMedia.altText || props.primaryMedia.title || "Media content") : undefined}>
              <Show when={props.primaryMedia.media?.type === 'video'}>
                <video src={props.primaryMedia.media?.url} autoPlay loop muted playsInline aria-hidden="true" class="cv-media-asset" />
              </Show>
              <Show when={props.primaryMedia.media?.type !== 'video'}>
                <img src={props.primaryMedia.media?.url} alt={props.primaryMedia.altText || props.primaryMedia.title || ''} class="cv-media-asset" />
              </Show>
            </a>
          )}

          {props.secondaryMedia && props.secondaryMedia.length > 0 && (
            <div class="cv-media-secondary-col">
              {props.secondaryMedia.map((item) => (
                <a href={item.mapLinks?.[0]?.url || undefined} class="cv-media-secondary-item" key={item.id} aria-label={item.mapLinks?.[0]?.url ? (item.altText || item.title || "Media content") : undefined}>
                  <Show when={item.media?.type === 'video'}>
                    <video src={item.media?.url} autoPlay loop muted playsInline aria-hidden="true" class="cv-media-asset" />
                  </Show>
                  <Show when={item.media?.type !== 'video'}>
                    <img src={item.media?.url} alt={item.altText || item.title || ''} class="cv-media-asset" />
                  </Show>
                </a>
              ))}
            </div>
          )}
        </div>
      </Show>
    </div>
  );
}
