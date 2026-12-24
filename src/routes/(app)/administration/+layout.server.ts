import {error} from "@sveltejs/kit";
import {dev} from "$app/environment";
import {env} from "$env/dynamic/private";
import {backupLimits} from "./backup/archive";

export const load = async ({locals}) => {
    if (!locals.user?.administrator) {
        return error(401, 'Unauthorized');
    }

    return {backup: backupLimits(dev ? undefined : env.BODY_SIZE_LIMIT)};
}
