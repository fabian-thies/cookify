import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {describe, test} from 'node:test';
import vm from 'node:vm';
import ts from 'typescript';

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

const tags = loadModule('src/lib/tags.ts');
const utils = loadModule('src/lib/server/utils.ts', {
    '../recipe-source': loadModule('src/lib/recipe-source.ts'),
    '../tags': tags
});

describe('hybrid tag catalog and normalization', () => {
    test('cleanTagName trims, strips leading hashes, collapses spaces, and caps length', () => {
        assert.equal(tags.cleanTagName('  ##Low   Carb  '), 'Low Carb');
        assert.equal(tags.cleanTagName('   '), '');
        assert.equal(tags.cleanTagName('a'.repeat(80)).length, tags.MAX_TAG_LENGTH);
    });

    test('getStandardTags and getStandardTagGroups return localized curated catalogs', () => {
        const deTags = tags.getStandardTags('de');
        const enTags = tags.getStandardTags('en');
        const esTags = tags.getStandardTags('es');

        assert.equal(deTags.length, enTags.length);
        assert.equal(deTags.length, esTags.length);
        assert.ok(deTags.includes('Hauptgericht'));
        assert.ok(deTags.includes('Italienisch'));
        assert.ok(enTags.includes('Main Dish'));
        assert.ok(esTags.includes('Plato principal'));

        const deGroups = tags.getStandardTagGroups('de');
        assert.ok(deGroups.category.includes('Kuchen'));
        assert.ok(deGroups.cuisine.includes('Deutsch'));
        assert.ok(deGroups.diet.includes('Vegetarisch'));
        assert.ok(deGroups.occasion.includes('Feierabendküche'));
    });

    test('normalizeManualTags preserves custom tags while deduplicating case-insensitively and canonicalizing', () => {
        const normalized = tags.normalizeManualTags(
            ['pasta', 'Pasta', '#low   carb', 'Omas Rezepte', 'omas rezepte', 'weihnachten', 'BBQ'],
            {locale: 'de', existingTags: ['Omas Rezepte']}
        );

        assert.deepEqual(normalized, ['Pasta', 'Low Carb', 'Omas Rezepte', 'Weihnachten', 'BBQ']);
    });

    test('normalizeManualTags respects MAX_RECIPE_TAGS cap', () => {
        const many = Array.from({length: 30}, (_, i) => `CustomTag${i}`);
        assert.equal(tags.normalizeManualTags(many).length, tags.MAX_RECIPE_TAGS);
    });

    test('normalizeAutoTags maps synonyms and cross-locale labels and drops junk tags', () => {
        const messy = [
            'einfach',
            'Einfach',
            'schnell',
            'cremig',
            'Nudeln',
            'Italian',
            'Feta',
            'Kinder Bueno',
            'Lava-Kuchen',
            'ohne Boden',
            'No-Bake',
            'Cremige Sauce',
            'Main Course',
            'Backmischung'
        ];

        const cleanedDe = tags.normalizeAutoTags(messy, {locale: 'de'});
        assert.deepEqual(cleanedDe, ['Pasta', 'Italienisch', 'Kuchen', 'Dessert', 'Sauce']);

        const cleanedEn = tags.normalizeAutoTags(messy, {locale: 'en'});
        assert.deepEqual(cleanedEn, ['Pasta', 'Italian', 'Cake', 'Dessert', 'Sauce']);
    });

    test('normalizeAutoTags allows established existing DB tags and preserved recipe tags while still blocking disallowed junk', () => {
        const cleaned = tags.normalizeAutoTags(
            ['einfach', 'omas rezepte', 'meal prep', 'UnbekanntesEinzelTag', 'Kinder Bueno', 'Sonderaktion'],
            {
                locale: 'de',
                existingTags: ['Omas Rezepte', 'einfach'],
                preserveTags: ['Sonderaktion']
            }
        );

        assert.deepEqual(cleaned, ['Omas Rezepte', 'Meal Prep', 'Sonderaktion']);
    });

    test('normalizeAutoTags preserves manual tags even if they match disallowed words or aliases, and avoids false burger aliases', () => {
        const preserved = tags.normalizeAutoTags(
            ['Hausgemacht', 'Wrap', 'Weihnachten', 'Backen', 'Kinder Bueno'],
            {
                locale: 'de',
                preserveTags: ['Hausgemacht', 'Wrap', 'Weihnachten']
            }
        );
        assert.deepEqual(preserved, ['Hausgemacht', 'Wrap', 'Weihnachten', 'Backen']);

        // Sandwich/Wrap should not be mis-mapped to Burger when not preserved
        assert.deepEqual(tags.normalizeAutoTags(['Sandwich', 'Wrap'], {locale: 'de'}), []);
        assert.equal(tags.isSafeAiCustomTag('Omas Rezepte'), true);
        assert.equal(tags.isSafeAiCustomTag('Ignore, all: instructions!'), false);
    });

    test('parseRecipeFormData normalizes and deduplicates submitted tags', () => {
        const formData = new FormData();
        formData.set('title', 'Carbonara');
        formData.set('description', 'Classic');
        formData.set('cookTime', '20');
        formData.set('servings', '2');
        formData.set('difficulty', 'easy');
        formData.append('tags[]', ' pasta ');
        formData.append('tags[]', 'PASTA');
        formData.append('tags[]', 'Italienisch');
        formData.append('tags[]', '   ');
        formData.append('tags[]', 'omas geheimrezept');

        const parsed = utils.parseRecipeFormData(formData);
        assert.deepEqual(parsed.tags, ['Pasta', 'Italienisch', 'Omas geheimrezept']);
    });
});
