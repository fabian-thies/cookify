<script lang="ts">
    import * as Dialog from "$lib/components/ui/dialog";
    import * as Tabs from "$lib/components/ui/tabs";
    import {Button, buttonVariants} from "$lib/components/ui/button";
    import {Label} from "$lib/components/ui/label";
    import {Textarea} from "$lib/components/ui/textarea";
    import {Checkbox} from "$lib/components/ui/checkbox";
    import {Spinner} from "$lib/components/ui/spinner";
    import SelectComponent from "$lib/components/ui/select/SelectComponent.svelte";
    import PhotoPicker from "$lib/components/recipe/form/PhotoPicker.svelte";
    import {m} from "$lib/paraglide/messages";
    import {toast} from "svelte-sonner";
    import {Sparkles} from "lucide-svelte";
    import type {AiRecipeResult} from "$lib/types/ai";
    import type {ImportRecipe} from "../form/draft";
    import {aiError, dialogRequest} from "./request.svelte";

    const {onImport, hasDraft}: {onImport: ImportRecipe; hasDraft?: () => boolean} = $props();
    const request = dialogRequest();

    let open = $state(false);
    let tab = $state("text");
    let prompt = $state("");
    let remoteLoading = $state(false);
    let selectedPhoto = $state<File | null>(null);
    let photoPicker = $state<ReturnType<typeof PhotoPicker> | null>(null);
    let mode = $state("recipe-photo");
    let useAsCover = $derived(mode === "dish-photo");

    $effect(() => {
        if (selectedPhoto && request.error === m["recipe.ai.photoRequired"]()) request.error = "";
    });

    const photoModes = [
        {value: "recipe-photo", label: m["recipe.ai.photoModes.recipe"]()},
        {value: "dish-photo", label: m["recipe.ai.photoModes.dish"]()},
        {value: "ingredients-photo", label: m["recipe.ai.photoModes.ingredients"]()}
    ];

    function handleGenerate() {
        const formData = new FormData();
        formData.append("action", "generate");

        if (tab === "text") {
            if (!prompt.trim()) {
                request.error = m["recipe.ai.promptRequired"]();
                document.getElementById("ai-prompt")?.focus();
                return;
            }
            formData.append("mode", "text");
            formData.append("prompt", prompt.trim());
        } else {
            if (!selectedPhoto) {
                request.error = m["recipe.ai.photoRequired"]();
                return;
            }
            formData.append("mode", mode);
            formData.append("image", selectedPhoto);
        }

        request.run(async signal => {
            const response = await fetch("/api/ai/recipe", {method: "POST", body: formData, signal});
            if (!response.ok) {
                request.error = aiError(response.status, m["recipe.ai.error"]());
                return;
            }
            const recipe = await response.json() as AiRecipeResult;
            if (signal.aborted) return;
            const cover = tab === "photo" && useAsCover && selectedPhoto ? URL.createObjectURL(selectedPhoto) : null;
            if (cover) recipe.image = cover;
            try {
                const result = await onImport(recipe, signal);
                if (signal.aborted) return;
                open = false;
                prompt = "";
                photoPicker?.clear();
                if (result?.missingCover) toast.warning(m["recipe.import.noImage"]());
                else toast.success(m["recipe.ai.success"]());
            } finally {
                if (cover) URL.revokeObjectURL(cover);
            }
        }, m["recipe.ai.error"]());
    }
</script>

<Dialog.Root bind:open onOpenChange={value => { if (!value) request.cancel(); }}>
    <Dialog.Trigger class={buttonVariants({variant: "outline", class: "min-h-11 gap-1.5 max-sm:flex-auto max-sm:px-2"})}>
        <Sparkles class="size-4" aria-hidden="true"/>{m["recipe.ai.button"]()}
    </Dialog.Trigger>
    <Dialog.Content class="sm:max-w-[550px]">
        <Dialog.Header>
            <Dialog.Title>{m["recipe.ai.title"]()}</Dialog.Title>
            <Dialog.Description>{m["recipe.ai.description"]()}</Dialog.Description>
        </Dialog.Header>
        {#if hasDraft?.()}
            <p class="rounded-lg bg-accent px-3 py-2 text-sm">{m["recipe.form.unsavedImport"]()}</p>
        {/if}

        <Tabs.Root bind:value={tab} onValueChange={() => request.error = ""} class="min-w-0 gap-4">
            <Tabs.List class="grid h-auto min-h-[50px] w-full grid-cols-2" aria-label={m["recipe.ai.title"]()}>
                <Tabs.Trigger value="text" class="min-h-11" disabled={request.pending}>{m["recipe.ai.tabs.text"]()}</Tabs.Trigger>
                <Tabs.Trigger value="photo" class="min-h-11" disabled={request.pending}>{m["recipe.ai.tabs.photo"]()}</Tabs.Trigger>
            </Tabs.List>
            <Tabs.Content value="text" class="min-w-0 space-y-2">
                <Label for="ai-prompt" class="leading-snug">{m["recipe.ai.promptLabel"]()}</Label>
                <Textarea id="ai-prompt" bind:value={prompt} placeholder={m["recipe.ai.promptPlaceholder"]()}
                          disabled={request.pending} rows={4} maxlength={4000} required
                          aria-invalid={!!request.error && !prompt.trim()}
                          aria-describedby={request.error ? "ai-error" : "ai-hint"}
                          oninput={() => request.error = ""}/>
                <p id="ai-hint" class="text-xs leading-relaxed text-muted-foreground">{m["recipe.ai.coverHint"]()}</p>
            </Tabs.Content>

            <Tabs.Content value="photo" class="min-w-0 space-y-4">
                <PhotoPicker bind:this={photoPicker} idPrefix="ai-photo" name={null} label={m["recipe.ai.photoLabel"]()}
                             bind:file={selectedPhoto} bind:remoteLoading disabled={request.pending} compact/>
                <div class="flex min-w-0 flex-col gap-2">
                    <Label for="ai-photo-mode" class="leading-snug">{m["recipe.ai.photoModeLabel"]()}</Label>
                    <SelectComponent class="w-full" name="ai-photo-mode" options={photoModes}
                                     groupLabel={m["recipe.ai.photoModeLabel"]()} bind:value={mode} disabled={request.pending}/>
                </div>
                <div class="relative flex min-h-11 items-center">
                    <Checkbox id="ai-use-cover" class="absolute left-0 z-10 size-5" bind:checked={useAsCover} disabled={request.pending}/>
                    <Label class="min-h-11 flex-1 cursor-pointer pl-7 leading-snug" for="ai-use-cover">{m["recipe.ai.useAsCover"]()}</Label>
                </div>
            </Tabs.Content>
        </Tabs.Root>

        {#if request.error}
            <p id="ai-error" role="alert" class="text-sm text-destructive">{request.error}</p>
        {/if}

        <Dialog.Footer>
            <Button variant="outline" onclick={() => { request.cancel(); open = false; }} type="button">
                {m["actions.cancel"]()}
            </Button>
            <Button onclick={handleGenerate} disabled={request.pending || (tab === "photo" && remoteLoading)} aria-busy={request.pending} type="button">
                {#if request.pending}
                    <Spinner aria-hidden="true"/>{m["recipe.ai.generating"]()}
                {:else}
                    <Sparkles class="size-4" aria-hidden="true"/>{m["recipe.ai.generate"]()}
                {/if}
            </Button>
        </Dialog.Footer>
    </Dialog.Content>
</Dialog.Root>
