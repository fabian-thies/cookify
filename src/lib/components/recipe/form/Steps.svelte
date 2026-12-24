<script lang="ts">
    import {Button} from "$lib/components/ui/button/index.js";
    import {Label} from "$lib/components/ui/label/index.js";
    import * as Card from "$lib/components/ui/card/index.js";
    import {Textarea} from "$lib/components/ui/textarea";
    import {GripVertical, ListOrdered, Plus} from "lucide-svelte";
    import {untrack} from "svelte";
    import RowActions from "./RowActions.svelte";
    import {focusField} from "./focus";
    import {m} from "$lib/paraglide/messages";
    import {reorderList} from "$lib/list-order";

    const DRAG_MIME = "application/x-cookify-step";

    const {steps: initial = []}: {steps?: string[]} = $props();

    let nextKey = 0;
    let steps = $state(untrack(() => (initial.length ? initial : [""]).map(step => ({step, _key: nextKey++}))));
    let draggedIndex = $state<number | null>(null);
    let dragOverIndex = $state<number | null>(null);

    function addStep() {
        steps.push({step: "", _key: nextKey++});
        focusField(`instructions-${steps.length - 1}-description`);
    }

    function removeStep(index: number) {
        if (steps.length <= 1) return;
        steps.splice(index, 1);
        focusField(`instructions-${Math.min(index, steps.length - 1)}-description`);
    }

    function moveStep(fromIndex: number, toIndex: number) {
        steps = reorderList(steps, fromIndex, toIndex);
    }

    const handleDragStart = (event: DragEvent, index: number) => {
        if (steps.length <= 1) return;
        draggedIndex = index;
        if (event.dataTransfer) {
            event.dataTransfer.effectAllowed = "move";
            event.dataTransfer.setData(DRAG_MIME, String(index));
            const row = (event.currentTarget as HTMLElement | null)?.closest("[data-step-row]");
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
            moveStep(draggedIndex, index);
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
            <ListOrdered class="size-5 shrink-0 text-primary" aria-hidden="true"/>
            {m["recipe.form.steps.title"]()}
        </h2>
    </Card.Header>
    <Card.Content role="list" class="flex min-w-0 flex-col gap-3 sm:gap-4">
        {#each steps as item, index (item._key)}
            {@const label = m["recipe.form.steps.stepLabel"]() + " " + (index + 1)}
            <div data-step-row role="listitem"
                 class="grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2 gap-y-1.5 rounded-lg transition-colors {draggedIndex === index ? 'opacity-50' : ''} {dragOverIndex === index && draggedIndex !== null && draggedIndex !== index ? 'ring-2 ring-primary/50 bg-accent/30' : ''}"
                 ondragover={(event) => handleDragOver(event, index)}
                 ondragleave={() => { if (dragOverIndex === index) dragOverIndex = null; }}
                 ondrop={(event) => handleDrop(event, index)}>
                <div class="flex min-w-0 items-center gap-2">
                    {#if steps.length > 1}
                        <div aria-hidden="true" title={m["actions.reorder"]()} draggable="true"
                             ondragstart={(event) => handleDragStart(event, index)} ondragend={handleDragEnd}
                             class="hidden h-9 w-6 shrink-0 cursor-grab items-center justify-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground active:cursor-grabbing sm:pointer-fine:flex">
                            <GripVertical class="size-4"/>
                        </div>
                    {/if}
                    <Label for="instructions-{index}-description" class="gap-1 leading-snug">
                        {label}<span class="text-primary" aria-hidden="true">*</span>
                    </Label>
                </div>
                <Textarea id="instructions-{index}-description" name="instructions_description[]"
                          class="col-span-2 row-start-2" bind:value={item.step}
                          placeholder={m["recipe.form.steps.stepPlaceholder"]()} required/>
                <input type="hidden" name="instructions_step[]" value={index + 1}/>
                {#if steps.length > 1}
                    <RowActions {index} count={steps.length} {label}
                                moveUp={() => moveStep(index, index - 1)}
                                moveDown={() => moveStep(index, index + 1)}
                                remove={() => removeStep(index)}/>
                {/if}
            </div>
        {/each}
    </Card.Content>
    <Card.Footer>
        <Button class="w-full" onclick={addStep} type="button" variant="outline">
            <Plus/>{m["recipe.form.steps.addButton"]()}
        </Button>
    </Card.Footer>
</Card.Root>
