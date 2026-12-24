<script lang="ts">
    import {tick} from "svelte";
    import {ArrowDown, ArrowUp, Trash} from "lucide-svelte";
    import {m} from "$lib/paraglide/messages";
    import {Button} from "$lib/components/ui/button";

    const {index, count, label, moveUp, moveDown, remove}: {
        index: number;
        count: number;
        label: string;
        moveUp: () => void;
        moveDown: () => void;
        remove: () => void;
    } = $props();

    async function move(event: MouseEvent, change: () => void) {
        const button = event.currentTarget as HTMLButtonElement;
        change();
        await tick();
        // Keep keyboard focus on the moved row, including when it reaches either end.
        const target = button.disabled
            ? button.parentElement?.querySelector<HTMLButtonElement>("button:not(:disabled)") : button;
        target?.focus({preventScroll: true});
        target?.scrollIntoView({block: "nearest"});
    }
</script>

<div class="col-start-2 row-start-1 flex shrink-0 items-center gap-0.5 sm:gap-1">
    <Button variant="ghost" size="icon" class="size-9" type="button" disabled={index === 0}
            aria-label={m["actions.moveUp"]() + ": " + label} title={m["actions.moveUp"]()}
            onclick={event => move(event, moveUp)}>
        <ArrowUp/>
    </Button>
    <Button variant="ghost" size="icon" class="size-9" type="button" disabled={index === count - 1}
            aria-label={m["actions.moveDown"]() + ": " + label} title={m["actions.moveDown"]()}
            onclick={event => move(event, moveDown)}>
        <ArrowDown/>
    </Button>
    <Button variant="ghost" size="icon" class="size-9 hover:text-destructive" type="button"
            aria-label={m["actions.delete"]() + ": " + label} title={m["actions.delete"]()} onclick={remove}>
        <Trash/>
    </Button>
</div>
