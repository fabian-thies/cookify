<script lang="ts">
    const {compact = false}: {compact?: boolean} = $props();
</script>

<div aria-hidden="true" class="flex min-w-0 flex-col overflow-hidden rounded-2xl border bg-card motion-safe:animate-pulse {compact ? 'min-[20rem]:max-sm:flex-row' : ''}">
    <div class="aspect-[3/2] bg-muted {compact ? 'min-[20rem]:max-sm:aspect-auto min-[20rem]:max-sm:w-[31%]' : ''}"></div>
    <div class="flex-1 space-y-3 p-4">
        <div class="h-5 w-3/4 rounded bg-muted"></div>
        <div class="h-3 w-full rounded bg-muted"></div>
        <div class="h-3 w-2/3 rounded bg-muted"></div>
        <div class="mt-4 h-3 w-1/2 rounded bg-muted"></div>
    </div>
</div>
