<script lang="ts">
    import {m} from "$lib/paraglide/messages";
    import {Loader2, Search, X} from "lucide-svelte";

    interface Props {
        value: string;
        label: string;
        placeholder?: string;
        describedBy?: string;
        maxLength?: number;
        busy?: boolean;
        ref?: HTMLInputElement;
    }
    let {
        value = $bindable(),
        label,
        placeholder,
        describedBy,
        maxLength,
        busy = false,
        ref = $bindable()
    }: Props = $props();

    function clear() {
        value = "";
        ref?.focus();
    }
</script>

<div class="@container min-w-0">
    <span class="mb-1.5 block wrap-anywhere text-sm font-medium @min-[15rem]:hidden" aria-hidden="true">{label}</span>
    <div class="flex min-h-11 w-full min-w-0 items-center gap-2 rounded-lg border border-control bg-input/20 pl-3 transition focus-within:border-ring focus-within:ring-2 focus-within:ring-ring/40">
        <Search class="size-[1.125rem] shrink-0 text-muted-foreground" aria-hidden="true"/>
        <input
            type="search"
            enterkeyhint="search"
            bind:this={ref}
            bind:value
            aria-label={label}
            aria-describedby={describedBy}
            placeholder={placeholder ?? label}
            maxlength={maxLength}
            class="min-h-[2.625rem] min-w-0 flex-1 bg-transparent px-0.5 text-base !outline-none placeholder:text-muted-foreground @max-[15rem]:placeholder:opacity-0 md:text-sm [&::-webkit-search-cancel-button]:appearance-none"
            onkeydown={event => {
                if (event.key === "Escape" && value) {
                    event.preventDefault();
                    event.stopPropagation();
                    clear();
                } else if (event.key === "Enter" && !event.isComposing) {
                    event.preventDefault();
                    ref?.blur();
                }
            }}
        />
        {#if busy}
            <Loader2 class="size-4 shrink-0 animate-spin text-muted-foreground" aria-hidden="true"/>
        {/if}
        {#if value}
            <button
                aria-label={m["search.clear"]()}
                class="-my-px flex size-11 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition hover:bg-accent hover:text-foreground"
                onclick={clear}
                type="button"
            >
                <X class="size-4" aria-hidden="true"/>
            </button>
        {:else}
            <span class="w-1"></span>
        {/if}
    </div>
</div>
