import {eq, or, sql, type SQL} from 'drizzle-orm';
import {getDb} from '$lib/server/db/index';
import {recipes, tags as tagsTable} from '$lib/server/db/schema';
import {
    canonicalizeTag,
    cleanTagName,
    isDisallowedAutoTag,
    isSafeAiCustomTag,
    isStandardTag,
    matchesStandardTag,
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

function normalizedTagExpr(expr: SQL): SQL<string> {
    return sql<string>`LOWER(BTRIM(REGEXP_REPLACE(REGEXP_REPLACE(${expr}, '^\\s*#+\\s*', ''), '\\s+', ' ', 'g')))`;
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
        return first !== first.toLowerCase() && first === first.toUpperCase();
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
    const normName = normalizedTagExpr(sql`${tagsTable.name}`);

    const rows = await db
        .select({
            tagKey: normName,
            count: sql<number>`COUNT(DISTINCT ${tagsTable.recipeId})::int`,
            variants: sql<string[]>`ARRAY_AGG(DISTINCT ${tagsTable.name} ORDER BY ${tagsTable.name})`,
        })
        .from(tagsTable)
        .innerJoin(recipes, eq(recipes.id, tagsTable.recipeId))
        .where(visibilityCondition)
        .groupBy(normName)
        .orderBy(
            sql`COUNT(DISTINCT ${tagsTable.recipeId}) DESC`,
            sql`${normName} ASC`
        );

    // Defense-in-depth merge by JS tagKey in case Postgres collation splits keys differently
    const merged = new Map<string, { variants: string[]; count: number }>();
    for (const row of rows as RawGroupedTagRow[]) {
        const variants = normalizeVariants(row.variants);
        const name = pickCanonicalVariant(variants, locale);
        const key = tagKey(name);
        const count = Number(row.count) || 0;
        if (!key || count <= 0) continue;

        const existing = merged.get(key);
        if (existing) {
            existing.count += count;
            for (const v of variants) {
                if (!existing.variants.includes(v)) existing.variants.push(v);
            }
        } else {
            merged.set(key, {variants: [...variants], count});
        }
    }

    return Array.from(merged.values())
        .map((entry) => ({
            name: pickCanonicalVariant(entry.variants, locale),
            count: entry.count,
        }))
        .sort((a, b) => (b.count - a.count) || a.name.localeCompare(b.name));
}

/**
 * Returns established custom tags from visible recipes (used on >= 2 recipes,
 * excluding curated standard tags/aliases, disallowed auto-tags, and unsafe strings)
 * to provide as safe data context to the AI.
 */
export async function getEstablishedTagsForAi(
    viewerId: string,
    locale?: string | null,
    limit = 30
): Promise<string[]> {
    const available = await getAvailableTags(viewerId, locale);

    return available
        .filter((tag) =>
            tag.count >= 2 &&
            isSafeAiCustomTag(tag.name) &&
            !isDisallowedAutoTag(tag.name) &&
            !matchesStandardTag(tag.name)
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
    const normName = normalizedTagExpr(sql`${tagsTable.name}`);

    const rows = await db
        .select({
            tagKey: normName,
            count: sql<number>`COUNT(DISTINCT ${tagsTable.recipeId})::int`,
            variants: sql<string[]>`ARRAY_AGG(DISTINCT ${tagsTable.name} ORDER BY ${tagsTable.name})`,
        })
        .from(tagsTable)
        .groupBy(normName)
        .orderBy(
            sql`COUNT(DISTINCT ${tagsTable.recipeId}) DESC`,
            sql`${normName} ASC`
        );

    const merged = new Map<string, { variants: string[]; count: number }>();
    for (const row of rows as RawGroupedTagRow[]) {
        const variants = normalizeVariants(row.variants);
        const name = pickCanonicalVariant(variants, locale);
        const key = tagKey(name);
        if (!key) continue;

        const count = Number(row.count) || 0;
        const existing = merged.get(key);
        if (existing) {
            existing.count += count;
            for (const v of variants) {
                if (!existing.variants.includes(v)) existing.variants.push(v);
            }
        } else {
            merged.set(key, {variants: [...variants], count});
        }
    }

    return Array.from(merged.values())
        .map((entry) => {
            const name = pickCanonicalVariant(entry.variants, locale);
            return {
                name,
                count: entry.count,
                variants: entry.variants,
                isStandard: isStandardTag(name),
            };
        })
        .sort((a, b) => (b.count - a.count) || a.name.localeCompare(b.name));
}

/**
 * Renames a tag (matching normalized form) or merges it into an existing target tag.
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
    const normCol = normalizedTagExpr(sql`${tagsTable.name}`);
    const normSource = normalizedTagExpr(sql`${source}`);
    const normTarget = normalizedTagExpr(sql`${target}`);
    const normExisting = normalizedTagExpr(sql.raw('existing.name'));
    const normSub = normalizedTagExpr(sql.raw('t.name'));

    return db.transaction(async (tx) => {
        let removedDuplicates = 0;

        // 1. When merging two distinct keys (evaluated in SQL so collation matches Postgres),
        //    remove source rows on recipes that already carry the target tag.
        const deletedConflicts = await tx
            .delete(tagsTable)
            .where(sql`
                ${normSource} <> ${normTarget}
                AND ${normCol} = ${normSource}
                AND EXISTS (
                    SELECT 1
                    FROM ${tagsTable} existing
                    WHERE existing.recipe_id = ${tagsTable.recipeId}
                      AND ${normExisting} = ${normTarget}
                )
            `)
            .returning({id: tagsTable.id});
        removedDuplicates += deletedConflicts.length;

        // 2. Deduplicate multiple variants of the source tag on the same recipe (keep lowest id)
        const deletedSourceDupes = await tx
            .delete(tagsTable)
            .where(sql`
                ${normCol} = ${normSource}
                AND ${tagsTable.id} NOT IN (
                    SELECT MIN(t.id)
                    FROM ${tagsTable} t
                    WHERE ${normSub} = ${normSource}
                    GROUP BY t.recipe_id
                )
            `)
            .returning({id: tagsTable.id});
        removedDuplicates += deletedSourceDupes.length;

        // 3. Deduplicate any legacy variants of the target tag itself when merging
        const deletedTargetDupes = await tx
            .delete(tagsTable)
            .where(sql`
                ${normSource} <> ${normTarget}
                AND ${normCol} = ${normTarget}
                AND ${tagsTable.id} NOT IN (
                    SELECT MIN(t.id)
                    FROM ${tagsTable} t
                    WHERE ${normSub} = ${normTarget}
                    GROUP BY t.recipe_id
                )
            `)
            .returning({id: tagsTable.id});
        removedDuplicates += deletedTargetDupes.length;

        // 4. Rename remaining source rows and unify target rows to exact target spelling
        const updatedRows = await tx
            .update(tagsTable)
            .set({name: target})
            .where(sql`
                (${normCol} = ${normSource} OR ${normCol} = ${normTarget})
                AND ${tagsTable.name} <> ${target}
            `)
            .returning({id: tagsTable.id});

        return {
            targetName: target,
            updated: updatedRows.length,
            removedDuplicates,
        };
    });
}

/**
 * Deletes all tag assignments matching the given normalized tag name.
 */
export async function deleteTagByName(name: string): Promise<{ deleted: number }> {
    const cleaned = cleanTagName(name);
    if (!cleaned) {
        throw new Error('Tag name cannot be empty');
    }

    const db = getDb();
    const normCol = normalizedTagExpr(sql`${tagsTable.name}`);
    const normTarget = normalizedTagExpr(sql`${cleaned}`);

    const deleted = await db
        .delete(tagsTable)
        .where(sql`${normCol} = ${normTarget}`)
        .returning({id: tagsTable.id});

    return {deleted: deleted.length};
}
