<script lang="ts">
    import * as Dialog from "$lib/components/ui/dialog/index.js";
    import {Button, buttonVariants} from "$lib/components/ui/button/index.js";
    import {Label} from "$lib/components/ui/label/index.js";
    import {Textarea} from "$lib/components/ui/textarea/index.js";
    import {Spinner} from "$lib/components/ui/spinner/index.js";
    import {m} from "$lib/paraglide/messages";
    import {toast} from "svelte-sonner";
    import {Sparkles} from "lucide-svelte";
    import type {AiRecipeResult} from "$lib/types/ai";

    import {aiError, dialogRequest} from "./request.svelte";

    let {
        recipe,
        onApply
    }: {
        recipe: AiRecipeResult;
        onApply: (recipe: AiRecipeResult) => void | Promise<void>;
    } = $props();

    let open = $state(false);
    let instruction = $state("");
    const request = dialogRequest();

    function numberOrNull(value: FormDataEntryValue | null): number | null {
        const raw = String(value ?? "").trim();
        if (!raw) return null;
        const number = Number(raw);
        return Number.isFinite(number) ? Math.round(number) : null;
    }

    function readCurrentRecipe(): AiRecipeResult {
        const form = document.querySelector('form[enctype="multipart/form-data"]') as HTMLFormElement | null;
        if (!form) return recipe;

        const data = new FormData(form);
        const text = (name: string) => String(data.get(name) ?? "").trim();
        const strings = (name: string) => data.getAll(name).map((value) => String(value).trim()).filter(Boolean);

        const names = data.getAll("ingredients_name[]");
        const amounts = data.getAll("ingredients_amount[]");
        const units = data.getAll("ingredients_unit[]");
        const ingredients = names
            .map((name, index) => {
                const rawAmount = String(amounts[index] ?? "").trim();
                const parsed = rawAmount === "" ? null : Number(rawAmount);
                return {
                    name: String(name).trim(),
                    amount: parsed !== null && Number.isFinite(parsed) && parsed >= 0 ? parsed : null,
                    unit: String(units[index] ?? "").trim()
                };
            })
            .filter((ingredient) => ingredient.name);

        const difficultyRaw = text("difficulty");
        const difficulty = ["easy", "medium", "hard"].includes(difficultyRaw)
            ? difficultyRaw as AiRecipeResult["difficulty"]
            : recipe.difficulty;

        return {
            title: text("title"),
            description: text("description"),
            image: recipe.image,
            cookTime: numberOrNull(data.get("cookTime")) ?? recipe.cookTime,
            servings: Number(text("servings")) || recipe.servings,
            difficulty,
            ingredients,
            steps: strings("instructions_description[]"),
            tags: strings("tags[]"),
            tips: strings("tips[]"),
            nutrition: {
                calories: numberOrNull(data.get("calories")),
                protein: numberOrNull(data.get("protein")),
                carbs: numberOrNull(data.get("carbs")),
                fat: numberOrNull(data.get("fat")),
                fiber: numberOrNull(data.get("fiber"))
            },
            sourceUrl: recipe.sourceUrl
        };
    }

    function handleApply() {
        if (!instruction.trim()) {
            request.error = m["recipe.ai.instructionRequired"]();
            document.getElementById("ai-edit-instruction")?.focus();
            return;
        }

        const current = readCurrentRecipe();
        const formData = new FormData();
        formData.append("action", "adjust");
        formData.append("instruction", instruction.trim());
        formData.append("recipe", JSON.stringify(current));

        request.run(async signal => {
            const response = await fetch("/api/ai/recipe", {method: "POST", body: formData, signal});
            if (!response.ok) {
                request.error = aiError(response.status, m["recipe.ai.editError"]());
                return;
            }
            const result = await response.json() as AiRecipeResult;
            if (signal.aborted) return;
            result.nutrition = {
                calories: result.nutrition?.calories ?? current.nutrition?.calories ?? null,
                protein: result.nutrition?.protein ?? current.nutrition?.protein ?? null,
                carbs: result.nutrition?.carbs ?? current.nutrition?.carbs ?? null,
                fat: result.nutrition?.fat ?? current.nutrition?.fat ?? null,
                fiber: result.nutrition?.fiber ?? current.nutrition?.fiber ?? null
            };

            await onApply(result);
            open = false;
            instruction = "";
            toast.success(m["recipe.ai.applied"]());
        }, m["recipe.ai.editError"]());
    }
</script>

<Dialog.Root bind:open onOpenChange={value => { if (!value) request.cancel(); }}>
    <Dialog.Trigger class={buttonVariants({variant: "outline", class: "min-h-11 max-sm:flex-auto"})}>
        <Sparkles class="size-4" aria-hidden="true"/>{m["recipe.ai.editButton"]()}
    </Dialog.Trigger>
    <Dialog.Content class="sm:max-w-[550px]">
        <Dialog.Header>
            <Dialog.Title>{m["recipe.ai.editTitle"]()}</Dialog.Title>
            <Dialog.Description>{m["recipe.ai.editDescription"]()}</Dialog.Description>
        </Dialog.Header>
        <div class="flex flex-col gap-2">
            <Label for="ai-edit-instruction" class="leading-snug">{m["recipe.ai.instructionLabel"]()}</Label>
            <Textarea id="ai-edit-instruction" bind:value={instruction}
                      placeholder={m["recipe.ai.instructionPlaceholder"]()}
                      disabled={request.pending} rows={4} maxlength={2000} required
                      aria-invalid={!!request.error && !instruction.trim()}
                      aria-describedby={request.error ? "ai-edit-error" : undefined}
                      oninput={() => request.error = ""}/>
        </div>
        {#if request.error}
            <p id="ai-edit-error" role="alert" class="text-sm text-destructive">{request.error}</p>
        {/if}
        <Dialog.Footer>
            <Button variant="outline" onclick={() => { request.cancel(); open = false; }} type="button">
                {m["actions.cancel"]()}
            </Button>
            <Button onclick={handleApply} disabled={request.pending} aria-busy={request.pending} type="button">
                {#if request.pending}
                    <Spinner aria-hidden="true"/>{m["recipe.ai.applying"]()}
                {:else}
                    <Sparkles class="size-4" aria-hidden="true"/>{m["recipe.ai.apply"]()}
                {/if}
            </Button>
        </Dialog.Footer>
    </Dialog.Content>
</Dialog.Root>
