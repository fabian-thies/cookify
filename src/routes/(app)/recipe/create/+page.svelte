<script lang="ts">
    import {m} from "$lib/paraglide/messages";
    import RecipeEditor from "$lib/components/recipe/form/RecipeEditor.svelte";
    import type {RecipeDraft} from "$lib/components/recipe/form/draft";
    import ImportDialog from "$lib/components/recipe/import/ImportDialog.svelte";
    import AiRecipeDialog from "$lib/components/recipe/import/AiRecipeDialog.svelte";

    const {data} = $props();
    const aiEnabled = $derived(!!data.ai?.configured && !!data.ai?.enabled);
    let draft = $state<RecipeDraft>();
    let sourceUrl = $state("");
    let editor: ReturnType<typeof RecipeEditor>;

    // Wait for the cover before replacing the draft. Closing the dialog cancels both requests.
    async function handleImport(recipe: RecipeDraft, signal?: AbortSignal) {
        if (!recipe.image) return true;
        const formEl = document.querySelector('form[enctype="multipart/form-data"]') as HTMLFormElement;
        if (!formEl) return false;
        try {
            const imageUrl = recipe.image.trim();
            let res: Response | null = null;
            if (imageUrl.startsWith('blob:')) {
                res = await fetch(imageUrl);
            } else if (/^https?:\/\//i.test(imageUrl)) {
                res = await fetch('/api/recipes/image', {
                    method: 'POST',
                    headers: {'Content-Type': 'application/json'},
                    body: JSON.stringify({url: imageUrl}),
                    signal
                });
            }
            if (!res?.ok) return false;
            const blob = await res.blob();
            const fileInput = (formEl.querySelector('#picture') ?? formEl.querySelector('[name="picture"]')) as HTMLInputElement | null;
            if (!fileInput || signal?.aborted) return false;
            const extension = /^image\/(webp|png|gif|avif|heic|heif)$/.exec(blob.type)?.[1] ?? 'jpg';
            const fileName = `imported-image.${extension}`;
            const dt = new DataTransfer();
            dt.items.add(new File([blob], fileName, {type: blob.type || 'image/jpeg'}));
            fileInput.files = dt.files;
            fileInput.dispatchEvent(new Event('change', {bubbles: true}));
            return true;
        } catch {
            return false;
        }
    }

    async function applyImport(recipe: RecipeDraft, signal: AbortSignal) {
        const missingCover = !await handleImport(recipe, signal);
        if (signal.aborted) return;
        draft = recipe;
        sourceUrl = recipe.sourceUrl ?? "";
        return {missingCover};
    }

    function hasDraft() {
        return editor.hasChanges();
    }
</script>

<svelte:head>
    <title>{m["recipe.form.createTitle"]()} · Cookify</title>
</svelte:head>

<RecipeEditor bind:this={editor} {draft} bind:sourceUrl>
    <ImportDialog onImport={applyImport} {hasDraft}/>
    {#if aiEnabled}
        <AiRecipeDialog onImport={applyImport} {hasDraft}/>
    {/if}
</RecipeEditor>
