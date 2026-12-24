<script lang="ts">
    import {untrack} from "svelte";
    import {Button} from "$lib/components/ui/button";
    import {Label} from "$lib/components/ui/label";
    import * as Card from "$lib/components/ui/card";
    import {Textarea} from "$lib/components/ui/textarea";
    import {Lightbulb, Plus, Trash} from "lucide-svelte";
    import {m} from "$lib/paraglide/messages";
    import {focusField} from "./focus";

    const {tips: initial = []}: {tips?: string[]} = $props();
    let tips = $state(untrack(() => [...initial]));

    function addTip() {
        tips.push("");
        focusField(`tips-${tips.length - 1}-description`);
    }

    function removeTip(index: number) {
        tips.splice(index, 1);
        focusField(tips.length ? `tips-${Math.min(index, tips.length - 1)}-description` : "add-tip");
    }
</script>

<Card.Root class="min-w-0">
    <Card.Header class="flex flex-wrap items-center justify-between gap-2">
        <h2 class="flex items-center gap-2 text-lg font-semibold">
            <Lightbulb class="size-5 shrink-0 text-primary" aria-hidden="true"/>
            {m["recipe.form.tips.title"]()}
        </h2>
        <Button id="add-tip" size="sm" onclick={addTip} type="button" variant="outline">
            <Plus/>{m["recipe.form.tips.addButton"]()}
        </Button>
    </Card.Header>
    {#if tips.length}
        <Card.Content class="flex min-w-0 flex-col gap-3 sm:gap-4">
            {#each tips as _, index}
                {@const label = m["recipe.form.tips.tipLabel"]() + " " + (index + 1)}
                <div class="grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-1.5">
                    <Label for="tips-{index}-description">{label}</Label>
                    <Textarea id="tips-{index}-description" class="col-span-2 row-start-2" name="tips[]"
                              bind:value={tips[index]} placeholder={m["recipe.form.tips.tipPlaceholder"]()}/>
                    <Button type="button" variant="ghost" size="icon" class="col-start-2 row-start-1 size-9 hover:text-destructive"
                            aria-label={m["actions.delete"]() + ": " + label} title={m["actions.delete"]()}
                            onclick={() => removeTip(index)}>
                        <Trash/>
                    </Button>
                </div>
            {/each}
        </Card.Content>
    {/if}
</Card.Root>
