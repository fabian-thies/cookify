<script lang="ts">
    import {Button} from "$lib/components/ui/button/index.js";
    import {Label} from "$lib/components/ui/label/index.js";
    import {Input} from "$lib/components/ui/input/index.js";
    import * as Card from "$lib/components/ui/card/index.js";
    import {Carrot, GripVertical, Plus} from "lucide-svelte";
    import {untrack} from "svelte";
    import {m} from "$lib/paraglide/messages";
    import {reorderList} from "$lib/list-order";
    import RowActions from "./RowActions.svelte";
    import {focusField} from "./focus";

    import type {RecipeDraft} from "./draft";

    const DRAG_MIME = "application/x-cookify-ingredient";

    const {ingredients: initial = []}: {ingredients?: RecipeDraft["ingredients"]} = $props();
    type IngredientEntry = {name: string; quantity: number | null; unit: string; _key: number};

    let nextKey = 0;
    const blank = (): IngredientEntry => ({name: "", quantity: null, unit: "", _key: nextKey++});
    let ingredients = $state<IngredientEntry[]>(untrack(() => initial.length
        ? initial.map(({name, amount, unit}) => ({name, quantity: amount, unit, _key: nextKey++}))
        : [blank()]));
    let draggedIndex = $state<number | null>(null);
    let dragOverIndex = $state<number | null>(null);

    function addIngredient() {
        ingredients.push(blank());
        focusField(`ingredients-${ingredients.length - 1}-ingredient`);
    }

    function removeIngredient(index: number) {
        if (ingredients.length <= 1) return;
        ingredients.splice(index, 1);
        focusField(`ingredients-${Math.min(index, ingredients.length - 1)}-ingredient`);
    }

    function moveIngredient(fromIndex: number, toIndex: number) {
        ingredients = reorderList(ingredients, fromIndex, toIndex);
    }

    const handleDragStart = (event: DragEvent, index: number) => {
        if (ingredients.length <= 1) return;
        draggedIndex = index;
        if (event.dataTransfer) {
            event.dataTransfer.effectAllowed = "move";
            event.dataTransfer.setData(DRAG_MIME, String(index));
            const row = (event.currentTarget as HTMLElement | null)?.closest("[data-ingredient-row]");
            if (row instanceof HTMLElement) {
                event.dataTransfer.setDragImage(row, 24, 24);
            }
        }
    };

    const handleDragOver = (event: DragEvent, index: number) => {
        if (draggedIndex === null) return;
        event.preventDefault();
        if (event.dataTransfer) {
            event.dataTransfer.dropEffect = "move";
        }
        dragOverIndex = index;
    };

    const handleDrop = (event: DragEvent, index: number) => {
        if (draggedIndex === null) return;
        event.preventDefault();
        if (draggedIndex !== index) {
            moveIngredient(draggedIndex, index);
        }
        draggedIndex = null;
        dragOverIndex = null;
    };

    const handleDragEnd = () => {
        draggedIndex = null;
        dragOverIndex = null;
    };
</script>

<Card.Root class="min-w-0">
    <Card.Header class="flex items-center">
        <h2 class="flex items-center gap-2 text-lg font-semibold">
            <Carrot class="size-5 shrink-0 text-primary" aria-hidden="true"/>
            {m["recipe.form.ingredients.title"]()}
        </h2>
    </Card.Header>
    <Card.Content role="list" class="flex min-w-0 flex-col gap-3 sm:gap-4">
        {#each ingredients as item, index (item._key)}
            <div data-ingredient-row role="listitem"
                 class="grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-end gap-x-2 gap-y-2 transition-colors max-sm:not-first:border-t max-sm:not-first:pt-2 sm:flex sm:rounded-lg sm:gap-3 {draggedIndex === index ? 'opacity-50' : ''} {dragOverIndex === index && draggedIndex !== null && draggedIndex !== index ? 'ring-2 ring-primary/50 bg-accent/30' : ''}"
                 ondragover={(event) => handleDragOver(event, index)}
                 ondragleave={() => { if (dragOverIndex === index) dragOverIndex = null; }}
                 ondrop={(event) => handleDrop(event, index)}>
                {#if ingredients.length > 1}
                    <div aria-hidden="true" title={m["actions.reorder"]()} draggable="true"
                         ondragstart={(event) => handleDragStart(event, index)} ondragend={handleDragEnd}
                         class="hidden h-10 w-6 shrink-0 cursor-grab items-center justify-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground active:cursor-grabbing sm:pointer-fine:flex">
                        <GripVertical class="size-4"/>
                    </div>
                {/if}
                <div class="contents min-w-0 flex-1 flex-col gap-1.5 sm:flex">
                    <Label for="ingredients-{index}-ingredient" class="gap-1 leading-snug max-sm:self-center">
                        {m["recipe.form.ingredients.nameLabel"]()} {index + 1}
                        <span class="text-primary" aria-hidden="true">*</span>
                    </Label>
                    <Input type="text" id="ingredients-{index}-ingredient" name="ingredients_name[]"
                           class="col-span-2 row-start-2" bind:value={item.name} autocomplete="off"
                           placeholder={m["recipe.form.ingredients.namePlaceholder"]()} required/>
                </div>
                <div class="col-span-2 row-start-3 grid grid-cols-2 gap-3 sm:contents">
                    <div class="flex min-w-0 flex-col gap-1.5 sm:w-28">
                        <Label for="ingredients-{index}-amount">
                            {m["recipe.form.ingredients.quantityLabel"]()}<span class="sr-only">{index + 1}</span>
                        </Label>
                        <Input type="number" inputmode="decimal" min="0" step="any"
                               id="ingredients-{index}-amount" name="ingredients_amount[]" bind:value={item.quantity}
                               placeholder={m["recipe.form.ingredients.quantityPlaceholder"]()}/>
                    </div>
                    <div class="flex min-w-0 flex-col gap-1.5 sm:w-28">
                        <Label for="ingredients-{index}-unit">
                            {m["recipe.form.ingredients.unitLabel"]()}<span class="sr-only">{index + 1}</span>
                        </Label>
                        <Input type="text" id="ingredients-{index}-unit" name="ingredients_unit[]"
                               bind:value={item.unit} placeholder={m["recipe.form.ingredients.unitPlaceholder"]()}/>
                    </div>
                </div>
                {#if ingredients.length > 1}
                    <RowActions {index} count={ingredients.length} label={m["recipe.form.ingredients.nameLabel"]() + " " + (index + 1)}
                                moveUp={() => moveIngredient(index, index - 1)}
                                moveDown={() => moveIngredient(index, index + 1)}
                                remove={() => removeIngredient(index)}/>
                {/if}
            </div>
        {/each}
    </Card.Content>
    <Card.Footer>
        <Button class="w-full" onclick={addIngredient} type="button" variant="outline">
            <Plus/>{m["recipe.form.ingredients.addButton"]()}
        </Button>
    </Card.Footer>
</Card.Root>
