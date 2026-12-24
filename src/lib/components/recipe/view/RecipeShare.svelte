<script lang="ts">
    import {page} from "$app/state";
    import {Check, Copy, Link2, Link2Off, Share2} from "lucide-svelte";
    import {tick} from "svelte";
    import {toast} from "svelte-sonner";
    import * as Dialog from "$lib/components/ui/dialog";
    import {Button} from "$lib/components/ui/button";
    import {Input} from "$lib/components/ui/input";
    import {Label} from "$lib/components/ui/label";
    import {Spinner} from "$lib/components/ui/spinner";
    import {enableRecipeShare, disableRecipeShare} from "$lib/functions/recipe.remote";
    import {m} from "$lib/paraglide/messages";

    let {recipeId, title, description, owner, path = $bindable(), onRevoke}: {
        recipeId: number;
        title: string;
        description: string;
        owner: boolean;
        path: string | null;
        onRevoke: () => void;
    } = $props();

    let linkField = $state<HTMLInputElement | null>(null);
    let updating = $state(false);
    let copying = $state(false);
    let copied = $state(false);
    let error = $state("");
    const url = $derived(path ? page.url.origin + path : "");
    const nativeShare = $derived(typeof navigator !== "undefined" && typeof navigator.share === "function" &&
        !!url && (!navigator.canShare || navigator.canShare({url})));

    async function setSharing(enable: boolean) {
        if (!owner || updating) return;
        updating = true;
        error = "";
        try {
            if (enable) {
                const {shareToken} = await enableRecipeShare({recipeId});
                if (shareToken) {
                    path = `/share/${shareToken}`;
                    await tick();
                    linkField?.focus();
                } else {
                    error = m["actions.noShareLink"]();
                }
            } else {
                await disableRecipeShare({recipeId});
                path = null;
                onRevoke();
                toast.success(m["actions.shareDisabled"]());
            }
        } catch {
            error = m["actions.error"]();
        } finally {
            updating = false;
        }
    }

    async function copyLink() {
        if (!url || copying) return;
        copying = true;
        copied = false;
        error = "";
        try {
            await navigator.clipboard.writeText(url);
            copied = true;
        } catch {
            linkField?.focus();
            linkField?.select();
            error = m["recipe.view.share.copyManually"]();
        } finally {
            copying = false;
        }
    }

    async function shareLink() {
        error = "";
        try {
            await navigator.share({title, text: description, url});
            toast.success(m["actions.linkShared"]());
        } catch (reason) {
            if ((reason as DOMException)?.name !== "AbortError") error = m["actions.error"]();
        }
    }
</script>

<Dialog.Header>
    <Dialog.Title>{m["recipe.view.share.title"]()}</Dialog.Title>
    <Dialog.Description>
        {owner ? m["recipe.view.share.hint"]() : m["recipe.view.share.guestHint"]()}
    </Dialog.Description>
</Dialog.Header>

{#if url}
    <div class="grid min-w-0 grid-cols-1 gap-2">
        <Label for="share-recipe-url">{m["recipe.view.share.link"]()}</Label>
        <Input readonly bind:ref={linkField} id="share-recipe-url" value={url} onfocus={event => {
            event.currentTarget.select();
            event.currentTarget.scrollLeft = 0;
        }}/>
    </div>
    <div class="flex flex-col gap-2 sm:flex-row">
        <Button class="flex-1" onclick={copyLink} disabled={copying || updating}>
            {#if copied}<Check class="size-4"/>{:else}<Copy class="size-4"/>{/if}
            <span aria-live="polite">{copied ? m["actions.linkCopied"]() : m["recipe.view.share.copy"]()}</span>
        </Button>
        {#if nativeShare}
            <Button variant="outline" class="flex-1" onclick={shareLink} disabled={updating}>
                <Share2 class="size-4"/>
                {m["actions.share"]()}
            </Button>
        {/if}
    </div>
    {#if owner}
        <Button variant="ghost" class="text-destructive hover:bg-destructive/10 hover:text-destructive"
                onclick={() => setSharing(false)} disabled={updating} aria-busy={updating}>
            {#if updating}<Spinner aria-hidden="true"/>{:else}<Link2Off class="size-4"/>{/if}
            {m["actions.disableSharing"]()}
        </Button>
    {/if}
{:else if owner}
    <Button onclick={() => setSharing(true)} disabled={updating} aria-busy={updating}>
        {#if updating}<Spinner aria-hidden="true"/>{:else}<Link2 class="size-4"/>{/if}
        {m["recipe.view.share.create"]()}
    </Button>
{/if}
{#if error}<p role="alert" class="text-sm text-destructive">{error}</p>{/if}
