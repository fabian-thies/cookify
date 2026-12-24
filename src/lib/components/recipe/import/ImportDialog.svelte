<script lang="ts">
    import * as Dialog from "$lib/components/ui/dialog";
    import {buttonVariants, Button} from "$lib/components/ui/button";
    import {Input} from "$lib/components/ui/input";
    import {Label} from "$lib/components/ui/label";
    import {Spinner} from "$lib/components/ui/spinner";
    import {m} from "$lib/paraglide/messages";
    import {Link} from "lucide-svelte";
    import {toast} from "svelte-sonner";
    import {MAX_RECIPE_SOURCE_URL_LENGTH, normalizeRecipeSourceUrl} from "$lib/recipe-source";
    import type {ImportRecipe, RecipeDraft} from "../form/draft";
    import {dialogRequest} from "./request.svelte";

    const {onImport, hasDraft}: {onImport: ImportRecipe; hasDraft?: () => boolean} = $props();

    let open = $state(false);
    let url = $state("");
    let input = $state<HTMLInputElement | null>(null);
    const request = dialogRequest();

    function handleImport() {
        const sourceUrl = normalizeRecipeSourceUrl(url);
        if (!sourceUrl) {
            request.error = url.trim() ? m["recipe.import.invalidUrl"]() : m["recipe.import.urlRequired"]();
            input?.focus();
            return;
        }

        request.run(async signal => {
            const response = await fetch('/api/recipes/scrape', {
                method: 'POST',
                headers: {'Content-Type': 'application/json'},
                body: JSON.stringify({url: sourceUrl}),
                signal
            });
            if (!response.ok) {
                request.error = response.status === 404 ? m["recipe.import.noRecipe"]() : m["recipe.import.scrapeError"]();
                return;
            }

            const recipe: RecipeDraft = await response.json();
            if (signal.aborted) return;
            const result = await onImport({...recipe, sourceUrl: normalizeRecipeSourceUrl(recipe.sourceUrl) ?? sourceUrl}, signal);
            if (signal.aborted) return;
            open = false;
            url = "";
            if (result?.missingCover) toast.warning(m["recipe.import.noImage"]());
            else toast.success(m["recipe.import.success"]());
        }, m["recipe.import.scrapeError"]());
    }
</script>

<Dialog.Root bind:open onOpenChange={value => { if (!value) request.cancel(); }}>
    <Dialog.Trigger class={buttonVariants({variant: "outline", class: "min-h-11 gap-1.5 max-sm:flex-auto max-sm:px-2"})}>
        <Link class="size-4" aria-hidden="true"/>{m["recipe.import.button"]()}
    </Dialog.Trigger>
    <Dialog.Content>
        <Dialog.Header>
            <Dialog.Title>{m["recipe.import.title"]()}</Dialog.Title>
            <Dialog.Description>{m["recipe.import.description"]()}</Dialog.Description>
        </Dialog.Header>
        {#if hasDraft?.()}
            <p class="rounded-lg bg-accent px-3 py-2 text-sm">{m["recipe.form.unsavedImport"]()}</p>
        {/if}
        <div class="flex flex-col gap-2">
            <Label for="import-url">{m["recipe.import.urlLabel"]()}</Label>
            <Input id="import-url" bind:ref={input} bind:value={url} placeholder={m["recipe.import.urlPlaceholder"]()}
                   type="url" required maxlength={MAX_RECIPE_SOURCE_URL_LENGTH} autocapitalize="off" spellcheck={false}
                   disabled={request.pending} aria-invalid={!!request.error}
                   aria-describedby={request.error ? "import-error" : undefined}
                   oninput={() => request.error = ""}
                   onkeydown={e => {
                       if (e.key === "Enter" && !e.isComposing) {
                           e.preventDefault();
                           handleImport();
                       }
                   }}/>
            {#if request.error}
                <p id="import-error" role="alert" class="text-sm text-destructive">{request.error}</p>
            {/if}
        </div>
        <Dialog.Footer>
            <Button variant="outline" onclick={() => { request.cancel(); open = false; }} type="button">
                {m["actions.cancel"]()}
            </Button>
            <Button onclick={handleImport} disabled={request.pending} aria-busy={request.pending} type="button">
                {#if request.pending}
                    <Spinner aria-hidden="true"/>{m["recipe.import.loading"]()}
                {:else}
                    {m["recipe.import.button"]()}
                {/if}
            </Button>
        </Dialog.Footer>
    </Dialog.Content>
</Dialog.Root>
