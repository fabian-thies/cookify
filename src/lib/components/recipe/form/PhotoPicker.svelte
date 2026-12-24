<script lang="ts">
    import {Camera, Link, LoaderCircle} from "lucide-svelte";
    import {m} from "$lib/paraglide/messages";
    import {Input} from "$lib/components/ui/input";
    import {Button} from "$lib/components/ui/button";
    import * as Tabs from "$lib/components/ui/tabs";
    import {imageVariantUrl} from "$lib/images";
    import {normalizeRecipeSourceUrl} from "$lib/recipe-source";

    let {
        image,
        required = false,
        compact = false,
        remoteLoading = $bindable(false),
        disabled = false,
        idPrefix = 'picture',
        name = 'picture',
        label,
        file = $bindable<File | null>(null)
    }: {
        image?: string;
        required?: boolean;
        compact?: boolean;
        remoteLoading?: boolean;
        disabled?: boolean;
        idPrefix?: string;
        name?: string | null;
        label?: string;
        file?: File | null;
    } = $props();
    let input = $state<HTMLInputElement>();
    let urlInput = $state<HTMLInputElement | null>(null);
    let files = $state<FileList>();
    let remoteFiles = $state<FileList>();
    let source = $state('upload');
    let pictureUrl = $state('');
    let remoteError = $state(false);
    let urlTouched = $state(false);
    let previewUrl = $state('');
    let previewFailed = $state(false);
    const invalidUrl = $derived(!!pictureUrl.trim() && !normalizeRecipeSourceUrl(pictureUrl));
    const inputId = $derived(idPrefix);
    const urlInputId = $derived(idPrefix === 'picture' ? 'pictureUrl' : `${idPrefix}-url`);
    const labelId = $derived(`${idPrefix}-label`);
    const hintId = $derived(`${idPrefix}-hint`);
    const urlHintId = $derived(`${idPrefix}-url-hint`);
    const statusId = $derived(`${idPrefix}-status`);
    const selectedFile = $derived(source === 'upload' ? files?.[0] : remoteFiles?.[0]);
    const tooLarge = $derived(!!selectedFile && selectedFile.size > 15 * 1024 * 1024);
    const hasSelection = $derived(!!selectedFile || (source === 'link' && !!pictureUrl));

    $effect(() => {
        file = !tooLarge && selectedFile ? selectedFile : null;
    });

    $effect(() => {
        const url = selectedFile && !tooLarge ? URL.createObjectURL(selectedFile) : '';
        previewUrl = url;
        previewFailed = false;
        return () => { if (url) URL.revokeObjectURL(url); };
    });

    $effect(() => {
        input?.setCustomValidity(tooLarge ? m["recipe.form.details.photoTooLarge"]() : '');
    });

    $effect(() => {
        urlInput?.setCustomValidity(remoteLoading ? m["recipe.form.details.photoLoading"]()
            : invalidUrl || remoteError ? m["recipe.form.details.photoImportError"]() : '');
    });

    $effect(() => {
        const url = normalizeRecipeSourceUrl(pictureUrl);
        remoteFiles = undefined;
        remoteError = false;
        remoteLoading = false;
        if (source !== 'link' || !url) return;
        const controller = new AbortController();
        remoteLoading = true;
        const timer = setTimeout(async () => {
            try {
                const response = await fetch('/api/recipes/image', {
                    method: 'POST',
                    headers: {'Content-Type': 'application/json'},
                    body: JSON.stringify({url}),
                    signal: controller.signal
                });
                if (!response.ok) throw new Error();
                const blob = await response.blob();
                if (controller.signal.aborted) return;
                const transfer = new DataTransfer();
                transfer.items.add(new File([blob], 'recipe-image.webp', {type: 'image/webp'}));
                remoteFiles = transfer.files;
            } catch {
                if (!controller.signal.aborted) remoteError = true;
            } finally {
                if (!controller.signal.aborted) remoteLoading = false;
            }
        }, 500);
        return () => {
            clearTimeout(timer);
            controller.abort();
        };
    });

    function resetSelection() {
        if (source === 'link') {
            pictureUrl = '';
            urlInput?.focus();
        } else {
            if (input) input.value = '';
            files = undefined;
            input?.dispatchEvent(new Event('change', {bubbles: true}));
            input?.focus();
        }
    }

    export function clear() {
        pictureUrl = '';
        urlTouched = false;
        remoteFiles = undefined;
        remoteError = false;
        remoteLoading = false;
        if (input) input.value = '';
        files = undefined;
        file = null;
    }
</script>

{#snippet preview(src: string)}
    <img {src} alt={m["recipe.form.details.photoPreview"]()} decoding="async" onerror={() => previewFailed = true}
         class={compact ? "h-32 w-full object-contain" : "aspect-[4/3] max-h-72 w-full object-cover"}/>
{/snippet}

<div class="min-w-0 space-y-2">
    <p id={labelId} class="text-sm font-medium">{label ?? m["recipe.form.details.previewLabel"]()}</p>
    <Tabs.Root bind:value={source} class="@container min-w-0 gap-3">
        <Tabs.List class="grid h-auto min-h-[50px] w-full grid-cols-1 @min-[12rem]:grid-cols-2" aria-labelledby={labelId}>
            <Tabs.Trigger value="upload" class="h-auto min-h-11 min-w-0 whitespace-normal wrap-anywhere px-1" {disabled}>
                <Camera class="hidden size-4 shrink-0 @min-[15rem]:block" aria-hidden="true"/>{m["recipe.form.details.photoUpload"]()}
            </Tabs.Trigger>
            <Tabs.Trigger value="link" class="h-auto min-h-11 min-w-0 whitespace-normal wrap-anywhere px-1" {disabled}>
                <Link class="hidden size-4 shrink-0 @min-[15rem]:block" aria-hidden="true"/>{m["recipe.form.details.photoLink"]()}
            </Tabs.Trigger>
        </Tabs.List>
        <Tabs.Content value="upload" class="min-w-0">
            <div class="relative overflow-hidden rounded-xl border border-input bg-muted/40 transition-colors hover:border-primary hover:bg-accent/40 focus-within:ring-2 focus-within:ring-ring focus-within:ring-offset-2 focus-within:ring-offset-background {previewUrl || image ? '' : 'border-dashed'}">
                <input bind:this={input} bind:files id={inputId} name={name || undefined} type="file" accept="image/*"
                       disabled={disabled || source !== 'upload'} onchange={() => source = 'upload'} {required}
                       aria-describedby={`${hintId} ${statusId}`} aria-invalid={tooLarge}
                       aria-label={selectedFile || image ? m["recipe.form.details.changePhoto"]() : m["recipe.form.details.choosePhoto"]()}
                       class="absolute inset-0 z-10 h-full w-full cursor-pointer opacity-0 disabled:cursor-not-allowed"/>
                {#if (previewUrl || image) && source === 'upload' && !previewFailed && !tooLarge}
                    {@render preview(previewUrl || imageVariantUrl(image, 'medium'))}
                {:else if previewFailed}
                    <p class="px-4 pt-3 text-center text-sm text-muted-foreground">{m["recipe.form.details.photoNoPreview"]()}</p>
                {/if}
                <div class="flex items-center justify-center gap-2 px-4 py-3 text-sm font-medium wrap-anywhere {previewUrl || image ? 'min-h-12 bg-background' : compact ? 'min-h-16' : 'min-h-28 flex-col'}">
                    <Camera class="size-5 shrink-0 text-primary" aria-hidden="true"/>
                    {selectedFile || image ? m["recipe.form.details.changePhoto"]() : m["recipe.form.details.choosePhoto"]()}
                </div>
            </div>
            <p id={hintId} class="mt-2 text-xs leading-relaxed text-muted-foreground">{m["recipe.form.details.photoHint"]()}</p>
        </Tabs.Content>
        <Tabs.Content value="link" class="min-w-0 space-y-3">
            <div class="space-y-2">
                <label for={urlInputId} class="sr-only">{m["recipe.form.details.photoLink"]()}</label>
                <Input bind:ref={urlInput} id={urlInputId} type="url" bind:value={pictureUrl}
                       placeholder="https://example.org/a.jpg" maxlength={2048} {required}
                       disabled={disabled || source !== 'link'} autocapitalize="off" spellcheck={false}
                       onblur={() => urlTouched = true} oninvalid={() => urlTouched = true}
                       oninput={() => urlTouched = false}
                       aria-invalid={remoteError || (urlTouched && invalidUrl)} aria-describedby={`${urlHintId} ${statusId}`}/>
                <p id={urlHintId} class="text-xs leading-relaxed text-muted-foreground">{m["recipe.form.details.photoUrlHint"]()}</p>
            </div>
            {#if name && source === 'link'}
                <input type="file" {name} bind:files={remoteFiles} {disabled} hidden/>
            {/if}
            {#if remoteLoading}
                <div class="flex min-h-16 items-center justify-center gap-2 text-sm text-muted-foreground" aria-busy="true" role="status">
                    <LoaderCircle class="size-5 animate-spin motion-reduce:animate-none" aria-hidden="true"/>
                    {m["recipe.form.details.photoLoading"]()}
                </div>
            {:else if (previewUrl || (!pictureUrl && image)) && source === 'link' && !previewFailed}
                <div class="overflow-hidden rounded-xl border bg-muted/40">
                    {@render preview(previewUrl || imageVariantUrl(image, 'medium'))}
                </div>
            {/if}
        </Tabs.Content>
    </Tabs.Root>
    <div id={statusId} aria-live="polite" class="space-y-2 empty:hidden">
        {#if source === 'link' && (remoteError || (urlTouched && invalidUrl) || previewFailed)}
            <p class="text-sm text-destructive">{m["recipe.form.details.photoImportError"]()}</p>
        {:else if source === 'link' && remoteFiles?.length && !remoteLoading}
            <p class="text-sm text-muted-foreground">{m["recipe.form.details.photoReady"]()}</p>
        {:else if source === 'upload' && selectedFile}
            <p class="wrap-anywhere text-xs leading-relaxed text-muted-foreground">{selectedFile.name}</p>
        {/if}
        {#if tooLarge}<p class="text-sm text-destructive">{m["recipe.form.details.photoTooLarge"]()}</p>{/if}
    </div>
    {#if hasSelection}
        <Button type="button" variant="outline" class="min-h-11 w-full" {disabled} onclick={resetSelection}>
            {m["recipe.form.details.resetPhoto"]()}
        </Button>
    {/if}
</div>
