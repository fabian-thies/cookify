<script lang="ts">
    import {Dialog as DialogPrimitive} from "bits-ui";
    import XIcon from "@lucide/svelte/icons/x";
    import type {Snippet} from "svelte";
    import * as Dialog from "./index.js";
    import {cn, type WithoutChildrenOrChild} from "$lib/utils.js";
    import {m} from "$lib/paraglide/messages";

    let {
        ref = $bindable(null),
        class: className,
        portalProps,
        children,
        showCloseButton = true,
        ...restProps
    }: WithoutChildrenOrChild<DialogPrimitive.ContentProps> & {
        portalProps?: DialogPrimitive.PortalProps;
        children: Snippet;
        showCloseButton?: boolean;
    } = $props();
</script>

<Dialog.Portal {...portalProps}>
    <Dialog.Overlay/>
    <!-- Animate opening and closing only. The keyboard can change max-height during input. -->
    <DialogPrimitive.Content
            {...restProps}
            bind:ref
            class={cn(
		"data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 fixed left-[50%] top-[50%] z-50 grid grid-cols-1 w-full max-w-[calc(100%-2rem)] translate-x-[-50%] translate-y-[-50%] max-h-[calc(100dvh-2rem)] overflow-y-auto gap-4 rounded-2xl border bg-card p-4 pt-5 sm:p-6 shadow-xl transition-none duration-200 sm:max-w-lg max-sm:data-[state=open]:slide-in-from-bottom-4 max-sm:data-[state=closed]:slide-out-to-bottom-4 max-sm:left-0 max-sm:right-0 max-sm:bottom-0 max-sm:top-auto max-sm:max-h-[90dvh] max-sm:max-w-none max-sm:translate-x-0 max-sm:translate-y-0 max-sm:overflow-y-auto max-sm:rounded-b-none max-sm:rounded-t-2xl max-sm:border-b-0 max-sm:pb-[calc(1rem+env(safe-area-inset-bottom))] max-sm:pl-[max(1rem,env(safe-area-inset-left))] max-sm:pr-[max(1rem,env(safe-area-inset-right))]",
			className
		)}
            data-slot="dialog-content"
    >
        {@render children?.()}
        {#if showCloseButton}
            <DialogPrimitive.Close
                    data-slot="dialog-close"
                    class="ring-offset-background focus:ring-ring absolute end-2 top-2 flex size-11 sm:end-3 sm:top-3 items-center justify-center rounded-lg text-muted-foreground opacity-80 transition hover:bg-accent hover:text-foreground hover:opacity-100 focus:ring-2 focus:ring-offset-2 disabled:pointer-events-none [&_svg:not([class*='size-'])]:size-4 [&_svg]:pointer-events-none [&_svg]:shrink-0"
            >
                <XIcon/>
                <span class="sr-only">{m["actions.close"]()}</span>
            </DialogPrimitive.Close>
        {/if}
    </DialogPrimitive.Content>
</Dialog.Portal>
