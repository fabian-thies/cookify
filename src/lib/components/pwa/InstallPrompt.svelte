<script lang="ts">
    import {Download, X} from 'lucide-svelte';
    import {Button} from '$lib/components/ui/button';
    import {m} from '$lib/paraglide/messages';
    import {getInstallPrompt} from './install.svelte';

    const prompt = getInstallPrompt();
</script>

{#if prompt.available}
    <aside
            aria-label={m['pwa.installTitle']()}
            class="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border/80 bg-card px-4 py-3"
            role="region"
    >
        <div class="flex min-w-0 items-start gap-2 sm:flex-1 sm:items-center sm:gap-3">
            <div class="hidden size-10 shrink-0 items-center sm:flex justify-center rounded-xl bg-primary/15 text-primary">
                <Download class="size-5"/>
            </div>
            <div class="min-w-0 flex-1">
                <p class="font-semibold leading-tight">{m['pwa.installTitle']()}</p>
                <p class="mt-1 text-sm text-muted-foreground">{m['pwa.installText']()}</p>
            </div>
            <button
                    aria-label={m['actions.close']()}
                    class="-mr-1 flex size-11 max-sm:-mt-2 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition hover:bg-accent hover:text-foreground"
                    onclick={prompt.dismiss}
                    type="button"
            >
                <X class="size-4"/>
            </button>
        </div>
        <div class="flex w-full justify-end sm:w-auto">
            <Button class="w-full sm:w-auto" onclick={prompt.install} size="sm">
                <Download class="size-4"/>
                {m['pwa.install']()}
            </Button>
        </div>
    </aside>
{/if}
