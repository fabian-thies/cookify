import * as v from 'valibot';
import {command, getRequestEvent, query} from '$app/server';
import {getLocale} from '$lib/paraglide/runtime';
import {
    deleteTagByName,
    getAllTagsForAdmin,
    getAvailableTags as getAvailableTagsFromDb,
    renameOrMergeTag
} from '$lib/server/db/tags';
import {MAX_TAG_LENGTH} from '$lib/tags';

function requireUser() {
    const {locals} = getRequestEvent();
    if (!locals.user) {
        throw new Error('User not authenticated');
    }
    return locals.user;
}

function requireAdmin() {
    const user = requireUser();
    if (!user.administrator) {
        throw new Error('User not authorized');
    }
    return user;
}

const tagNameSchema = v.pipe(
    v.string(),
    v.trim(),
    v.minLength(1),
    v.maxLength(MAX_TAG_LENGTH)
);

export const getAvailableTags = query(async () => {
    const user = requireUser();
    return await getAvailableTagsFromDb(user.id, getLocale());
});

export const getAdminTags = query(async () => {
    requireAdmin();
    return await getAllTagsForAdmin(getLocale());
});

export const renameTag = command(v.object({
    fromName: tagNameSchema,
    toName: tagNameSchema,
}), async ({fromName, toName}) => {
    requireAdmin();
    return await renameOrMergeTag(fromName, toName);
});

export const deleteTag = command(v.object({
    name: tagNameSchema,
}), async ({name}) => {
    requireAdmin();
    return await deleteTagByName(name);
});
