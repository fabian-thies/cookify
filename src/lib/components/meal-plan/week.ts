import {m} from "$lib/paraglide/messages";
import {getLocale} from "$lib/paraglide/runtime.js";

export function localDate(date: Date) {
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${String(date.getFullYear()).padStart(4, "0")}-${month}-${day}`;
}

// A week crossing a clock change may be 167 or 169 hours.
export function addDays(date: Date, count: number) {
    const next = new Date(date);
    next.setDate(next.getDate() + count);
    return next;
}

export function startOfWeek(requested: string | null, today: string) {
    const date = new Date(`${requested}T12:00:00`);
    const valid = requested && date.getFullYear() > 0 && date.getFullYear() < 9999 && localDate(date) === requested;
    const anchor = valid ? date : new Date(`${today}T12:00:00`);
    return addDays(anchor, -((anchor.getDay() + 6) % 7));
}

export function daysOfWeek(monday: Date) {
    const names = [
        m["mealPlan.day.monday"](), m["mealPlan.day.tuesday"](), m["mealPlan.day.wednesday"](),
        m["mealPlan.day.thursday"](), m["mealPlan.day.friday"](), m["mealPlan.day.saturday"](),
        m["mealPlan.day.sunday"]()
    ];
    const formatter = new Intl.DateTimeFormat(getLocale(), {weekday: "long", day: "numeric", month: "long"});
    return names.map((name, i) => {
        const date = addDays(monday, i);
        return {name, date: localDate(date), day: date.getDate(), label: formatter.format(date)};
    });
}
