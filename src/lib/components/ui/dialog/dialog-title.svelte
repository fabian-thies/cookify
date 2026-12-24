<script lang="ts">
    import {Dialog as DialogPrimitive} from "bits-ui";
    import {cn} from "$lib/utils.js";

    let {
        ref = $bindable(null),
        class: className,
        ...restProps
    }: DialogPrimitive.TitleProps = $props();
</script>

<DialogPrimitive.Title
        {...restProps}
        bind:ref
        class={cn("text-lg font-semibold leading-snug [overflow-wrap:anywhere] [&_svg]:shrink-0", className)}
        data-slot="dialog-title"
/>
