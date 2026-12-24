import {BookOpen, CalendarDays, Heart, House, Library} from "lucide-svelte";
import {m} from "$lib/paraglide/messages";

export const navigation = [
    {href: "/", label: m["nav.cookbook"], icon: House},
    {href: "/recipe/search", label: m["nav.recipes"], icon: BookOpen},
    {href: "/favorites", label: m["nav.favorites"], icon: Heart},
    {href: "/collection", label: m["nav.collection"], short: m["nav.shortCollection"], icon: Library},
    {href: "/meal-plan", label: m["nav.mealPlan"], short: m["nav.shortMealPlan"], icon: CalendarDays},
];

export function isActive(path: string, href: string) {
    if (href === "/recipe/search") return path.startsWith("/recipe/");
    return path === href || path.startsWith(href + "/");
}
