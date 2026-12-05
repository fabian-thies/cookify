<script lang="ts">
    import {Label} from "$lib/components/ui/label/index.js";
    import {Input} from "$lib/components/ui/input/index.js";
    import * as Card from "$lib/components/ui/card/index.js";
    import {m} from "$lib/paraglide/messages";
    import {Clock, Users} from "lucide-svelte";
    import SelectComponent from "$lib/components/ui/select/SelectComponent.svelte";
    import PhotoPicker from "./PhotoPicker.svelte";
    import TagInput from "./TagInput.svelte";

    const {recipe, tags: tagsProp, difficulty}: {recipe?: any; tags?: string[]; difficulty?: string} = $props();
    let selectedDifficulty = $state("");
    $effect(() => {
        selectedDifficulty = difficulty ?? recipe?.difficulty?.toLowerCase() ?? "";
    });

    const difficulties = [
        {value: "easy", label: m["recipe.common.difficulty.easy"]()},
        {value: "medium", label: m["recipe.common.difficulty.medium"]()},
        {value: "hard", label: m["recipe.common.difficulty.hard"]()}
    ];
    const visibilityOptions = [
        {value: "public", label: m["recipe.form.details.visibility.options.public"]()},
        {value: "private", label: m["recipe.form.details.visibility.options.private"]()},
    ];
</script>

<Card.Root class="w-full b">
    <Card.Header class="flex items-center gap-4">
        <Card.Title class="text-lg font-bold flex flex-row items-center gap-2">
            <h2>
                {m["recipe.form.details.title"]()}
            </h2>
        </Card.Title>
    </Card.Header>
    <Card.Content class="flex flex-col gap-6">
        <div class="flex w-full flex-col gap-1.5">
            <Label for="cookTime">
                <Clock size={18}/> {m["recipe.form.details.cookTimeLabel"]()}</Label>
            <Input id="cookTime" min="0" name="cookTime" placeholder={m["recipe.form.details.cookTimePlaceholder"]()}
                   required type="number"
                   value={recipe?.cookingTime ?? ''}/>
        </div>
        <div class="flex w-full flex-col gap-1.5">
            <Label for="servings">
                <Users size={18}/> {m["recipe.form.details.servingsLabel"]()}</Label>
            <Input id="servings" min="1" name="servings" placeholder={m["recipe.form.details.servingsPlaceholder"]()}
                   required type="number"
                   value={recipe?.servings || ''}/>
        </div>
        <div class="flex w-full flex-col gap-1.5">
            <Label for="difficulty">{m["recipe.form.details.difficultyGroupLabel"]()}</Label>
            <SelectComponent
                    class="w-full"
                    groupLabel={m["recipe.form.details.difficultyGroupLabel"]()}
                    name="difficulty"
                    options={difficulties}
                    placeholder={m["recipe.form.details.difficultyPlaceholder"]()} bind:value={selectedDifficulty}
                    required/>
        </div>
        <div class="flex w-full flex-col gap-1.5">
            <Label for="visibility">{m["recipe.form.details.visibility.label"]()}</Label>
            <SelectComponent
                    class="w-full"
                    name="visibility"
                    options={visibilityOptions}
                    placeholder={m["recipe.form.details.visibility.placeholder"]()}
                    value={recipe?.visibility ?? "public"}/>
        </div>
        <div class="flex w-full flex-col gap-3">
            <div class="flex flex-col gap-1">
                <Label>{m["recipe.form.nutrition.title"]()}</Label>
                <p class="text-xs text-muted-foreground">{m["recipe.form.nutrition.description"]()}</p>
            </div>
            <div class="grid grid-cols-2 gap-3">
                <div class="flex flex-col gap-1.5">
                    <Label for="calories" class="text-xs">{m["recipe.form.nutrition.calories"]()}</Label>
                    <Input id="calories" min="0" name="calories" type="number" value={recipe?.calories ?? ''}/>
                </div>
                <div class="flex flex-col gap-1.5">
                    <Label for="protein" class="text-xs">{m["recipe.form.nutrition.protein"]()}</Label>
                    <Input id="protein" min="0" name="protein" type="number" value={recipe?.protein ?? ''}/>
                </div>
                <div class="flex flex-col gap-1.5">
                    <Label for="carbs" class="text-xs">{m["recipe.form.nutrition.carbs"]()}</Label>
                    <Input id="carbs" min="0" name="carbs" type="number" value={recipe?.carbs ?? ''}/>
                </div>
                <div class="flex flex-col gap-1.5">
                    <Label for="fat" class="text-xs">{m["recipe.form.nutrition.fat"]()}</Label>
                    <Input id="fat" min="0" name="fat" type="number" value={recipe?.fat ?? ''}/>
                </div>
                <div class="flex flex-col gap-1.5">
                    <Label for="fiber" class="text-xs">{m["recipe.form.nutrition.fiber"]()}</Label>
                    <Input id="fiber" min="0" name="fiber" type="number" value={recipe?.fiber ?? ''}/>
                </div>
            </div>
        </div>
        <TagInput initialTags={recipe?.tags ?? []} {tagsProp}/>
        <PhotoPicker image={recipe?.image}/>
    </Card.Content>
</Card.Root>
