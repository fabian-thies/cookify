<script lang="ts">
    import {page} from "$app/state";
    import NavBar from "$lib/components/NavBar.svelte";
    import MobileNav from "$lib/components/MobileNav.svelte";
    import {Toaster} from "$lib/components/ui/sonner/index.js";

    let {children, data} = $props();
    const cooking = $derived(/^\/recipe\/\d+\/cook$/.test(page.url.pathname));
</script>

{#if !cooking}<NavBar user={data.user}/>{/if}
<Toaster offset={cooking ? 16 : 80} position="top-center" richColors/>

<main id="main-content" tabindex="-1" class={cooking ? "" : "page-shell pt-4 pb-[calc(var(--mobile-nav-height)+1.5rem)] sm:pt-6 lg:pb-12"}>
    {@render children()}
</main>

{#if !cooking}<MobileNav/>{/if}
