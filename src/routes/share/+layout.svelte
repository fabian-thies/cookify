<script lang="ts">
    import {page} from "$app/state";
    import {ChefHat} from "lucide-svelte";
    import {Toaster} from "$lib/components/ui/sonner";
    import {m} from "$lib/paraglide/messages";

    let {children} = $props();
    const cooking = $derived(page.url.searchParams.get("cook") === "1");
</script>

<Toaster position="top-center" offset={cooking ? 16 : 80} richColors/>
{#if !cooking}
    <a class="skip-link" href="#main-content">{m["a11y.skipToContent"]()}</a>
    <header class="flex justify-center border-b border-border/60 bg-card/80 px-4 pt-[max(0.5rem,env(safe-area-inset-top))] pb-2">
        <a class="cookify flex min-h-11 items-center gap-2 rounded-lg px-2 text-2xl font-semibold tracking-tight transition hover:text-primary" href="/">
            <ChefHat class="size-6 text-primary" strokeWidth={1.8} aria-hidden="true"/>
            cookify
        </a>
    </header>
{/if}
<main id="main-content" tabindex="-1" class="page-shell pt-4 pb-[calc(3rem+env(safe-area-inset-bottom))] sm:pt-6">
    {@render children()}
</main>
