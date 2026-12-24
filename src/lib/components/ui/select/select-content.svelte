<script lang="ts">
    import {Select as SelectPrimitive} from "bits-ui";
    import SelectScrollUpButton from "./select-scroll-up-button.svelte";
    import SelectScrollDownButton from "./select-scroll-down-button.svelte";
    import {cn, type WithoutChild} from "$lib/utils.js";

    let {
        ref = $bindable(null),
        class: className,
        sideOffset = 6,
        collisionPadding = 12,
        portalProps,
        children,
        ...restProps
    }: WithoutChild<SelectPrimitive.ContentProps> & {
        portalProps?: SelectPrimitive.PortalProps;
    } = $props();
</script>

<SelectPrimitive.Portal {...portalProps}>
    <!-- A fixed portal prevents the first highlighted option from scrolling the page
         while the floating panel is being measured outside the viewport. -->
    <SelectPrimitive.Content
            strategy="fixed"
            {...restProps}
            bind:ref
            class={cn(
			"bg-popover text-popover-foreground data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2 max-h-(--bits-select-content-available-height) max-w-(--bits-select-content-available-width) origin-(--bits-select-content-transform-origin) relative z-50 min-w-[8rem] overflow-y-auto overflow-x-hidden rounded-xl border shadow-lg data-[side=bottom]:translate-y-1 data-[side=left]:-translate-x-1 data-[side=right]:translate-x-1 data-[side=top]:-translate-y-1",
			className
		)}
            data-slot="select-content"
            {sideOffset}
            {collisionPadding}
    >
        {#snippet child({props, wrapperProps, open})}
            <div {...wrapperProps} role={open && restProps["aria-label"] ? "region" : undefined}
                 aria-label={open ? restProps["aria-label"] : undefined}>
                <div {...props} id={restProps.id}>
                    <SelectScrollUpButton/>
                    <SelectPrimitive.Viewport
                            class="min-w-[min(var(--bits-select-anchor-width),var(--bits-select-content-available-width))] w-full scroll-my-1 p-1">
                        {@render children?.()}
                    </SelectPrimitive.Viewport>
                    <SelectScrollDownButton/>
                </div>
            </div>
        {/snippet}
    </SelectPrimitive.Content>
</SelectPrimitive.Portal>
