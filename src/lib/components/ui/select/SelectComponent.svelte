<script lang="ts">
    import * as Select from "$lib/components/ui/select/index.js";
    import {m} from "$lib/paraglide/messages";

    interface Option {
        value: string;
        label: string;
    }

    interface Props {
        options: Option[];
        value?: string;
        placeholder?: string;
        groupLabel?: string;
        name?: string;
        id?: string;
        class?: string;
        disabled?: boolean;
        required?: boolean;
    }

    let {
        options,
        value = $bindable(""),
        placeholder = m["select.placeholder"](),
        groupLabel,
        name,
        id,
        class: className = "w-full",
        disabled = false,
        required = false
    }: Props = $props();

    const uid = $props.id();
    let invalid = $state(false);
    let open = $state(false);
    let triggerRef = $state<HTMLButtonElement | null>(null);
    const triggerContent = $derived(options.find(option => option.value === value)?.label ?? placeholder);
    const listLabel = $derived(groupLabel || triggerRef?.labels?.[0]?.textContent?.trim() || placeholder);

    $effect(() => {
        if (value || disabled) invalid = false;
    });

    // Validate the visible trigger, not a second, invisible input.
    $effect(() => {
        const form = triggerRef?.form;
        if (!form || !required || disabled) return;

        function validate(event: SubmitEvent) {
            if (value || event.defaultPrevented) return;
            event.preventDefault();
            event.stopImmediatePropagation();
            invalid = true;
            triggerRef?.focus();
        }

        form.addEventListener("submit", validate, true);
        return () => form.removeEventListener("submit", validate, true);
    });
</script>

<Select.Root bind:value bind:open {disabled} {name} items={options} type="single">
    <Select.Trigger
        id={id ?? name ?? uid}
        role="combobox"
        aria-controls={open ? uid + "-options" : undefined}
        aria-label={groupLabel}
        aria-required={required || undefined}
        aria-invalid={invalid || undefined}
        aria-describedby={invalid ? uid + "-error" : undefined}
        class={className + " bg-background"}
        bind:ref={triggerRef}
    >
        <span class="min-w-0 leading-snug [overflow-wrap:anywhere]">{triggerContent}</span>
    </Select.Trigger>
    <Select.Content id={uid + "-options"} aria-label={listLabel}>
        <Select.Group>
            {#if groupLabel && !triggerRef?.labels?.length}
                <Select.Label>{groupLabel}</Select.Label>
            {/if}
            {#each options as option (option.value)}
                <Select.Item value={option.value} label={option.label}>{option.label}</Select.Item>
            {/each}
        </Select.Group>
    </Select.Content>
</Select.Root>
{#if invalid}
    <p id={uid + "-error"} role="alert" class="text-sm text-destructive">{m["select.required"]()}</p>
{/if}
