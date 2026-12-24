<script lang="ts">
    import {Label} from "$lib/components/ui/label";
    import {Input} from "$lib/components/ui/input";
    import {Textarea} from "$lib/components/ui/textarea";
    import * as Card from "$lib/components/ui/card";
    import {ChefHat} from "lucide-svelte";
    import {m} from "$lib/paraglide/messages";
    import {MAX_RECIPE_SOURCE_URL_LENGTH, normalizeRecipeSourceUrl} from "$lib/recipe-source";
    import type {RecipeDraft} from "./draft";

    let {draft, sourceUrl = $bindable("")}: {draft?: RecipeDraft; sourceUrl?: string} = $props();
    let sourceInput = $state<HTMLInputElement | null>(null);
    let touched = $state(false);
    const invalidUrl = $derived(!!sourceUrl.trim() && !normalizeRecipeSourceUrl(sourceUrl));

    $effect(() => {
        sourceInput?.setCustomValidity(invalidUrl ? m["recipe.form.general.sourceUrlInvalid"]() : "");
    });

    function nextField(event: KeyboardEvent) {
        if (event.key !== "Enter" || event.isComposing) return;
        event.preventDefault();
        document.getElementById("description")?.focus();
    }
</script>

<Card.Root class="min-w-0">
    <Card.Header class="flex flex-wrap items-center justify-between gap-2">
        <h2 class="flex items-center gap-2 text-lg font-semibold">
            <ChefHat class="size-5 shrink-0 text-primary" aria-hidden="true"/>
            {m["recipe.form.general.title"]()}
        </h2>
        <span class="text-xs text-muted-foreground"><span class="text-primary">*</span> {m["recipe.form.required"]()}</span>
    </Card.Header>
    <Card.Content class="flex min-w-0 flex-1 flex-col gap-4 sm:gap-5">
        <div class="flex flex-col gap-1.5">
            <Label for="title" class="gap-1">{m["recipe.form.general.nameLabel"]()}<span class="text-primary" aria-hidden="true">*</span></Label>
            <Textarea id="title" name="title" placeholder={m["recipe.form.general.namePlaceholder"]()} required
                      rows={2} enterkeyhint="next" autocomplete="off" value={draft?.title ?? ""}
                      class="max-h-40 min-h-11 resize-none py-2 leading-6 lg:min-h-10 lg:leading-5"
                      onkeydown={nextField} oninput={event => {
                          const field = event.currentTarget;
                          if (field.value.includes("\n")) field.value = field.value.replace(/\s*\n\s*/g, " ");
                      }}/>
        </div>
        <div class="flex flex-1 flex-col gap-1.5">
            <Label for="description">{m["recipe.form.general.descriptionLabel"]()}</Label>
            <Textarea id="description" name="description" placeholder={m["recipe.form.general.descriptionPlaceholder"]()}
                      class="flex-1" value={draft?.description ?? ""}/>
        </div>
        <div class="flex flex-col gap-1.5">
            <Label for="sourceUrl" class="leading-snug">{m["recipe.form.general.sourceUrlLabel"]()}</Label>
            <Input bind:ref={sourceInput} id="sourceUrl" name="sourceUrl" type="url" maxlength={MAX_RECIPE_SOURCE_URL_LENGTH}
                   autocapitalize="off" spellcheck={false} aria-invalid={touched && invalidUrl || undefined}
                   onblur={() => touched = true} oninvalid={() => touched = true}
                   aria-describedby={touched && invalidUrl ? "source-error" : undefined}
                   placeholder={m["recipe.import.urlPlaceholder"]()} bind:value={sourceUrl}/>
            {#if touched && invalidUrl}
                <p id="source-error" role="alert" class="text-sm text-destructive">{m["recipe.form.general.sourceUrlInvalid"]()}</p>
            {/if}
        </div>
    </Card.Content>
</Card.Root>
