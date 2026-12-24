<script lang="ts">
    import type {HTMLInputAttributes} from "svelte/elements";
    import {Eye, EyeOff} from "lucide-svelte";
    import {m} from "$lib/paraglide/messages";
    import {Input} from "$lib/components/ui/input";

    type Props = Omit<HTMLInputAttributes, "type" | "value" | "files"> & {
        id: string;
        value?: string;
        ref?: HTMLInputElement | null;
    };
    let {id, value = $bindable(""), ref = $bindable(null), maxlength = 255, ...props}: Props = $props();
    let visible = $state(false);
    $effect(() => {
        if (!value) visible = false;
    });
</script>

<div class="relative">
    <Input
        {id}
        {maxlength}
        type={visible ? "text" : "password"}
        bind:ref
        bind:value
        class="h-11 pr-12"
        {...props}
    />
    <button
        type="button"
        aria-label={visible ? m["login.hidePassword"]() : m["login.showPassword"]()}
        aria-controls={id}
        class="absolute inset-y-0 right-0 grid size-11 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-accent/70 hover:text-foreground"
        disabled={props.disabled}
        onclick={() => visible = !visible}
    >
        {#if visible}<EyeOff class="size-[1.125rem]" aria-hidden="true"/>{:else}<Eye class="size-[1.125rem]" aria-hidden="true"/>{/if}
    </button>
</div>
