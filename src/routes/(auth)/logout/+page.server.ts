import {type Actions, redirect} from "@sveltejs/kit";
import * as auth from "$lib/server/auth";

import type {PageServerLoad} from "./$types";

export const load: PageServerLoad = ({locals}) => {
    if (!locals.user) redirect(302, "/login");
};

export const actions: Actions = {
    default: async (event) => {
        if (!event.locals.session) {
            throw redirect(302, '/login');
        }
        await auth.invalidateSession(event.locals.session.id);
        auth.deleteSessionTokenCookie(event);

        throw redirect(302, '/login');
    }
};