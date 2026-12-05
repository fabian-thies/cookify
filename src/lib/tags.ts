export type TagLocale = 'de' | 'en' | 'es';
export type TagCategoryKey = 'category' | 'cuisine' | 'diet' | 'occasion';

export const MAX_RECIPE_TAGS = 20;
export const MAX_TAG_LENGTH = 50;
export const MAX_AI_TAGS = 5;

export interface StandardTagDefinition {
    id: string;
    category: TagCategoryKey;
    labels: Record<TagLocale, string>;
    aliases?: readonly string[];
}

export const TAG_CATEGORY_ORDER: readonly TagCategoryKey[] = [
    'category',
    'cuisine',
    'diet',
    'occasion'
];

export const STANDARD_TAG_DEFINITIONS: readonly StandardTagDefinition[] = [
    // Category / Course
    {
        id: 'main-dish',
        category: 'category',
        labels: {de: 'Hauptgericht', en: 'Main Dish', es: 'Plato principal'},
        aliases: [
            'hauptspeise', 'hauptmahlzeit', 'hauptgang', 'main course', 'main', 'dinner',
            'entree', 'entrée', 'plato fuerte', 'segundo plato'
        ]
    },
    {
        id: 'appetizer',
        category: 'category',
        labels: {de: 'Vorspeise', en: 'Appetizer', es: 'Entrante'},
        aliases: ['vorspeisen', 'starter', 'starters', 'appetizers', 'aperitivo', 'entrantes', 'tapas']
    },
    {
        id: 'side-dish',
        category: 'category',
        labels: {de: 'Beilage', en: 'Side Dish', es: 'Guarnición'},
        aliases: ['beilagen', 'side', 'sides', 'side dishes', 'acompañamiento', 'guarnicion']
    },
    {
        id: 'soup',
        category: 'category',
        labels: {de: 'Suppe', en: 'Soup', es: 'Sopa'},
        aliases: ['suppen', 'cremesuppe', 'soups', 'sopas', 'crema']
    },
    {
        id: 'stew',
        category: 'category',
        labels: {de: 'Eintopf', en: 'Stew', es: 'Guiso'},
        aliases: ['eintöpfe', 'stews', 'curry', 'currys', 'curries', 'estofado', 'potaje']
    },
    {
        id: 'salad',
        category: 'category',
        labels: {de: 'Salat', en: 'Salad', es: 'Ensalada'},
        aliases: ['salate', 'salads', 'ensaladas']
    },
    {
        id: 'pasta',
        category: 'category',
        labels: {de: 'Pasta', en: 'Pasta', es: 'Pasta'},
        aliases: ['nudeln', 'nudelgericht', 'nudelgerichte', 'noodles', 'spaghetti', 'lasagne', 'lasagna']
    },
    {
        id: 'casserole',
        category: 'category',
        labels: {de: 'Auflauf', en: 'Casserole', es: 'Gratinado'},
        aliases: ['aufläufe', 'gratin', 'bake', 'casseroles', 'cazuela']
    },
    {
        id: 'pizza',
        category: 'category',
        labels: {de: 'Pizza', en: 'Pizza', es: 'Pizza'},
        aliases: ['flammkuchen', 'pizzas']
    },
    {
        id: 'burger',
        category: 'category',
        labels: {de: 'Burger', en: 'Burger', es: 'Hamburguesa'},
        aliases: ['burgers', 'hamburguesas']
    },
    {
        id: 'bowl',
        category: 'category',
        labels: {de: 'Bowl', en: 'Bowl', es: 'Bowl'},
        aliases: ['bowls', 'buddha bowl', 'poke bowl']
    },
    {
        id: 'rice-dish',
        category: 'category',
        labels: {de: 'Reisgericht', en: 'Rice Dish', es: 'Arroz'},
        aliases: ['reis', 'risotto', 'rice', 'paella']
    },
    {
        id: 'dessert',
        category: 'category',
        labels: {de: 'Dessert', en: 'Dessert', es: 'Postre'},
        aliases: [
            'nachtisch', 'nachspeise', 'nachspeisen', 'süßspeise', 'süssspeise',
            'desserts', 'no-bake', 'no bake', 'eis', 'pudding', 'postres'
        ]
    },
    {
        id: 'cake',
        category: 'category',
        labels: {de: 'Kuchen', en: 'Cake', es: 'Tarta'},
        aliases: [
            'torte', 'torten', 'blechkuchen', 'käsekuchen', 'quarkkuchen',
            'gugelhupf', 'rührkuchen', 'obstkuchen', 'schokokuchen', 'lava-kuchen',
            'cakes', 'cheesecake', 'pie', 'tart', 'pastel', 'bizcocho', 'tartas'
        ]
    },
    {
        id: 'pastry',
        category: 'category',
        labels: {de: 'Gebäck', en: 'Pastry', es: 'Repostería'},
        aliases: [
            'kleingebäck', 'kekse', 'plätzchen', 'muffins', 'cupcakes', 'brownies',
            'waffeln', 'pfannkuchen', 'cookies', 'pastries', 'baked goods', 'galletas', 'reposteria'
        ]
    },
    {
        id: 'breakfast',
        category: 'category',
        labels: {de: 'Frühstück', en: 'Breakfast', es: 'Desayuno'},
        aliases: ['brunch', 'frühstück & brunch', 'breakfast & brunch', 'desayunos']
    },
    {
        id: 'snack',
        category: 'category',
        labels: {de: 'Snack', en: 'Snack', es: 'Snack'},
        aliases: ['snacks', 'fingerfood', 'finger food', 'zwischenmahlzeit', 'merienda', 'picoteo']
    },
    {
        id: 'sauce',
        category: 'category',
        labels: {de: 'Sauce', en: 'Sauce', es: 'Salsa'},
        aliases: [
            'soße', 'sosse', 'saucen', 'soßen', 'bratensoße', 'cremige sauce',
            'dip', 'dips', 'dressing', 'pesto', 'sauces', 'salsas', 'gravy'
        ]
    },
    {
        id: 'bread',
        category: 'category',
        labels: {de: 'Brot', en: 'Bread', es: 'Pan'},
        aliases: ['brötchen', 'brot & brötchen', 'sauerteig', 'breads', 'rolls', 'panes']
    },
    {
        id: 'drink',
        category: 'category',
        labels: {de: 'Getränk', en: 'Drink', es: 'Bebida'},
        aliases: ['getränke', 'smoothie', 'smoothies', 'cocktail', 'cocktails', 'drinks', 'beverage', 'bebidas']
    },

    // Cuisine
    {
        id: 'german',
        category: 'cuisine',
        labels: {de: 'Deutsch', en: 'German', es: 'Alemana'},
        aliases: ['deutsche küche', 'deutschland', 'hausmannskost', 'german cuisine', 'österreichisch', 'schweizerisch']
    },
    {
        id: 'italian',
        category: 'cuisine',
        labels: {de: 'Italienisch', en: 'Italian', es: 'Italiana'},
        aliases: ['italienische küche', 'italien', 'italian cuisine']
    },
    {
        id: 'asian',
        category: 'cuisine',
        labels: {de: 'Asiatisch', en: 'Asian', es: 'Asiática'},
        aliases: [
            'asiatische küche', 'asien', 'chinesisch', 'japanisch', 'thailändisch', 'koreanisch', 'vietnamesisch',
            'chinese', 'japanese', 'thai', 'korean', 'vietnamese', 'asiatica'
        ]
    },
    {
        id: 'mexican',
        category: 'cuisine',
        labels: {de: 'Mexikanisch', en: 'Mexican', es: 'Mexicana'},
        aliases: ['mexikanische küche', 'mexiko', 'tex-mex', 'mexican cuisine']
    },
    {
        id: 'mediterranean',
        category: 'cuisine',
        labels: {de: 'Mediterran', en: 'Mediterranean', es: 'Mediterránea'},
        aliases: ['mediterrane küche', 'spanisch', 'spanish', 'mediterranea']
    },
    {
        id: 'indian',
        category: 'cuisine',
        labels: {de: 'Indisch', en: 'Indian', es: 'India'},
        aliases: ['indische küche', 'indien', 'indian cuisine']
    },
    {
        id: 'american',
        category: 'cuisine',
        labels: {de: 'Amerikanisch', en: 'American', es: 'Americana'},
        aliases: ['amerikanische küche', 'usa', 'us-amerikanisch', 'american cuisine']
    },
    {
        id: 'french',
        category: 'cuisine',
        labels: {de: 'Französisch', en: 'French', es: 'Francesa'},
        aliases: ['französische küche', 'frankreich', 'french cuisine']
    },
    {
        id: 'middle-eastern',
        category: 'cuisine',
        labels: {de: 'Orientalisch', en: 'Middle Eastern', es: 'Oriental'},
        aliases: ['orient', 'türkisch', 'arabisch', 'levantinisch', 'turkish', 'arabic', 'levantine']
    },
    {
        id: 'greek',
        category: 'cuisine',
        labels: {de: 'Griechisch', en: 'Greek', es: 'Griega'},
        aliases: ['griechische küche', 'griechenland', 'greek cuisine']
    },

    // Diet
    {
        id: 'vegetarian',
        category: 'diet',
        labels: {de: 'Vegetarisch', en: 'Vegetarian', es: 'Vegetariano'},
        aliases: ['veggie', 'fleischlos', 'meatless', 'vegetarische küche', 'vegetariana']
    },
    {
        id: 'vegan',
        category: 'diet',
        labels: {de: 'Vegan', en: 'Vegan', es: 'Vegano'},
        aliases: ['pflanzlich', 'plant-based', 'plant based', 'vegana']
    },
    {
        id: 'gluten-free',
        category: 'diet',
        labels: {de: 'Glutenfrei', en: 'Gluten-Free', es: 'Sin gluten'},
        aliases: ['gluten free', 'glutenfree']
    },
    {
        id: 'dairy-free',
        category: 'diet',
        labels: {de: 'Laktosefrei', en: 'Dairy-Free', es: 'Sin lactosa'},
        aliases: ['milchfrei', 'dairy free', 'lactose-free', 'lactose free', 'sin lácteos']
    },
    {
        id: 'low-carb',
        category: 'diet',
        labels: {de: 'Low Carb', en: 'Low Carb', es: 'Bajo en carbohidratos'},
        aliases: ['low-carb', 'keto', 'kohlenhydratarm']
    },
    {
        id: 'high-protein',
        category: 'diet',
        labels: {de: 'Proteinreich', en: 'High Protein', es: 'Alto en proteína'},
        aliases: ['high-protein', 'high protein', 'eiweißreich', 'eiweissreich', 'protein', 'alto en proteina']
    },

    // Cooking Method / Occasion
    {
        id: 'oven',
        category: 'occasion',
        labels: {de: 'Ofen', en: 'Oven', es: 'Horno'},
        aliases: ['backofen', 'ofengericht', 'ofengemüse', 'blechgericht', 'sheet pan', 'roasted', 'al horno']
    },
    {
        id: 'skillet',
        category: 'occasion',
        labels: {de: 'Pfanne', en: 'Skillet', es: 'Sartén'},
        aliases: ['pfannengericht', 'pfanne & wok', 'wok', 'frying pan', 'stir-fry', 'stir fry', 'sarten']
    },
    {
        id: 'one-pot',
        category: 'occasion',
        labels: {de: 'One-Pot', en: 'One-Pot', es: 'Una olla'},
        aliases: ['one pot', 'onepot', 'alles aus einem topf']
    },
    {
        id: 'grilling',
        category: 'occasion',
        labels: {de: 'Grillen', en: 'Grilling', es: 'Parrilla'},
        aliases: ['grill', 'bbq', 'barbecue', 'barbacoa']
    },
    {
        id: 'baking',
        category: 'occasion',
        labels: {de: 'Backen', en: 'Baking', es: 'Horneado'},
        aliases: ['gebacken', 'baked']
    },
    {
        id: 'air-fryer',
        category: 'occasion',
        labels: {de: 'Airfryer', en: 'Air Fryer', es: 'Freidora de aire'},
        aliases: ['heißluftfritteuse', 'heissluftfritteuse', 'air-fryer', 'airfryer']
    },
    {
        id: 'meal-prep',
        category: 'occasion',
        labels: {de: 'Meal Prep', en: 'Meal Prep', es: 'Meal Prep'},
        aliases: ['meal-prep', 'mealprep', 'vorkochen', 'zum mitnehmen', 'make ahead']
    },
    {
        id: 'weeknight',
        category: 'occasion',
        labels: {de: 'Feierabendküche', en: 'Weeknight', es: 'Entre semana'},
        aliases: ['alltagsküche', 'alltag', 'schnelle küche', 'abendessen', 'weeknight dinner', 'everyday']
    },
    {
        id: 'family-recipe',
        category: 'occasion',
        labels: {de: 'Familienrezept', en: 'Family Recipe', es: 'Receta familiar'},
        aliases: ['familienküche', 'kinderfreundlich', 'family friendly', 'family-friendly', 'kid friendly', 'para niños']
    },
    {
        id: 'party',
        category: 'occasion',
        labels: {de: 'Party', en: 'Party', es: 'Fiesta'},
        aliases: ['buffet', 'gäste', 'feiern', 'partyfood', 'celebration']
    },
    {
        id: 'summer',
        category: 'occasion',
        labels: {de: 'Sommer', en: 'Summer', es: 'Verano'},
        aliases: ['sommerlich', 'sommerkueche', 'sommerküche']
    },
    {
        id: 'winter',
        category: 'occasion',
        labels: {de: 'Winter', en: 'Winter', es: 'Invierno'},
        aliases: ['winterlich', 'weihnachten', 'christmas', 'herbst', 'autumn', 'fall', 'navidad']
    }
];

/**
 * Low-value tags rejected during automated tagging (AI & scraper),
 * because they duplicate dedicated recipe fields (difficulty, cookTime),
 * describe vague subjective qualities, or are generic SEO noise.
 * Manual user tags are NOT blocked by this list.
 */
export const DISALLOWED_AUTO_TAGS: ReadonlySet<string> = new Set([
    // Difficulty (covered by recipe.difficulty)
    'einfach', 'leicht', 'mittel', 'schwer', 'schwierig', 'anfänger', 'anfängerfreundlich', 'simpel',
    'easy', 'simple', 'medium', 'hard', 'difficult', 'beginner',
    'fácil', 'facil', 'medio', 'difícil', 'dificil',
    // Speed/time (covered by cookTime filter)
    'schnell', 'blitzschnell', 'fix', 'kurz', 'schnell & einfach', 'schnell und einfach',
    'quick', 'fast', 'quick & easy', 'quick and easy',
    'rápido', 'rapido', 'rápida', 'rapida',
    // Vague filler adjectives / properties
    'lecker', 'köstlich', 'cremig', 'deftig', 'herzhaft', 'süß', 'süss', 'würzig', 'frisch',
    'knusprig', 'saftig', 'fluffig', 'gesund', 'kalorienreich', 'kalorienarm', 'klassisch',
    'klassiker', 'traditionell', 'hausgemacht', 'selbstgemacht', 'günstig', 'preiswert',
    'beliebt', 'beste', 'original', 'ohne boden', 'backmischung',
    'delicious', 'tasty', 'yummy', 'creamy', 'crispy', 'crunchy', 'homemade', 'classic',
    'traditional', 'healthy', 'sweet', 'savory', 'savoury', 'spicy', 'fresh', 'rich', 'comfort food',
    'delicioso', 'rico', 'cremoso', 'casero', 'clásico', 'clasico', 'tradicional', 'saludable',
    // Generic meta words
    'rezept', 'rezepte', 'kochen', 'essen', 'gericht', 'gerichte', 'küche',
    'recipe', 'recipes', 'cooking', 'food', 'dish', 'meal', 'kitchen',
    'receta', 'recetas', 'cocina', 'comida', 'plato'
]);

const LOCALES: readonly TagLocale[] = ['de', 'en', 'es'];

export function resolveTagLocale(locale?: string | null): TagLocale {
    const normalized = (locale ?? '').toLowerCase().slice(0, 2);
    if (normalized === 'de' || normalized === 'en' || normalized === 'es') {
        return normalized;
    }
    return 'en';
}

export function cleanTagName(raw: string): string {
    return raw
        .trim()
        .replace(/^#+\s*/, '')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, MAX_TAG_LENGTH);
}

export const SAFE_AI_TAG_REGEX = /^[\p{L}\p{N} &'-]+$/u;

export function tagKey(tag: string): string {
    return cleanTagName(tag).toLowerCase();
}

/**
 * Validates that a custom tag is safe to include as data in AI prompts
 * (no commas, punctuation, quotes, or control characters).
 */
export function isSafeAiCustomTag(tag: string): boolean {
    const cleaned = cleanTagName(tag);
    return cleaned.length >= 2 && cleaned.length <= 30 && SAFE_AI_TAG_REGEX.test(cleaned);
}

// Lookup index: lowercased label/alias -> StandardTagDefinition
const standardLookup = new Map<string, StandardTagDefinition>();
const standardByLocale = new Map<TagLocale, Map<string, string>>();

for (const locale of LOCALES) {
    standardByLocale.set(locale, new Map());
}

for (const def of STANDARD_TAG_DEFINITIONS) {
    for (const locale of LOCALES) {
        const label = def.labels[locale];
        const key = tagKey(label);
        standardLookup.set(key, def);
        standardByLocale.get(locale)!.set(key, label);
    }
    for (const alias of def.aliases ?? []) {
        const key = tagKey(alias);
        if (!standardLookup.has(key)) {
            standardLookup.set(key, def);
        }
    }
}

export function getStandardTags(locale?: string | null): string[] {
    const resolved = resolveTagLocale(locale);
    return STANDARD_TAG_DEFINITIONS.map((def) => def.labels[resolved]);
}

export function getStandardTagGroups(locale?: string | null): Record<TagCategoryKey, string[]> {
    const resolved = resolveTagLocale(locale);
    const groups: Record<TagCategoryKey, string[]> = {
        category: [],
        cuisine: [],
        diet: [],
        occasion: []
    };
    for (const def of STANDARD_TAG_DEFINITIONS) {
        groups[def.category].push(def.labels[resolved]);
    }
    return groups;
}

/**
 * Checks whether a tag matches any curated standard tag label in any supported locale
 * (or in a specific locale when provided).
 */
export function isStandardTag(tag: string, locale?: string | null): boolean {
    const key = tagKey(tag);
    if (!key) return false;
    if (locale) {
        return standardByLocale.get(resolveTagLocale(locale))!.has(key);
    }
    for (const map of standardByLocale.values()) {
        if (map.has(key)) return true;
    }
    return false;
}

export function isDisallowedAutoTag(tag: string): boolean {
    const key = tagKey(tag);
    if (!key) return true;
    return DISALLOWED_AUTO_TAGS.has(key);
}

/**
 * Checks whether a tag matches any curated standard tag label or alias in any locale.
 */
export function matchesStandardTag(tag: string): boolean {
    const key = tagKey(tag);
    if (!key) return false;
    return standardLookup.has(key);
}

function buildLookupMap(values?: Iterable<string>): Map<string, string> {
    const map = new Map<string, string>();
    if (!values || typeof values === 'string') return map;
    for (const value of values) {
        if (typeof value !== 'string') continue;
        const cleaned = cleanTagName(value);
        const key = tagKey(cleaned);
        if (key && !map.has(key)) {
            map.set(key, cleaned);
        }
    }
    return map;
}

function capitalizeIfAllLower(value: string): string {
    if (!value) return value;
    if (value === value.toLowerCase() && value !== value.toUpperCase()) {
        return value.charAt(0).toUpperCase() + value.slice(1);
    }
    return value;
}

/**
 * Canonicalizes a single manual tag while preserving user freedom:
 * 1. Matches standard tag label in the target locale (exact casing)
 * 2. Matches existing DB tag (preserves established spelling)
 * 3. Capitalizes first letter only when user typed all-lowercase (prevents "pasta" vs "Pasta")
 */
export function canonicalizeTag(
    raw: string,
    options: { locale?: string | null; existingTags?: Iterable<string> } = {}
): string {
    const cleaned = cleanTagName(raw);
    const key = tagKey(cleaned);
    if (!key) return '';

    if (options.locale) {
        const localeStandard = standardByLocale.get(resolveTagLocale(options.locale))!.get(key);
        if (localeStandard) return localeStandard;
    } else {
        for (const map of standardByLocale.values()) {
            const match = map.get(key);
            if (match) return match;
        }
    }

    if (options.existingTags) {
        const existingMap = buildLookupMap(options.existingTags);
        const existingMatch = existingMap.get(key);
        if (existingMatch) return existingMatch;
    }

    return capitalizeIfAllLower(cleaned);
}

/**
 * Normalizes tags submitted manually by a user (form create/edit).
 * Deduplicates case-insensitively, canonicalizes against standard & existing tags,
 * and allows custom tags up to the configured limit.
 */
export function normalizeManualTags(
    rawTags: Iterable<string>,
    options: { locale?: string | null; existingTags?: Iterable<string>; limit?: number } = {}
): string[] {
    const limit = options.limit ?? MAX_RECIPE_TAGS;
    const existingMap = buildLookupMap(options.existingTags);
    const localeMap = options.locale ? standardByLocale.get(resolveTagLocale(options.locale))! : null;

    const seen = new Set<string>();
    const result: string[] = [];

    for (const raw of rawTags) {
        if (typeof raw !== 'string') continue;
        const cleaned = cleanTagName(raw);
        const key = tagKey(cleaned);
        if (!key || seen.has(key)) continue;

        let canonical = localeMap?.get(key);
        if (!canonical && !localeMap) {
            for (const map of standardByLocale.values()) {
                const match = map.get(key);
                if (match) {
                    canonical = match;
                    break;
                }
            }
        }
        if (!canonical) {
            canonical = existingMap.get(key) ?? capitalizeIfAllLower(cleaned);
        }

        const canonicalKey = tagKey(canonical);
        if (seen.has(canonicalKey)) continue;
        seen.add(key);
        seen.add(canonicalKey);
        result.push(canonical);

        if (result.length >= limit) break;
    }

    return result;
}

/**
 * Maps a raw AI/scraper tag onto the curated standard catalog (in the target locale)
 * or an established existing custom tag. Returns null if the tag should be discarded.
 */
export function resolveAutoTag(
    raw: string,
    options: {
        locale?: string | null;
        existingTags?: Iterable<string>;
        existingMap?: Map<string, string>;
        preserveTags?: Iterable<string>;
        preserveMap?: Map<string, string>;
    } = {}
): string | null {
    const cleaned = cleanTagName(raw);
    const key = tagKey(cleaned);
    if (!key || key.length < 2) return null;

    const locale = resolveTagLocale(options.locale);

    // 1. Keep explicitly preserved tags untouched (e.g. manual custom tags during AI edit)
    const preserveMap = options.preserveMap ?? buildLookupMap(options.preserveTags);
    const preserved = preserveMap.get(key);
    if (preserved) {
        return preserved;
    }

    // 2. Exact match or cross-locale synonym match against curated standard catalog
    const standardDef = standardLookup.get(key);
    if (standardDef) {
        return standardDef.labels[locale];
    }

    // 3. Reject known junk/redundant tags (difficulty, speed, filler adjectives)
    if (DISALLOWED_AUTO_TAGS.has(key)) {
        return null;
    }

    // 4. Match against established custom DB tags
    const existingMap = options.existingMap ?? buildLookupMap(options.existingTags);
    const existing = existingMap.get(key);
    if (existing) {
        return existing;
    }

    return null;
}

/**
 * Strict hybrid normalization for AI-generated and URL-scraped tags:
 * Only accepts tags that resolve to the curated standard catalog (via exact match
 * or synonym mapping) or to an established existing DB tag (or preserved recipe tag).
 */
export function normalizeAutoTags(
    rawTags: Iterable<string>,
    options: {
        locale?: string | null;
        existingTags?: Iterable<string>;
        preserveTags?: Iterable<string>;
        limit?: number;
    } = {}
): string[] {
    const limit = options.limit ?? MAX_AI_TAGS;
    const existingMap = buildLookupMap(options.existingTags);
    const preserveMap = buildLookupMap(options.preserveTags);

    const seen = new Set<string>();
    const result: string[] = [];

    for (const raw of rawTags) {
        if (typeof raw !== 'string') continue;
        const resolved = resolveAutoTag(raw, {
            locale: options.locale,
            existingMap,
            preserveMap
        });
        if (!resolved) continue;

        const key = tagKey(resolved);
        if (seen.has(key)) continue;
        seen.add(key);
        result.push(resolved);

        if (result.length >= limit) break;
    }

    return result;
}
