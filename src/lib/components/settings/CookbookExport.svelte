<script lang="ts">
    import {onDestroy} from "svelte";
    import {BookOpen, FileArchive, FileText} from "lucide-svelte";
    import {buttonVariants} from "$lib/components/ui/button";
    import {Spinner} from "$lib/components/ui/spinner";
    import {downloadFile} from "$lib/download";
    import {revealNotice} from "$lib/reveal-notice";
    import {m} from "$lib/paraglide/messages";

    const formats = [
        {extension: "pdf", icon: FileText, label: m["settings.export.pdf"], hint: m["settings.export.pdfHint"]},
        {extension: "zip", icon: FileArchive, label: m["settings.export.zip"], hint: m["settings.export.zipHint"]}
    ];

    let active = $state("");
    let status = $state<"busy" | "failed" | "completed">();
    const controller = new AbortController();
    onDestroy(() => controller.abort());

    async function download(event: MouseEvent, extension: string) {
        if (status === "busy") return event.preventDefault();
        if (event.ctrlKey || event.shiftKey || event.metaKey || event.altKey) return;
        event.preventDefault();
        active = extension;
        status = "busy";
        try {
            await downloadFile("/settings/export/cookbook." + extension, "cookify." + extension, controller.signal);
            status = "completed";
        } catch {
            status = "failed";
        }
    }
</script>

<section class="grid min-w-0 grid-cols-1 gap-4 rounded-2xl border bg-card p-4 sm:p-6">
    <h2 class="section-title flex items-center gap-2.5">
        <BookOpen class="size-5 shrink-0 text-primary" aria-hidden="true"/>
        {m["settings.export.title"]()}
    </h2>
    <p class="text-sm leading-relaxed text-muted-foreground">{m["settings.export.description"]()}</p>
    {#each formats as format}
        {@const selected = active === format.extension}
        <div class="space-y-2">
            <a class={buttonVariants({variant: "outline", class: "w-full min-h-11"})}
               aria-busy={selected && status === "busy"} aria-disabled={status === "busy"}
               aria-describedby={"export-" + format.extension}
               href={"/settings/export/cookbook." + format.extension} download
               onclick={event => download(event, format.extension)}>
                {#if selected && status === "busy"}
                    <Spinner aria-hidden="true"/>
                {:else}
                    <format.icon class="size-4 shrink-0 text-primary" aria-hidden="true"/>
                {/if}
                {format.label()}
            </a>
            <p class="text-xs leading-relaxed text-muted-foreground" id={"export-" + format.extension}>{format.hint()}</p>
            {#if selected && status === "failed"}
                <p role="alert" {@attach revealNotice} class="text-sm text-destructive">{m["settings.export.failed"]()}</p>
            {:else if selected}
                <p role="status" {@attach revealNotice} class="text-sm text-muted-foreground">
                    {status === "busy" ? m["settings.export.busy"]() : m["settings.export.success"]()}
                </p>
            {/if}
        </div>
    {/each}
</section>
