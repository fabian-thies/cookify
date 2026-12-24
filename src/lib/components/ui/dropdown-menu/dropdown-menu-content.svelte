<script lang="ts">
    import {m} from "$lib/paraglide/messages";
    import {cn} from "$lib/utils.js";
    import {DropdownMenu as DropdownMenuPrimitive} from "bits-ui";

    let {
        ref = $bindable(null),
        sideOffset = 4,
        collisionPadding = 8,
        portalProps,
        children,
        class: className,
        ...restProps
    }: DropdownMenuPrimitive.ContentProps & {
        portalProps?: DropdownMenuPrimitive.PortalProps;
    } = $props();
</script>

<DropdownMenuPrimitive.Portal {...portalProps}>
    <DropdownMenuPrimitive.Content
            strategy="fixed"
            {...restProps}
            bind:ref
            class={cn(
			"bg-popover text-popover-foreground data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2 max-h-(--bits-dropdown-menu-content-available-height) origin-(--bits-dropdown-menu-content-transform-origin) z-50 min-w-[8rem] max-w-(--bits-dropdown-menu-content-available-width) overflow-y-auto overscroll-contain overflow-x-hidden rounded-xl border p-1.5 shadow-lg outline-none",
			className
		)}
            data-slot="dropdown-menu-content"
            {sideOffset}
            {collisionPadding}
    >
        {#snippet child({props, wrapperProps, open})}
            <div {...wrapperProps} role={open ? "region" : undefined}
                 aria-label={open ? (restProps["aria-label"] ?? m["actions.more"]()) : undefined}>
                <div {...props}>{@render children?.()}</div>
            </div>
        {/snippet}
    </DropdownMenuPrimitive.Content>
</DropdownMenuPrimitive.Portal>
