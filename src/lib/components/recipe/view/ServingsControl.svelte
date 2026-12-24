<script lang="ts">
    import {Minus, Plus} from "lucide-svelte";
    import {Button} from "$lib/components/ui/button";
    import {Input} from "$lib/components/ui/input";
    import {m} from "$lib/paraglide/messages";
    import {MAX_SERVINGS} from "$lib/servings";

    let {
        value = $bindable(),
        id,
        label = m["recipe.form.details.servingsLabel"](),
        disabled = false,
        onblur
    }: {
        value?: number;
        id?: string;
        label?: string;
        disabled?: boolean;
        onblur?: () => void;
    } = $props();

    function adjust(delta: number) {
        value = Math.min(MAX_SERVINGS, Math.max(1, Math.round(value ?? 0) + delta));
    }
</script>

<div class="inline-flex w-fit shrink-0 items-center rounded-full border border-border bg-background/40 p-0.5">
    <Button
        aria-label={m["recipe.common.decreaseServings"]()}
        disabled={disabled || value === 1}
        size="icon"
        class="size-11 rounded-full"
        variant="ghost"
        onclick={() => adjust(-1)}
    >
        <Minus class="size-4"/>
    </Button>
    <Input
        {id}
        aria-label={label}
        type="number"
        inputmode="numeric"
        class="h-11 w-12 border-0 bg-transparent px-0 text-center font-semibold tabular-nums shadow-none dark:bg-transparent"
        min={1}
        max={MAX_SERVINGS}
        step={1}
        {disabled}
        required
        bind:value
        {onblur}
    />
    <Button
        aria-label={m["recipe.common.increaseServings"]()}
        disabled={disabled || value === MAX_SERVINGS}
        size="icon"
        class="size-11 rounded-full"
        variant="ghost"
        onclick={() => adjust(1)}
    >
        <Plus class="size-4"/>
    </Button>
</div>
