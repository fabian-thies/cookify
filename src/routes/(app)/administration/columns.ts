import {m} from "$lib/paraglide/messages";
import type {PublicUser} from "$lib/server/db/schema";

export const userColumns = [
    {label: m["login.username"], width: ""},
    {label: m["login.email"], width: "hidden md:table-cell md:w-[31%]"},
    {label: m["admin.users.role"], width: "hidden md:table-cell md:w-40"},
    {label: m["admin.users.actions.label"], width: "w-21 text-right md:w-28"}
];

export function matchingUsers(users: PublicUser[], search: string, locale: string) {
    const term = search.trim().toLowerCase();
    return users.filter(user => [user.username, user.email, user.id].some(value => value.toLowerCase().includes(term)))
        .sort((a, b) => a.username.localeCompare(b.username, locale, {numeric: true, sensitivity: "base"}));
}
