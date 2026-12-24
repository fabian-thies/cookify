<script lang="ts">
    import {onDestroy, tick} from "svelte";
    import {Database, Download, FileArchive, Upload, TriangleAlert, X} from "lucide-svelte";
    import {toast} from "svelte-sonner";
    import {Button, buttonVariants} from "$lib/components/ui/button";
    import * as Dialog from "$lib/components/ui/dialog";
    import {Spinner} from "$lib/components/ui/spinner";
    import {downloadFile} from "$lib/download";
    import {revealNotice} from "$lib/reveal-notice";
    import {prepareOfflineCleanup} from "$lib/offline-recipes";
    import {m} from "$lib/paraglide/messages";
    import {getLocale} from "$lib/paraglide/runtime";

    const {limits, onRestored}: {
        limits: {file: number; request: number | null};
        onRestored: () => void;
    } = $props();

    function sizeLabel(bytes: number) {
        if (bytes >= 1024 ** 2) return (bytes / 1024 ** 2).toLocaleString(getLocale()) + " MB";
        if (bytes >= 1024) return (bytes / 1024).toLocaleString(getLocale()) + " KB";
        return bytes.toLocaleString(getLocale()) + " B";
    }

    const labels = {
        users: m["admin.backups.import.previewUsers"],
        recipes: m["admin.backups.import.previewRecipes"],
        images: m["admin.backups.import.previewImages"],
        collections: m["admin.backups.import.previewCollections"],
        ingredients: m["admin.backups.import.previewIngredients"],
        steps: m["admin.backups.import.previewSteps"],
        favorites: m["admin.backups.import.previewFavorites"],
        ratings: m["admin.backups.import.previewRatings"],
        tips: m["admin.backups.import.previewTips"],
        tags: m["admin.backups.import.previewTags"],
        difficulties: m["admin.backups.import.previewDifficulties"],
        settings: m["admin.backups.import.previewSettings"],
        notes: m["admin.backups.import.previewNotes"],
        mealPlan: m["admin.backups.import.previewPlan"],
        cookHistory: m["admin.backups.import.previewHistory"],
        shoppingList: m["admin.backups.import.previewShopping"],
        shares: m["admin.backups.import.previewShares"],
        passkeys: m["admin.backups.import.previewPasskeys"]
    };

    let fileInput: HTMLInputElement;
    let selectButton = $state<HTMLButtonElement | null>(null);
    let dialogTitle = $state<HTMLElement | null>(null);
    let file = $state<File>();
    let details: HTMLDivElement;
    let viewportHeight = $state(0);
    let contentHeight = $state(0);
    let stats = $state<Record<string, number>>();
    let open = $state(false);
    let confirm = $state(false);
    let restoring = $state(false);
    let exporting = $state(false);
    let exportFailed = $state(false);
    let error = $state("");
    let restoreError = $state("");
    let previewRequest = $state<AbortController>();
    const controller = new AbortController();
    onDestroy(() => {
        controller.abort();
        previewRequest?.abort();
    });

    async function download() {
        if (exporting) return;
        exporting = true;
        exportFailed = false;
        try {
            await downloadFile("/administration/backup/export", "cookify-backup.zip", controller.signal);
            toast.success(m["admin.backups.export.success"](), {id: "backup-export"});
        } catch {
            exportFailed = true;
        } finally {
            exporting = false;
        }
    }

    function reset() {
        previewRequest?.abort();
        previewRequest = file = stats = undefined;
        error = restoreError = "";
        confirm = open = false;
        fileInput.value = "";
        selectButton?.focus();
    }

    function select() {
        const selected = fileInput.files?.[0];
        if (!selected) return;
        toast.dismiss("backup-export");
        reset();
        if (!selected.name.toLowerCase().endsWith(".zip") || !selected.size) {
            error = m["admin.backups.import.invalidFile"]();
            return;
        }
        if (selected.size > limits.file) {
            error = m["admin.backups.import.tooLarge"]();
            return;
        }
        if (limits.request !== null && selected.size >= limits.request) {
            error = m["admin.backups.import.uploadLimit"]();
            return;
        }
        file = selected;
        void preview();
    }

    async function preview() {
        if (!file || previewRequest) return;
        confirm = false;
        restoreError = error = "";
        if (stats) {
            open = true;
            return;
        }
        const request = new AbortController();
        previewRequest = request;
        try {
            const body = new FormData();
            body.append("file", file);
            const response = await fetch("/administration/backup/preview", {method: "POST", body, signal: request.signal});
            if (request.signal.aborted) return;
            if (!response.ok) {
                error = response.status === 413 ? m["admin.backups.import.uploadLimit"]()
                    : response.status === 400 ? m["admin.backups.import.invalidFile"]()
                    : m["admin.backups.import.failedPreview"]();
                return;
            }
            const result = await response.json();
            if (request.signal.aborted) return;
            if (!result || !Number.isInteger(result.users) || !Number.isInteger(result.recipes)) {
                error = m["admin.backups.import.noData"]();
                return;
            }
            stats = result;
            open = true;
        } catch {
            if (!request.signal.aborted) error = m["admin.backups.import.failedPreview"]();
        } finally {
            if (previewRequest === request) previewRequest = undefined;
        }
    }

    async function showConfirmation(next: boolean) {
        confirm = next;
        restoreError = "";
        await tick();
        details.scrollTop = 0;
        details.parentElement?.scrollTo(0, 0);
        dialogTitle?.focus();
    }

    async function restore() {
        if (!file || !stats || !confirm || restoring) return;
        restoring = true;
        restoreError = "";
        const cleanup = prepareOfflineCleanup();
        try {
            const body = new FormData();
            body.append("file", file);
            const response = await fetch("/administration/backup/import", {method: "POST", body});
            if (response.status === 413) {
                restoreError = m["admin.backups.import.uploadLimit"]();
                return;
            }
            if (response.status === 409) {
                restoreError = m["admin.backups.import.busy"]();
                return;
            }
            if (!response.ok || !(await response.json()).success) throw new Error("Restore failed");
            // Restore replaces all sessions, including the administrator's current one.
            cleanup();
            onRestored();
            try {
                sessionStorage.setItem("cookify:restored", "true");
            } catch {
                // Storage may be disabled. The new login is still required.
            }
            window.location.replace("/login");
        } catch {
            restoreError = m["admin.backups.import.error"]();
        } finally {
            restoring = false;
            if (restoreError) {
                await tick();
                details.querySelector<HTMLElement>('[role="alert"]')?.focus();
            }
        }
    }
</script>

<div class="grid min-w-0 grid-cols-1 gap-4 md:grid-cols-2 lg:gap-6">
    <section class="flex min-w-0 flex-col gap-4 rounded-2xl border bg-card p-4 sm:p-6">
        <h2 class="section-title flex items-center gap-2"><Download class="size-5 shrink-0 text-primary" aria-hidden="true"/>{m["admin.backups.export.title"]()}</h2>
        <p class="text-sm leading-relaxed text-muted-foreground">{m["admin.backups.export.description"]()}</p>
        <Button class="min-h-11 sm:w-fit" aria-disabled={exporting} onclick={download} aria-busy={exporting}>
            {#if exporting}<Spinner aria-hidden="true"/>{:else}<FileArchive aria-hidden="true"/>{/if}
            {exporting ? m["admin.backups.export.creating"]() : m["admin.backups.export.button"]()}
        </Button>
        {#if exportFailed}<p role="alert" {@attach revealNotice} class="text-sm text-destructive">{m["admin.backups.export.error"]()}</p>{/if}
    </section>

    <section class="flex min-w-0 flex-col gap-4 rounded-2xl border bg-card p-4 sm:p-6">
        <h2 class="section-title flex items-center gap-2"><Database class="size-5 shrink-0 text-primary" aria-hidden="true"/>{m["admin.backups.import.title"]()}</h2>
        <p class="text-sm leading-relaxed text-muted-foreground">{m["admin.backups.import.description"]()}</p>
        <div class="space-y-2">
            <input id="backup-file" type="file" hidden accept=".zip,application/zip" bind:this={fileInput} onchange={select}
                   aria-label={m["admin.backups.import.selectFile"]()}/>
            <Button class="min-h-11 max-sm:w-full" variant="outline" aria-controls="backup-file"
                    aria-describedby={error ? "backup-format backup-error" : "backup-format"}
                    bind:ref={selectButton} onclick={() => fileInput.click()}>
                <Upload aria-hidden="true"/>{m["admin.backups.import.selectFile"]()}
            </Button>
            <p id="backup-format" class="text-xs leading-relaxed text-muted-foreground">
                {limits.request === null
                    ? m["admin.backups.import.format"]({size: sizeLabel(limits.file)})
                    : m["admin.backups.import.serverFormat"]({size: sizeLabel(limits.request)})}
            </p>
        </div>
        {#if file}
            <div class="flex min-w-0 items-center gap-2 rounded-xl bg-muted pr-1 pl-3">
                <p class="min-w-0 flex-1 text-sm text-balance wrap-anywhere">{file.name}</p>
                <Button aria-label={m["settings.profile.removeSelection"]()} onclick={reset} variant="ghost" size="icon" class="size-11">
                    <X aria-hidden="true"/>
                </Button>
            </div>
        {/if}
        {#if error}
            <p id="backup-error" role="alert" {@attach revealNotice} class="text-sm text-destructive" class:scroll-mb-16={!!file}>{error}</p>
        {/if}
        {#if file}
            <Button class="min-h-11 sm:w-fit" onclick={preview} variant="outline"
                    aria-busy={!!previewRequest} aria-disabled={!!previewRequest}>
                {#if previewRequest}
                    <Spinner aria-hidden="true"/>{m["admin.backups.import.uploading"]()}
                {:else}
                    {error ? m["actions.retry"]() : m["admin.backups.import.view"]()}
                {/if}
            </Button>
        {/if}
    </section>
</div>

<Dialog.Root {open} onOpenChange={next => {if (!restoring) open = next;}}>
    <Dialog.Content class="grid-rows-[auto_minmax(7rem,1fr)_auto] sm:max-w-xl
                          [@media(max-height:30rem)]:gap-3 [@media(max-height:30rem)]:py-3.5" showCloseButton={!restoring}
                    onOpenAutoFocus={event => {event.preventDefault(); dialogTitle?.focus();}}
                    onCloseAutoFocus={event => {event.preventDefault(); selectButton?.focus();}}>
        <Dialog.Header>
            <Dialog.Title tabindex={-1} bind:ref={dialogTitle} class="outline-none">
                {confirm ? m["admin.backups.import.confirmTitle"]() : m["admin.backups.import.previewTitle"]()}
            </Dialog.Title>
        </Dialog.Header>
        <!-- svelte-ignore a11y_no_noninteractive_tabindex (Only overflowing details need a keyboard scroll target.) -->
        <div bind:this={details} bind:clientHeight={viewportHeight} role="region"
             tabindex={contentHeight > viewportHeight ? 0 : undefined}
             aria-label={confirm ? m["admin.backups.import.confirmTitle"]() : m["admin.backups.import.previewTitle"]()}
             class="min-w-0 overflow-y-auto overscroll-contain focus-visible:-outline-offset-2">
            <div class="grid min-w-0 grid-cols-1 gap-3" bind:clientHeight={contentHeight}>
                <Dialog.Description class="font-mono text-balance wrap-anywhere select-text">{file?.name}</Dialog.Description>
                {#if confirm}
                    <p class="flex items-start gap-2 rounded-xl bg-destructive/10 p-3 text-sm leading-relaxed text-destructive">
                        <TriangleAlert class="mt-0.5 size-5 shrink-0" aria-hidden="true"/>{m["admin.backups.import.restoreWarning"]()}
                    </p>
                    <p class="text-sm leading-relaxed">{m["admin.backups.import.sessions"]()}</p>
                    {#if restoreError}<p role="alert" tabindex="-1" class="text-sm text-destructive">{restoreError}</p>{/if}
                {:else if stats}
                    <p class="text-sm leading-relaxed">{m["admin.backups.import.previewDescription"]()}</p>
                    <dl class="grid min-w-0 grid-cols-1 gap-x-6 text-sm min-[500px]:grid-cols-2">
                        {#each Object.entries(labels) as [key, label]}
                            <div class="flex min-w-0 items-baseline justify-between gap-2 border-b py-2">
                                <dt class="wrap-anywhere text-muted-foreground">{label()}</dt>
                                <dd class="font-medium tabular-nums">{stats[key] ?? 0}</dd>
                            </div>
                        {/each}
                    </dl>
                {/if}
            </div>
        </div>
        <Dialog.Footer class="min-[520px]:flex-row min-[520px]:flex-wrap min-[520px]:justify-end">
            {#if confirm}
                <Button variant="outline" disabled={restoring} onclick={() => showConfirmation(false)}>{m["admin.backups.import.back"]()}</Button>
                <Button variant="destructive" disabled={restoring} aria-busy={restoring} onclick={restore}>
                    {#if restoring}<Spinner aria-hidden="true"/>{m["admin.backups.import.restoring"]()}
                    {:else}{m["admin.backups.import.restoreConfirm"]()}{/if}
                </Button>
            {:else}
                <Dialog.Close class={buttonVariants({variant: "outline"})}>{m["actions.cancel"]()}</Dialog.Close>
                <Button onclick={() => showConfirmation(true)}>{m["admin.backups.import.continue"]()}</Button>
            {/if}
        </Dialog.Footer>
    </Dialog.Content>
</Dialog.Root>
