<script lang="ts">
    import {Pencil, Plus} from "lucide-svelte";
    import {Button, buttonVariants} from "$lib/components/ui/button";
    import * as Dialog from "$lib/components/ui/dialog";
    import {Input} from "$lib/components/ui/input";
    import {Label} from "$lib/components/ui/label";
    import {Spinner} from "$lib/components/ui/spinner";
    import {m} from "$lib/paraglide/messages";

    const {title = "", onSave}: {title?: string; onSave: (name: string) => Promise<void>} = $props();
    const id = $props.id();

    let open = $state(false);
    let name = $state("");
    let saving = $state(false);
    let failed = $state(false);
    let field = $state<HTMLInputElement | null>(null);

    function changeOpen(next: boolean) {
        if (saving) return;
        if (next) {
            name = title;
            failed = false;
        }
        open = next;
    }

    async function save(event: SubmitEvent) {
        event.preventDefault();
        if (saving || !name.trim() || name.trim() === title) return;
        failed = false;
        saving = true;
        try {
            await onSave(name.trim());
            open = false;
        } catch {
            failed = true;
        } finally {
            saving = false;
        }
    }
</script>

<Dialog.Root {open} onOpenChange={changeOpen}>
    {#if title}
        <Dialog.Trigger class={buttonVariants({variant: "outline", size: "icon", class: "size-11"})}
                        aria-label={m["collection.rename"]()} title={m["collection.rename"]()}>
            <Pencil aria-hidden="true"/>
        </Dialog.Trigger>
    {:else}
        <Dialog.Trigger class={buttonVariants({class: "min-h-11 shrink-0 max-[375px]:px-2.5 max-[375px]:text-xs"})}>
            <Plus class="max-[375px]:hidden" aria-hidden="true"/>
            {m["collection.new"]()}
        </Dialog.Trigger>
    {/if}
    <Dialog.Content showCloseButton={!saving} onOpenAutoFocus={event => {
        event.preventDefault();
        field?.focus();
        if (title) field?.select();
    }}>
        <Dialog.Header>
            <Dialog.Title>{title ? m["collection.editDialog.title"]() : m["collection.createTitle"]()}</Dialog.Title>
        </Dialog.Header>
        <form class="grid gap-5" onsubmit={save}>
            <div class="space-y-2">
                <Label for={id}>{m["collection.nameLabel"]()}</Label>
                <Input bind:ref={field} {id} name="title" bind:value={name} maxlength={100} readonly={saving}
                       placeholder={m["collection.namePlaceholder"]()} required/>
                {#if failed}<p role="alert" class="text-sm text-destructive">{m["actions.error"]()}</p>{/if}
            </div>
            <Dialog.Footer>
                <Dialog.Close disabled={saving} class={buttonVariants({variant: "outline"})}>{m["actions.cancel"]()}</Dialog.Close>
                <Button type="submit" disabled={saving || !name.trim() || name.trim() === title} aria-busy={saving}>
                    {#if saving}<Spinner aria-hidden="true"/>{/if}
                    {title ? m["actions.save"]() : m["collection.create"]()}
                </Button>
            </Dialog.Footer>
        </form>
    </Dialog.Content>
</Dialog.Root>
