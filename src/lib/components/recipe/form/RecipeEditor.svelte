<script lang="ts">
    import {enhance} from "$app/forms";
    import {goto} from "$app/navigation";
    import type {SubmitFunction} from "@sveltejs/kit";
    import {onMount, type Snippet, tick, untrack} from "svelte";
    import {Check} from "lucide-svelte";
    import {toast} from "svelte-sonner";
    import {m} from "$lib/paraglide/messages";
    import {Button} from "$lib/components/ui/button";
    import {Spinner} from "$lib/components/ui/spinner";
    import * as Card from "$lib/components/ui/card";
    import type {RecipeDraft} from "./draft";
    import UnsavedChanges from "./UnsavedChanges.svelte";
    import General from "./General.svelte";
    import Details from "./Details.svelte";
    import Ingredients from "./Ingredients.svelte";
    import Steps from "./Steps.svelte";
    import Tips from "./Tips.svelte";
    import TagInput from "./TagInput.svelte";
    import PhotoPicker from "./PhotoPicker.svelte";
    import Nutrition from "./Nutrition.svelte";

    let {
        recipeId, draft, visibility = "public", sourceUrl = $bindable(""), children
    }: {
        recipeId?: number;
        draft?: RecipeDraft;
        visibility?: string;
        sourceUrl?: string;
        children?: Snippet;
    } = $props();

    let form = $state<HTMLFormElement>();
    let changes: ReturnType<typeof UnsavedChanges>;
    let selectedVisibility = $state(untrack(() => visibility));
    let ready = $state(false);
    let saving = $state(false);
    let saved = $state(false);
    let error = $state("");
    let actionHeight = $state(60);

    onMount(() => { ready = true; });

    export function hasChanges() {
        return changes.hasChanges();
    }

    function revealFocus(event: FocusEvent) {
        const field = event.target;
        if (!(field instanceof HTMLElement) || !field.matches(":focus-visible")) return;
        // Native Tab navigation can leave the focused control behind the sticky action bar.
        requestAnimationFrame(() => {
            if (document.activeElement === field) field.scrollIntoView({block: "nearest"});
        });
    }

    function validate(event: Event) {
        const field = event.target;
        if (field instanceof HTMLTextAreaElement || field instanceof HTMLInputElement && field.type === "text") {
            if (field.required) {
                field.setCustomValidity(!field.value.trim() ? m["recipe.form.requiredError"]() : "");
            }
        }
        error = "";
    }

    const save: SubmitFunction = ({cancel}) => {
        if (saving || saved) return cancel();
        saving = true;
        error = "";
        return async ({result}) => {
            if (result.type === "success" && result.data?.id) {
                saved = true;
                toast.success(recipeId ? m["recipe.saveSuccess"]() : m["recipe.createSuccess"]());
                await goto(`/recipe/${result.data.id}`);
                return;
            }

            saving = false;
            const failure = result.type === "failure" ? result.data : null;
            let invalidField: string | undefined;
            if (failure?.sourceUrlInvalid) {
                error = m["recipe.form.general.sourceUrlInvalid"]();
                invalidField = "#sourceUrl";
            } else if (failure?.imageInvalid || failure?.pictureTooLarge || failure?.imageSaveFailed) {
                error = failure.pictureTooLarge ? m["recipe.form.details.photoTooLarge"]() : m["recipe.form.details.photoImportError"]();
                invalidField = "#picture:not(:disabled), #pictureUrl:not(:disabled)";
            } else {
                error = recipeId ? m["recipe.saveError"]() : m["recipe.createError"]();
            }
            if (invalidField) {
                await tick();
                form?.querySelector<HTMLInputElement>(invalidField)?.focus();
            }
        };
    };
</script>

<UnsavedChanges bind:this={changes} {form} {saved}/>

<header class="mb-5 flex flex-wrap items-center justify-between gap-3">
    <h1 class="page-title">{recipeId ? m["recipe.form.editTitle"]() : m["recipe.form.createTitle"]()}</h1>
    <fieldset disabled={!ready || saving} class="flex min-w-0 flex-wrap gap-2 empty:hidden max-sm:w-full">
        {@render children?.()}
    </fieldset>
</header>

<form bind:this={form} action={recipeId ? "?/updateRecipe" : "?/createRecipe"}
      style:--action-height={actionHeight + "px"} class="max-sm:-mx-4 max-sm:px-4"
      enctype="multipart/form-data" method="POST" aria-busy={!ready || saving} use:enhance={save} oninput={validate}>
    <fieldset class="grid min-w-0 grid-cols-1 gap-4 sm:gap-6 md:grid-cols-2 lg:grid-cols-[minmax(0,2fr)_minmax(19rem,1fr)]"
              disabled={!ready} inert={saving} onfocusin={revealFocus}>
        {#key draft}
            <General {draft} bind:sourceUrl/>
            <Details {draft} bind:visibility={selectedVisibility}/>
            <div class="min-w-0 space-y-4 sm:space-y-6 md:col-span-2 lg:col-span-1">
                <Ingredients ingredients={draft?.ingredients}/>
                <Steps steps={draft?.steps}/>
                <Tips tips={draft?.tips}/>
            </div>
        {/key}
        <div class="min-w-0 space-y-4 sm:space-y-6 md:col-span-2 lg:col-span-1">
            <Card.Root>
                <Card.Content class="grid min-w-0 items-start gap-4 sm:gap-6 md:grid-cols-2 lg:grid-cols-1">
                    <PhotoPicker image={recipeId ? draft?.image ?? undefined : undefined}/>
                    {#key draft}
                        <TagInput initialTags={draft?.tags}/>
                    {/key}
                </Card.Content>
            </Card.Root>
            {#key draft}
                <Nutrition values={draft?.nutrition}/>
            {/key}
        </div>
    </fieldset>

    <div class="editor-actions z-20 mt-5 border-t bg-background/95 py-2 backdrop-blur max-sm:-mx-4 max-sm:px-4 md:mt-6" bind:clientHeight={actionHeight}>
        {#if error}<p role="alert" class="mb-2 text-sm text-destructive sm:text-right">{error}</p>{/if}
        <div class="flex flex-wrap items-center justify-end gap-2">
            <Button class="px-3" href={recipeId ? `/recipe/${recipeId}` : "/"} disabled={saving} variant="ghost">
                {m["actions.cancel"]()}
            </Button>
            <Button class="min-h-11 px-3 max-sm:flex-1 sm:min-w-48" disabled={!ready || saving} aria-busy={saving} type="submit">
                {#if saving}
                    <Spinner aria-hidden="true"/>{m["recipe.form.saving"]()}
                {:else}
                    <Check class="hidden size-4 min-[360px]:block" aria-hidden="true"/>
                    {m["actions.saveRecipe"]()}
                {/if}
            </Button>
        </div>
    </div>
</form>

<style>
    form :global(:user-invalid) {
        border-color: var(--destructive);
    }

    @media (min-height: 32rem) {
        .editor-actions {
            position: sticky;
            bottom: var(--mobile-nav-height);
        }
        form :global(:is(input, textarea, button, summary, a)) {
            scroll-margin-bottom: var(--action-height);
        }
    }
</style>
