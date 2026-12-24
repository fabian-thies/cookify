<script lang="ts">
    import {Toaster as Sonner, type ToasterProps as SonnerProps} from "svelte-sonner";

    let {...restProps}: SonnerProps = $props();
</script>

<Sonner
        {...restProps}
        class="toaster group"
        style="--normal-bg: var(--color-popover); --normal-text: var(--color-popover-foreground); --normal-border: var(--color-border);"
        theme="dark"
/>

<style>
    :global(.toaster [data-sonner-toast][data-styled=true] [data-button]) {
        min-height: var(--touch-target);
        padding: 0.5rem 0.75rem;
        border-radius: 0.5rem;
        font-size: 0.875rem;
    }
</style>
