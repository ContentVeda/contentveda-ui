<svelte:options runes={false} />
<script context="module" lang="ts">
  export interface RowScrollableItem {
    id: string;
    title?: string;
    subtitle?: string;
    media?: {
      type: "image" | "video";
      url: string;
    };
    mapLinks?: {
      url: string;
    }[];
  }

  export interface RowScrollableConfig {
    showArrows?: boolean;
    hideArrowsIfNoScroll?: boolean;
    hideScrollbar?: boolean;
  }

  export interface RowScrollableProps {
    items: RowScrollableItem[];
    title?: string;
    className?: string;
    config?: RowScrollableConfig;
    isLoading?: boolean;
    lazyLoad?: boolean;
    lazyThreshold?: number;
    lazyRootMargin?: string;
  }
</script>

<script lang="ts">
  import { onDestroy, onMount } from "svelte";

  import { observeLazyMount } from "../utils/lazyObserver";

  export let lazyLoad: RowScrollableProps["lazyLoad"];
  export let lazyThreshold: RowScrollableProps["lazyThreshold"];
  export let lazyRootMargin: RowScrollableProps["lazyRootMargin"];
  export let isLoading: RowScrollableProps["isLoading"];
  export let config: RowScrollableProps["config"];
  export let className: RowScrollableProps["className"];
  export let title: RowScrollableProps["title"];
  export let items: RowScrollableProps["items"];
  function stringifyStyles(stylesObj) {
    let styles = "";
    for (let key in stylesObj) {
      const dashedKey = key.replace(/[A-Z]/g, function (match) {
        return "-" + match.toLowerCase();
      });
      styles += dashedKey + ":" + stylesObj[key] + ";";
    }
    return styles;
  }

  function checkScroll() {
    const el = rowRef;
    if (el) {
      hasOverflow = el.scrollWidth > el.clientWidth + 5;
      canScrollLeft = el.scrollLeft > 5;
      canScrollRight = el.scrollLeft + el.clientWidth < el.scrollWidth - 5;
    }
  }
  function scroll(direction: "left" | "right") {
    const el = rowRef;
    if (el) {
      const scrollAmount = 300;
      el.scrollBy({
        left: direction === "left" ? -scrollAmount : scrollAmount,
        behavior: "smooth",
      });
    }
  }
  $: shouldMount = () => {
    return lazyLoad === false || isVisible;
  };
  $: showSkeleton = () => {
    return !!isLoading || !shouldMount();
  };
  $: showArrows = () => {
    if (config?.showArrows === false) return false;
    if (config?.hideArrowsIfNoScroll !== false && !hasOverflow) return false;
    return true;
  };

  let containerRef;
  let rowRef;

  let canScrollLeft = false;
  let canScrollRight = false;
  let hasOverflow = false;
  let isVisible = false;
  let observerBox = {
    disconnect: null as (() => void) | null,
    row: null as any,
  };

  onMount(() => {
    const el = rowRef;
    if (el) {
      el.addEventListener("scroll", checkScroll);
      checkScroll();
      // Allow DOM to render then check
      setTimeout(() => {
        checkScroll();
      }, 150);
      if (typeof ResizeObserver !== "undefined") {
        observerBox.row = new ResizeObserver(() => checkScroll());
        observerBox.row.observe(el);
      }
    }
    window.addEventListener("resize", checkScroll);
    if (lazyLoad === false) {
      isVisible = true;
      return;
    }
    if (containerRef) {
      observerBox.disconnect = observeLazyMount(
        containerRef,
        () => {
          isVisible = true;
        },
        lazyThreshold ?? 0.1,
        lazyRootMargin ?? "200px"
      );
    }
  });

  onDestroy(() => {
    const el = rowRef;
    if (el) {
      el.removeEventListener("scroll", checkScroll);
    }
    // Guarded: Svelte 5 runs onDestroy during *server* teardown too, so an
    // unguarded window access here throws `window is not defined` and 500s any
    // SSR page that renders this component — it never reaches the listener it
    // was trying to remove, because onMount never added one.
    if (typeof window !== "undefined") {
      window.removeEventListener("resize", checkScroll);
    }
    if (observerBox.disconnect) observerBox.disconnect();
    if (observerBox.row) {
      observerBox.row.disconnect();
      observerBox.row = null;
    }
  });
</script>

<div
  bind:this={containerRef}
  class={`cv-scrollable-container ${className || ""}`}
>
  {#if title}
    <h3 class="cv-scrollable-title">{title}</h3>
  {/if}
  <div
    style={stringifyStyles({
      position: "relative",
    })}
    class="cv-scrollable-wrapper"
  >
    <div
      role="region"
      bind:this={rowRef}
      class={`cv-scrollable-row ${
        config?.hideScrollbar ? "cv-scrollable-hide-scrollbar" : ""
      }`}
      aria-label={title || "Scrollable items"}
      tabIndex={0}
    >
      {#each items as item (item.id)}
        <a
          href={item.mapLinks?.[0]?.url || undefined}
          class={`cv-scrollable-card ${
            showSkeleton() ? "cv-image-shimmer" : ""
          }`}
        >
          {#if !showSkeleton()}
            {#if item.media?.url}
              <div class="cv-scrollable-img-wrap">
                {#if item.media?.type === "video"}
                  <video
                    aria-hidden="true"
                    class="cv-scrollable-img"
                    src={item.media?.url}
                    autoPlay={true}
                    loop={true}
                    muted={true}
                    playsInline={true}
                  />
                {/if}
                {#if item.media?.type !== "video"}
                  <img
                    class="cv-scrollable-img"
                    src={item.media?.url}
                    alt={item.title || ""}
                  />
                {/if}
              </div>
            {/if}
            <div class="cv-scrollable-body">
              {#if item.title}
                <div class="cv-scrollable-card-title">{item.title}</div>
              {/if}
              {#if item.subtitle}
                <div class="cv-scrollable-card-sub">{item.subtitle}</div>
              {/if}
            </div>
          {/if}</a
        >
      {/each}
    </div>
    {#if showArrows()}
      <div
        style={stringifyStyles({
          display: "contents",
        })}
      >
        <button
          style={stringifyStyles({
            opacity: !canScrollLeft ? "0.35" : "1",
            pointerEvents: !canScrollLeft ? "none" : "auto",
          })}
          type="button"
          class="cv-scrollable-arrow prev"
          aria-label="Scroll left"
          disabled={!canScrollLeft}
          on:click={(event) => {
            scroll("left");
          }}
          ><svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            aria-hidden="true"
            focusable="false"><path d="M15 19l-7-7 7-7" /></svg
          ></button
        ><button
          style={stringifyStyles({
            opacity: !canScrollRight ? "0.35" : "1",
            pointerEvents: !canScrollRight ? "none" : "auto",
          })}
          type="button"
          class="cv-scrollable-arrow next"
          aria-label="Scroll right"
          disabled={!canScrollRight}
          on:click={(event) => {
            scroll("right");
          }}
          ><svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            aria-hidden="true"
            focusable="false"><path d="M9 5l7 7-7 7" /></svg
          ></button
        >
      </div>
    {/if}
  </div>
</div>