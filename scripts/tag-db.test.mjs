import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {describe, test} from 'node:test';
import vm from 'node:vm';
import ts from 'typescript';
import {drizzle} from 'drizzle-orm/pg-proxy';

const require = createRequire(import.meta.url);

function loadModule(filePath, imports = {}) {
    const source = ts.transpileModule(readFileSync(filePath, 'utf8'), {
        compilerOptions: {module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022}
    }).outputText;
    const exports = {};
    const fn = vm.compileFunction(source, ['exports', 'require'], {filename: filePath});
    fn(exports, name => name in imports ? imports[name] : require(name));
    return exports;
}

const constants = loadModule('src/lib/constants.ts');
const shoppingList = loadModule('src/lib/shopping-list.ts');
const schema = loadModule('src/lib/server/db/schema.ts', {
    '../../constants': constants,
    '../../shopping-list': shoppingList
});
const tagsLib = loadModule('src/lib/tags.ts');

let queries = [];
let mockRowsByQuery = () => [];

const proxyDb = drizzle(async (sql, params) => {
    queries.push({sql, params});
    return {rows: mockRowsByQuery(sql, params)};
});

let activeDb = {
    select: proxyDb.select.bind(proxyDb),
    selectDistinct: proxyDb.selectDistinct.bind(proxyDb),
    delete: proxyDb.delete.bind(proxyDb),
    update: proxyDb.update.bind(proxyDb),
    insert: proxyDb.insert.bind(proxyDb),
    transaction: async (cb) => cb(proxyDb)
};

const tagsDb = loadModule('src/lib/server/db/tags.ts', {
    '$lib/server/db/index': {getDb: () => activeDb},
    '$lib/server/db/schema': schema,
    '$lib/tags': tagsLib
});

const recipeDb = loadModule('src/lib/server/db/recipe.ts', {
    '$lib/server/db/index': {getDb: () => activeDb},
    '$lib/server/db/schema': schema,
    '$lib/server/utils': {getDifficultyId: () => 1},
    '$lib/server/image': {deleteImage: async () => {}},
    '$app/server': {}
});

describe('db/tags queries and admin operations', () => {
    test('pickCanonicalVariant prefers curated standard label, then uppercase-leading variant', () => {
        assert.equal(tagsDb.pickCanonicalVariant(['pasta', 'PASTA'], 'de'), 'Pasta');
        assert.equal(tagsDb.pickCanonicalVariant(['low carb'], 'de'), 'Low Carb');
        assert.equal(tagsDb.pickCanonicalVariant(['einfach', 'Einfach'], 'de'), 'Einfach');
        assert.equal(tagsDb.pickCanonicalVariant(['omas rezepte'], 'de'), 'omas rezepte');
    });

    test('getAvailableTags filters by recipe visibility and groups case-insensitively', async () => {
        queries = [];
        mockRowsByQuery = () => [
            ['pasta', 5, ['Pasta', 'pasta']],
            ['omas rezepte', 2, ['Omas Rezepte']],
            ['einfach', 3, ['Einfach', 'einfach']],
        ];

        const available = await tagsDb.getAvailableTags('user-1', 'de');
        assert.equal(queries.length, 1);
        assert.match(queries[0].sql, /"recipes"\."visibility" = \$1 or "recipes"\."user_id" = \$2/);
        assert.match(queries[0].sql, /GROUP BY LOWER\("tags"\."name"\)/i);
        assert.deepEqual(queries[0].params, ['public', 'user-1']);
        assert.deepEqual(available, [
            {name: 'Pasta', count: 5},
            {name: 'Omas Rezepte', count: 2},
            {name: 'Einfach', count: 3},
        ]);
    });

    test('getEstablishedTagsForAi excludes standard tags, disallowed junk, and single-use tags', async () => {
        queries = [];
        mockRowsByQuery = () => [
            ['pasta', 10, ['Pasta']],
            ['einfach', 8, ['Einfach']],
            ['omas rezepte', 4, ['Omas Rezepte']],
            ['kinder bueno', 1, ['Kinder Bueno']],
            ['meal prep', 3, ['Meal Prep']],
            ['studentenküche', 2, ['Studentenküche']],
        ];

        const established = await tagsDb.getEstablishedTagsForAi('user-1', 'de');
        assert.deepEqual(established, ['Omas Rezepte', 'Studentenküche']);
    });

    test('getAllTagsForAdmin returns variants, counts, and isStandard flags', async () => {
        queries = [];
        mockRowsByQuery = () => [
            ['kuchen', 7, ['Kuchen']],
            ['einfach', 4, ['Einfach', 'einfach']],
        ];

        const adminTags = await tagsDb.getAllTagsForAdmin('de');
        assert.deepEqual(adminTags, [
            {name: 'Kuchen', count: 7, variants: ['Kuchen'], isStandard: true},
            {name: 'Einfach', count: 4, variants: ['Einfach', 'einfach'], isStandard: false},
        ]);
    });

    test('renameOrMergeTag deduplicates conflicts and renames inside a transaction', async () => {
        queries = [];
        mockRowsByQuery = (sql) => {
            if (sql.startsWith('delete')) return [[10]];
            if (sql.startsWith('update')) return [[11], [12]];
            return [];
        };

        const result = await tagsDb.renameOrMergeTag('Nudeln', 'Pasta');
        assert.equal(result.targetName, 'Pasta');
        assert.equal(result.updated, 2);
        assert.equal(result.removedDuplicates, 3);
        assert.ok(queries.some((q) => q.sql.startsWith('delete') && q.sql.includes('EXISTS')));
        assert.ok(queries.some((q) => q.sql.startsWith('update') && q.params.includes('Pasta')));
    });

    test('renameOrMergeTag normalizes case-only variants without cross-tag conflict delete', async () => {
        queries = [];
        mockRowsByQuery = (sql) => {
            if (sql.startsWith('delete')) return [[5]];
            if (sql.startsWith('update')) return [[6]];
            return [];
        };

        const result = await tagsDb.renameOrMergeTag('einfach', 'Einfach');
        assert.equal(result.targetName, 'Einfach');
        assert.equal(result.removedDuplicates, 1);
        assert.equal(result.updated, 1);
        assert.equal(queries.filter((q) => q.sql.startsWith('delete')).length, 1);
    });

    test('deleteTagByName deletes case-insensitively', async () => {
        queries = [];
        mockRowsByQuery = () => [[1], [2]];

        const result = await tagsDb.deleteTagByName('Kinder Bueno');
        assert.equal(result.deleted, 2);
        assert.match(queries[0].sql, /LOWER\("tags"\."name"\) = LOWER\(\$1\)/);
        assert.deepEqual(queries[0].params, ['Kinder Bueno']);
    });

    test('getSimilarRecipes compares tags case-insensitively', async () => {
        queries = [];
        let call = 0;
        mockRowsByQuery = () => {
            call++;
            if (call === 1) {
                const baseCols = Object.keys(recipeDb.recipeColumns).map((col) => {
                    if (col === 'id') return 1;
                    if (col === 'createdAt' || col === 'updatedAt') return new Date();
                    return null;
                });
                return [[...baseCols, 'easy', ['Pasta', 'pasta', 'Italienisch']]];
            }
            return [];
        };

        await recipeDb.getSimilarRecipes(1);
        const simQuery = queries.at(-1);
        assert.match(simQuery.sql, /COUNT\(DISTINCT LOWER\("tags"\."name"\)\)::int/);
        assert.match(simQuery.sql, /LOWER\("tags"\."name"\) IN \(\$1, \$2\)/);
        assert.equal(simQuery.params[0], 'pasta');
        assert.equal(simQuery.params[1], 'italienisch');
    });
});

describe('tag.remote authorization and validation', () => {
    let currentUser = null;
    const tagRemote = loadModule('src/lib/functions/tag.remote.ts', {
        '$app/server': {
            getRequestEvent: () => ({locals: {user: currentUser}}),
            query: (schemaOrFn, maybeFn) => {
                const fn = maybeFn ?? schemaOrFn;
                return (arg) => ({run: () => fn(arg)});
            },
            command: (_schema, fn) => fn
        },
        '$lib/paraglide/runtime': {getLocale: () => 'de'},
        '$lib/server/db/tags': tagsDb,
        '$lib/tags': tagsLib
    });

    test('getAvailableTags requires authentication', async () => {
        currentUser = null;
        await assert.rejects(() => tagRemote.getAvailableTags().run(), /User not authenticated/);
    });

    test('admin tag endpoints reject unauthenticated and non-admin users', async () => {
        currentUser = null;
        await assert.rejects(() => tagRemote.getAdminTags().run(), /User not authenticated/);
        await assert.rejects(() => tagRemote.renameTag({fromName: 'a', toName: 'b'}), /User not authenticated/);
        await assert.rejects(() => tagRemote.deleteTag({name: 'a'}), /User not authenticated/);

        currentUser = {id: 'u1', administrator: false};
        await assert.rejects(() => tagRemote.getAdminTags().run(), /User not authorized/);
        await assert.rejects(() => tagRemote.renameTag({fromName: 'a', toName: 'b'}), /User not authorized/);
        await assert.rejects(() => tagRemote.deleteTag({name: 'a'}), /User not authorized/);
    });

    test('admin tag endpoints succeed for administrators', async () => {
        currentUser = {id: 'admin-1', administrator: true};
        queries = [];
        mockRowsByQuery = () => [['pasta', 3, ['Pasta']]];

        const tags = await tagRemote.getAdminTags().run();
        assert.equal(tags.length, 1);
        assert.equal(tags[0].name, 'Pasta');
    });
});
