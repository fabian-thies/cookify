import {eq, or, sql} from 'drizzle-orm';
import {getDb} from '$lib/server/db/index';
import {recipes, tags as tagsTable} from '$lib/server/db/schema';
import {
    canonicalizeTag,
    cleanTagName,
    isDisallowedAutoTag,
    isStandardTag,
    resolveTagLocale,
    tagKey
} from '$lib/tags';

export interface AvailableTag {
    name: string;
    count: number;
}

export interface AdminTagSummary {
    name: string;
    count: number;
    variants: string[];
    isStandard: boolean;
}

/**
 * Picks the best canonical display spelling among case-variants of the same tag.
 * Prefers the curated standard tag spelling first, then an uppercase-leading variant,
 * then the first variant alphabetically.
 */
export function pickCanonicalVariant(variants: string[], locale?: string | null): string {
    const cleaned = variants.map(cleanTagName).filter(Boolean);
    if (cleaned.length === 0) return '';

    if (locale && isStandardTag(cleaned[0], locale)) {
        return canonicalizeTag(cleaned[0], {locale});
    }
    if (isStandardTag(cleaned[0])) {
        return canonicalizeTag(cleaned[0]);
    }

    const startsUpper = cleaned.find((v) => {
        const first = v.charAt(0);
        return first !== first.toLocaleLowerCase() && first === first.toLocaleUpperCase();
    });
    if (startsUpper) return startsUpper;

    return cleaned[0];
}

interface RawGroupedTagRow {
    tagKey: string;
    count: number;
    variants: string[];
}

function normalizeVariants(raw: unknown): string[] {
    if (Array.isArray(raw)) {
        return raw.filter((v): v is string => typeof v === 'string' && v.trim().length > 0);
    }
    return [];
}

/**
 * Returns all distinct tags visible to the given user (public recipes + own private recipes),
 * grouped case-insensitively with exact distinct recipe counts, sorted by count desc then name asc.
 */
export async function getAvailableTags(viewerId?: string, locale?: string | null): Promise<AvailableTag[]> {
    const db = getDb();
    const visibilityCondition = viewerId
        ? or(eq(recipes.visibility, 'public'), eq(recipes.userId, viewerId))
        : eq(recipes.visibility, 'public');

    const rows = await db
        .select({
            tagKey: sql<string>`LOWER(${tagsTable.name})`,
            count: sql<number>`COUNT(DISTINCT ${tagsTable.recipeId})::int`,
            variants: sql<string[]>`ARRAY_AGG(DISTINCT ${tagsTable.name} ORDER BY ${tagsTable.name})`,
        })
        .from(tagsTable)
        .innerJoin(recipes, eq(recipes.id, tagsTable.recipeId))
        .where(visibilityCondition)
        .groupBy(sql`LOWER(${tagsTable.name})`)
        .orderBy(
            sql`COUNT(DISTINCT ${tagsTable.recipeId}) DESC`,
            sql`LOWER(${tagsTable.name}) ASC`
        );

    return (rows as RawGroupedTagRow[])
        .map((row) => ({
            name: pickCanonicalVariant(normalizeVariants(row.variants), locale),
            count: Number(row.count) || 0,
        }))
        .filter((row) => row.name.length > 0 && row.count > 0);
}

/**
 * Returns established custom tags from visible recipes (used on >= 2 recipes,
 * excluding curated standard tags and disallowed auto-tags) to provide as context to the AI.
 */
export async function getEstablishedTagsForAi(
    viewerId: string,
    locale?: string | null,
    limit = 30
): Promise<string[]> {
    const available = await getAvailableTags(viewerId, locale);
    const resolvedLocale = resolveTagLocale(locale);

    return available
        .filter((tag) =>
            tag.count >= 2 &&
            tag.name.length <= 30 &&
            !isDisallowedAutoTag(tag.name) &&
            !isStandardTag(tag.name, resolvedLocale)
        )
        .slice(0, limit)
        .map((tag) => tag.name);
}

/**
 * Admin view: returns all distinct tags across ALL recipes (public & private),
 * grouped case-insensitively with recipe counts, case variants, and standard-tag flag.
 */
export async function getAllTagsForAdmin(locale?: string | null): Promise<AdminTagSummary[]> {
    const db = getDb();

    const rows = await db
        .select({
            tagKey: sql<string>`LOWER(${tagsTable.name})`,
            count: sql<number>`COUNT(DISTINCT ${tagsTable.recipeId})::int`,
            variants: sql<string[]>`ARRAY_AGG(DISTINCT ${tagsTable.name} ORDER BY ${tagsTable.name})`,
        })
        .from(tagsTable)
        .groupBy(sql`LOWER(${tagsTable.name})`)
        .orderBy(
            sql`COUNT(DISTINCT ${tagsTable.recipeId}) DESC`,
            sql`LOWER(${tagsTable.name}) ASC`
        );

    return (rows as RawGroupedTagRow[])
        .map((row) => {
            const variants = normalizeVariants(row.variants);
            const name = pickCanonicalVariant(variants, locale);
            return {
                name,
                count: Number(row.count) || 0,
                variants,
                isStandard: isStandardTag(name),
            };
        })
        .filter((row) => row.name.length > 0);
}

/**
 * Renames a tag (matching case-insensitively) or merges it into an existing target tag.
 * Runs transactionally and safely removes any duplicate tags that would occur on the same recipe.
 */
export async function renameOrMergeTag(
    fromName: string,
    toName: string
): Promise<{ targetName: string; updated: number; removedDuplicates: number }> {
    const source = cleanTagName(fromName);
    const target = cleanTagName(toName);

    if (!source || !target) {
        throw new Error('Tag name cannot be empty');
    }

    const db = getDb();

    return db.transaction(async (tx) => {
        const sameKey = tagKey(source) === tagKey(target);
        let removedDuplicates = 0;

        if (!sameKey) {
            // Remove source tag rows on recipes that already carry the target tag (case-insensitive)
            const deletedConflicts = await tx
                .delete(tagsTable)
                .where(sql`
                    LOWER(${tagsTable.name}) = LOWER(${source})
                    AND EXISTS (
                        SELECT 1
                        FROM ${tagsTable} existing
                        WHERE existing.recipe_id = ${tagsTable.recipeId}
                          AND LOWER(existing.name) = LOWER(${target})
                    )
                `)
                .returning({id: tagsTable.id});
            removedDuplicates += deletedConflicts.length;

            // Also deduplicate any legacy duplicate case-variants of the target tag itself
            const deletedTargetDupes = await tx
                .delete(tagsTable)
                .where(sql`
                    LOWER(${tagsTable.name}) = LOWER(${target})
                    AND ${tagsTable.id} NOT IN (
                        SELECT MIN(t.id)
                        FROM ${tagsTable} t
                        WHERE LOWER(t.name) = LOWER(${target})
                        GROUP BY t.recipe_id
                    )
                `)
                .returning({id: tagsTable.id});
            removedDuplicates += deletedTargetDupes.length;
        }

        // Deduplicate multiple case-variants of the source tag on the same recipe (keep lowest id)
        const deletedSourceDupes = await tx
            .delete(tagsTable)
            .where(sql`
                LOWER(${tagsTable.name}) = LOWER(${source})
                AND ${tagsTable.id} NOT IN (
                    SELECT MIN(t.id)
                    FROM ${tagsTable} t
                    WHERE LOWER(t.name) = LOWER(${source})
                    GROUP BY t.recipe_id
                )
            `)
            .returning({id: tagsTable.id});
        removedDuplicates += deletedSourceDupes.length;

        // Rename remaining source rows (and unify target casing if merging)
        const updatedRows = await tx
            .update(tagsTable)
            .set({name: target})
            .where(
                sameKey
                    ? sql`LOWER(${tagsTable.name}) = LOWER(${source}) AND ${tagsTable.name} <> ${target}`
                    : sql`LOWER(${tagsTable.name}) = LOWER(${source}) OR (LOWER(${tagsTable.name}) = LOWER(${target}) AND ${tagsTable.name} <> ${target})`
            )
            .returning({id: tagsTable.id});

        return {
            targetName: target,
            updated: updatedRows.length,
            removedDuplicates,
        };
    });
}

/**
 * Deletes all tag assignments matching the given tag name (case-insensitively).
 */
export async function deleteTagByName(name: string): Promise<{ deleted: number }> {
    const cleaned = cleanTagName(name);
    if (!cleaned) {
        throw new Error('Tag name cannot be empty');
    }

    const db = getDb();
    const deleted = await db
        .delete(tagsTable)
        .where(sql`LOWER(${tagsTable.name}) = LOWER(${cleaned})`)
        .returning({id: tagsTable.id});

    return {deleted: deleted.length};
}
