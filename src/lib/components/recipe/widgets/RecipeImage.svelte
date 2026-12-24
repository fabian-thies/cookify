<script lang="ts">
    import {UtensilsCrossed} from "lucide-svelte";
    import {IMAGE_VARIANTS, imageVariantUrl, isUploadedImage, type ImageVariant} from "$lib/images";
    import {cn} from "$lib/utils";

    interface Props {
        image: string | null | undefined;
        alt?: string;
        class?: string;
        variant?: ImageVariant;
        sizes?: string;
        loading?: "lazy" | "eager";
    }

    const {
        image, alt = "", class: className, variant = "thumb", sizes, loading = "lazy"
    }: Props = $props();

    let failed = $state("");
    const src = $derived(imageVariantUrl(image, variant));
    const srcset = $derived(sizes && isUploadedImage(image)
        ? (Object.keys(IMAGE_VARIANTS) as ImageVariant[])
            .filter(size => variant !== "thumb" || size !== "large")
            .map(size => `${imageVariantUrl(image, size)} ${IMAGE_VARIANTS[size]}w`).join(", ")
        : undefined);
</script>

{#if src && failed !== src}
    {#key src}
        <img
            {alt}
            class={cn("size-full object-cover", className)}
            decoding="async"
            fetchpriority={loading === "eager" ? "high" : "auto"}
            {loading}
            {sizes}
            {src}
            {srcset}
            onerror={() => failed = src}
        />
    {/key}
{:else}
    <span class={cn("grid size-full place-items-center bg-muted text-muted-foreground", className)}>
        <UtensilsCrossed class="size-1/3 max-h-9 max-w-9" aria-hidden="true"/>
    </span>
{/if}
