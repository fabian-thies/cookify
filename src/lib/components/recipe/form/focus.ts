import {tick} from "svelte";

export async function focusField(id: string) {
    await tick();
    const field = document.getElementById(id);
    field?.focus({preventScroll: true});
    field?.scrollIntoView({block: "nearest"});
}
