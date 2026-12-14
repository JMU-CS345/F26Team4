class Item {
    constructor(name, itemType, description) {
        this.name = name;
        this.itemType = itemType;
        this.description = description;
    }

    drop(xPos, yPos) {
        return spawnWorldDrop(new DroppedItem("item", xPos, yPos, 0, this, true));
    }

    getName() {
        return this.name;
    }

    getDescription() {
        return this.description;
    }
}

class Weapon extends Item {
    constructor(name, itemType, description, damage, sprite = null, options = {}) {
        super(name, itemType, description);
        this.damage = damage;
        this.sprite = sprite;
        this.spriteSheet = "weapons";
        this.spriteSize = 16;
        Object.assign(this, options);
    }

    getDamage() {
        return this.damage;
    }
}

class Melee extends Weapon {
    constructor(name, description, damage, sprite = null, options = {}) {
        super(name, Melee, description, damage, sprite, options);
    }
}

class Magic extends Weapon {
    constructor(name, description, damage, sprite = null, options = {}) {
        super(name, Magic, description, damage, sprite, options);
    }
}

class Armor extends Item {
    constructor(name, description, defense, sprite = null, options = {}) {
        super(name, Armor, description);
        this.defense = defense;
        this.sprite = sprite;
        this.spriteSheet = "armor";
        this.spriteSize = 16;
        Object.assign(this, options);
    }

    getDefense() {
        return this.defense;
    }

    getDamageTakenMultiplier(context = {}) {
        let multiplier = 1;
        if (
            this.attackDamageReduction &&
            context.sourceType === "attack"
        ) {
            multiplier *= 1 - this.attackDamageReduction;
        }
        if (
            this.spellDamageReduction &&
            context.sourceType === "spell"
        ) {
            multiplier *= 1 - this.spellDamageReduction;
        }
        if (
            this.debuffedEnemyDamageReduction &&
            enemyHasAnyDebuff(context.attacker)
        ) {
            multiplier *= 1 - this.debuffedEnemyDamageReduction;
        }
        return multiplier;
    }
}

class Perk extends Item {
    constructor(name, description) {
        super(name, Perk, description);
    }
}

function enemyHasAnyDebuff(enemy) {
    if (!enemy) return false;
    return Boolean(
        enemy.igniteTurns > 0 ||
        enemy.burnTurns > 0 ||
        enemy.freezeTurns > 0 ||
        enemy.frostbiteActive ||
        enemy.brandActive ||
        enemy.markActive ||
        enemy.coldFrontTurns > 0 ||
        enemy.psychicTurns > 0 ||
        enemy.poisonTurns > 0 ||
        enemy.skipMoves > 0 ||
        enemy.skipNextTurn
    );
}

const BASIC_WEAPON_SPRITES = Object.freeze({
    sword: Object.freeze({ x: 32, y: 112 }),
    staff: Object.freeze({ x: 16, y: 48 })
});

const BASIC_ARMOR_SPRITE = Object.freeze({ x: 0, y: 16 });

const WEAPON_SPRITES = Object.freeze({
    sword: BASIC_WEAPON_SPRITES.sword,
    staff: BASIC_WEAPON_SPRITES.staff,
    fireStaff: BASIC_WEAPON_SPRITES.staff,
    iceStaff: BASIC_WEAPON_SPRITES.staff,
    mindStaff: BASIC_WEAPON_SPRITES.staff,
    soulOrb: BASIC_WEAPON_SPRITES.staff,
    staffOfOverflow: BASIC_WEAPON_SPRITES.staff,
    glassScepter: BASIC_WEAPON_SPRITES.staff,
    arcaneFist: BASIC_WEAPON_SPRITES.staff,
    heavyWand: BASIC_WEAPON_SPRITES.staff,
    tomeOfBloodBending: BASIC_WEAPON_SPRITES.staff,
    vampiricKnife: BASIC_WEAPON_SPRITES.sword,
    unquenchableBlade: BASIC_WEAPON_SPRITES.sword,
    poisonShiv: BASIC_WEAPON_SPRITES.sword,
    floatingDagger: BASIC_WEAPON_SPRITES.sword,
    eternalIcicle: BASIC_WEAPON_SPRITES.sword
});

const ARMOR_SPRITES = Object.freeze({
    fireRobes: BASIC_ARMOR_SPRITE,
    iceRobes: BASIC_ARMOR_SPRITE,
    mindRobes: BASIC_ARMOR_SPRITE,
    thornmail: BASIC_ARMOR_SPRITE,
    arcaneTunic: BASIC_ARMOR_SPRITE,
    ironcladVest: BASIC_ARMOR_SPRITE,
    wardingChainmail: BASIC_ARMOR_SPRITE,
    oppressorsOvercoat: BASIC_ARMOR_SPRITE,
    alchemistsGarbs: BASIC_ARMOR_SPRITE,
    roguesCloak: BASIC_ARMOR_SPRITE,
    permafrostArmor: BASIC_ARMOR_SPRITE,
    scorchplate: BASIC_ARMOR_SPRITE,
    plaguePlatedArmor: BASIC_ARMOR_SPRITE
});

function createBasicSword() {
    return new Melee(
        "Copper Shortsword",
        "A plain copper shortsword.",
        10,
        WEAPON_SPRITES.sword,
        { id: "basic-sword" }
    );
}

function createBasicStaff() {
    return new Magic(
        "Basic Staff",
        "A simple wooden staff.",
        8,
        WEAPON_SPRITES.staff,
        { id: "basic-staff" }
    );
}

function createElementalStaff(mageClass, name, sprite) {
    return new Magic(
        name,
        `Spells of ${mageClass} deal +10 damage.`,
        8,
        sprite,
        {
            id: `${mageClass}-staff`,
            bonusDamageByType: { [mageClass]: 10 }
        }
    );
}

class SoulOrb extends Magic {
    constructor() {
        super(
            "Soul Orb",
            "Gains +1 spell power for each enemy defeated (max +10).",
            0,
            WEAPON_SPRITES.soulOrb,
            {
                id: "soul-orb",
                spellKillsBonus: 1,
                spellKillsBonusCap: 10
            }
        );
        this.kills = 0;
    }

    getDamage() {
        return this.damage + Math.min(
            this.kills || 0,
            this.spellKillsBonusCap || 10
        );
    }
}

function createFireStaff() {
    return createElementalStaff("fire", "Fire Staff", WEAPON_SPRITES.fireStaff);
}

function createIceStaff() {
    return createElementalStaff("ice", "Ice Staff", WEAPON_SPRITES.iceStaff);
}

function createMindStaff() {
    return createElementalStaff("mind", "Mind Staff", WEAPON_SPRITES.mindStaff);
}

function createSoulOrb() {
    return new SoulOrb();
}

function createStaffOfOverflow() {
    return new Magic(
        "Staff of Overflow",
        "Spell costs are 25% higher, but spell damage is 20% higher.",
        8,
        WEAPON_SPRITES.staffOfOverflow,
        {
            id: "staff-of-overflow",
            spellCostMultiplier: 1.25,
            spellDamageMultiplier: 1.2
        }
    );
}

function createGlassScepter() {
    return new Magic(
        "Glass Scepter",
        "Max health is 25% lower, but spell power is 25% higher.",
        8,
        WEAPON_SPRITES.glassScepter,
        {
            id: "glass-scepter",
            maxHealthMultiplier: 0.75,
            spellPowerMultiplier: 1.25
        }
    );
}

function createArcaneFist() {
    return new Magic(
        "Arcane Fist",
        "Spells use attack power instead of spell power.",
        0,
        WEAPON_SPRITES.arcaneFist,
        {
            id: "arcane-fist",
            usesAttackPower: true
        }
    );
}

function createHeavyWand() {
    return new Magic(
        "Heavy Wand",
        "Damaging spells deal +20 damage but resolve after the enemy's turn.",
        8,
        WEAPON_SPRITES.heavyWand,
        {
            id: "heavy-wand",
            heavyWand: true,
            heavyWandBonus: 20
        }
    );
}

function createTomeOfBloodBending() {
    return new Magic(
        "Tome of Blood Bending",
        "Killing an enemy with a spell heals you for 5 HP.",
        6,
        WEAPON_SPRITES.tomeOfBloodBending,
        {
            id: "tome-of-blood-bending",
            spellKillHeal: 5
        }
    );
}

function createVampiricKnife() {
    return new Melee(
        "Vampiric Knife",
        "Killing an enemy with an attack heals you for 5 HP.",
        10,
        WEAPON_SPRITES.vampiricKnife,
        {
            id: "vampiric-knife",
            attackKillHeal: 5
        }
    );
}

function createUnquenchableBlade() {
    return new Melee(
        "Unquenchable Blade",
        "Attacks have a 50% chance to ignite the target.",
        10,
        WEAPON_SPRITES.unquenchableBlade,
        {
            id: "unquenchable-blade",
            igniteChanceOnAttack: 0.5
        }
    );
}

function createPoisonShiv() {
    return new Melee(
        "Poison Shiv",
        "Attacks have a 50% chance to poison for 10 damage over 3 turns.",
        10,
        WEAPON_SPRITES.poisonShiv,
        {
            id: "poison-shiv",
            poisonChanceOnAttack: 0.5,
            poisonDamage: 10,
            poisonTurns: 3
        }
    );
}

function createFloatingDagger() {
    return new Melee(
        "Floating Dagger",
        "Attacks use spell power instead of attack power.",
        0,
        WEAPON_SPRITES.floatingDagger,
        {
            id: "floating-dagger",
            usesSpellPower: true
        }
    );
}

function createEternalIcicle() {
    return new Melee(
        "Eternal Icicle",
        "Attacks have a 20% chance to freeze; +20 damage to frozen enemies.",
        10,
        WEAPON_SPRITES.eternalIcicle,
        {
            id: "eternal-icicle",
            freezeChanceOnAttack: 0.2,
            frozenTargetBonusDamage: 20
        }
    );
}

function createElementalRobes(mageClass, name, sprite) {
    return new Armor(
        name,
        `Spells of ${mageClass} deal +10 damage.`,
        4,
        sprite,
        {
            id: `${mageClass}-robes`,
            bonusDamageByType: { [mageClass]: 10 }
        }
    );
}

function createFireMageRobes() {
    return createElementalRobes("fire", "Fire Mage Robes", ARMOR_SPRITES.fireRobes);
}

function createIceMageRobes() {
    return createElementalRobes("ice", "Ice Mage Robes", ARMOR_SPRITES.iceRobes);
}

function createMindMageRobes() {
    return createElementalRobes("mind", "Mind Mage Robes", ARMOR_SPRITES.mindRobes);
}

function createThornmail() {
    return new Armor(
        "Thornmail",
        "When hit by an attack or spell, deal 10 damage to the attacker.",
        8,
        ARMOR_SPRITES.thornmail,
        { id: "thornmail", reflectDamageOnHit: 10 }
    );
}

function createArcaneTunic() {
    return new Armor(
        "Arcane Tunic",
        "Mana costs are reduced by 20%.",
        5,
        ARMOR_SPRITES.arcaneTunic,
        { id: "arcane-tunic", manaCostMultiplier: 0.8 }
    );
}

function createIroncladVest() {
    return new Armor(
        "Ironclad Vest",
        "Damage from attacks is reduced by 15%.",
        10,
        ARMOR_SPRITES.ironcladVest,
        { id: "ironclad-vest", attackDamageReduction: 0.15 }
    );
}

function createWardingChainmail() {
    return new Armor(
        "Warding Chainmail",
        "Damage from spells is reduced by 25%.",
        9,
        ARMOR_SPRITES.wardingChainmail,
        { id: "warding-chainmail", spellDamageReduction: 0.25 }
    );
}

function createOppressorsOvercoat() {
    return new Armor(
        "Oppressor's Overcoat",
        "Damage from debuffed enemies is reduced by 20%.",
        7,
        ARMOR_SPRITES.oppressorsOvercoat,
        {
            id: "oppressors-overcoat",
            debuffedEnemyDamageReduction: 0.2
        }
    );
}

function createAlchemistsGarbs() {
    return new Armor(
        "Alchemist's Garbs",
        "Potion effects are increased by 25%.",
        4,
        ARMOR_SPRITES.alchemistsGarbs,
        {
            id: "alchemists-garbs",
            potionEffectMultiplier: 1.25
        }
    );
}

function createRoguesCloak() {
    return new Armor(
        "Rogue's Cloak",
        "Critical hit chance is increased by 15%.",
        4,
        ARMOR_SPRITES.roguesCloak,
        { id: "rogues-cloak", critChanceBonus: 15 }
    );
}

function createPermafrostArmor() {
    return new Armor(
        "Permafrost Armor",
        "When hit by an attack or spell, 20% chance to freeze the attacker.",
        8,
        ARMOR_SPRITES.permafrostArmor,
        {
            id: "permafrost-armor",
            freezeAttackerChance: 0.2
        }
    );
}

function createScorchplate() {
    return new Armor(
        "Scorchplate",
        "The first attack hit each combat ignites the attacker.",
        9,
        ARMOR_SPRITES.scorchplate,
        { id: "scorchplate", scorchplate: true }
    );
}

function createPlaguePlatedArmor() {
    return new Armor(
        "Plague Plated Armor",
        "When hit by an attack, 50% chance to poison the attacker.",
        8,
        ARMOR_SPRITES.plaguePlatedArmor,
        {
            id: "plague-plated-armor",
            poisonAttackerChance: 0.5,
            poisonDamage: 10,
            poisonTurns: 3
        }
    );
}

const MELEE_ITEM_POOL = Object.freeze([
    createBasicSword,
    createVampiricKnife,
    createUnquenchableBlade,
    createPoisonShiv,
    createFloatingDagger,
    createEternalIcicle
]);

const MAGIC_ITEM_POOL = Object.freeze([
    createBasicStaff,
    createFireStaff,
    createIceStaff,
    createMindStaff,
    createSoulOrb,
    createStaffOfOverflow,
    createGlassScepter,
    createArcaneFist,
    createHeavyWand,
    createTomeOfBloodBending
]);

const ARMOR_ITEM_POOL = Object.freeze([
    createFireMageRobes,
    createIceMageRobes,
    createMindMageRobes,
    createThornmail,
    createArcaneTunic,
    createIroncladVest,
    createWardingChainmail,
    createOppressorsOvercoat,
    createAlchemistsGarbs,
    createRoguesCloak,
    createPermafrostArmor,
    createScorchplate,
    createPlaguePlatedArmor
]);

const WEAPON_LOOT_POOL = Object.freeze([
    ...MELEE_ITEM_POOL,
    ...MAGIC_ITEM_POOL
]);

const CHEST_LOOT_CATEGORIES = Object.freeze(["melee", "magic", "armor"]);

function shuffleChestLootCategories() {
    const categories = [...CHEST_LOOT_CATEGORIES];
    for (let index = categories.length - 1; index > 0; index -= 1) {
        const swapIndex = Math.floor(Math.random() * (index + 1));
        [categories[index], categories[swapIndex]] =
            [categories[swapIndex], categories[index]];
    }
    return categories;
}

function rollItemFromPool(pool) {
    const createItem = pool[Math.floor(Math.random() * pool.length)];
    return createItem();
}

function rollMeleeLoot() {
    return rollItemFromPool(MELEE_ITEM_POOL);
}

function rollMagicLoot() {
    return rollItemFromPool(MAGIC_ITEM_POOL);
}

function rollArmorLoot() {
    return rollItemFromPool(ARMOR_ITEM_POOL);
}

function rollWeaponLoot() {
    return rollItemFromPool(WEAPON_LOOT_POOL);
}

function rollChestLoot(category) {
    if (category === "melee") return rollMeleeLoot();
    if (category === "magic") return rollMagicLoot();
    if (category === "armor") return rollArmorLoot();
    return rollWeaponLoot();
}

const SCROLL_MOVE_POOL = Object.freeze([
    {
        id: "strike",
        name: "Strike",
        category: "attack",
        damage: 25,
        effect: ""
    },
    {
        id: "charge-strike",
        name: "Charge Strike",
        category: "attack",
        damage: 95,
        effect: "Charges this turn and hits the target next turn."
    },
    {
        id: "mark",
        name: "Mark",
        category: "attack",
        damage: 15,
        effect: "Next magic attack detonates the mark for 30 extra damage."
    },
    {
        id: "counter",
        name: "Counter",
        category: "attack",
        damage: 0,
        effect: "Reduce the next hit by 50%. If reduced, deal 40 to the attacker."
    },
    {
        id: "siphon-strike",
        name: "Siphon Strike",
        category: "attack",
        damage: 15,
        effect: "Restores 25 mana."
    },
    {
        id: "perfected-strike",
        name: "Perfected Strike",
        category: "attack",
        damage: 15,
        effect: "+25 damage per consecutive use."
    },
    {
        id: "precise-slash",
        name: "Precise Slash",
        category: "attack",
        damage: 25,
        critChanceMultiplier: 2,
        effect: "Double crit chance."
    },
    {
        id: "fire-blast",
        name: "Fire Blast",
        category: "spell",
        mageClass: "fire",
        manaCost: 20,
        damage: 25,
        igniteBonus: true,
        effect: "Ignited bonus: +30 damage."
    },
    {
        id: "singe",
        name: "Singe",
        category: "spell",
        mageClass: "fire",
        manaCost: 30,
        damage: 0,
        igniteBonus: true,
        effect: "Burn 25/turn for 3 turns. Ignited bonus: ablaze 35/turn for 4 turns."
    },
    {
        id: "self-immolate",
        name: "Self Immolate",
        category: "spell",
        mageClass: "fire",
        manaCost: 30,
        damage: 75,
        igniteBonus: true,
        effect: "Deals 10 damage to yourself. Ignited bonus: no self damage."
    },
    {
        id: "burn-incense",
        name: "Burn Incense",
        category: "spell",
        mageClass: "fire",
        manaCost: 40,
        damage: 0,
        igniteBonus: true,
        effect: "Raise attack and spell power by 25%. Ignited bonus: heal 5 and restore 20 mana."
    },
    {
        id: "incinerate",
        name: "Incinerate",
        category: "spell",
        mageClass: "fire",
        manaCost: 30,
        damage: 45,
        igniteBonus: true,
        effect: "Ignited bonus: execute below 20% HP."
    },
    {
        id: "brand",
        name: "Brand",
        category: "spell",
        mageClass: "fire",
        manaCost: 20,
        damage: 15,
        igniteBonus: true,
        effect: "Next hit detonates brand for 50 damage. Ignited bonus: detonation ignites."
    },
    {
        id: "ice-beam",
        name: "Ice Beam",
        category: "spell",
        mageClass: "ice",
        manaCost: 10,
        damage: 35,
        effect: ""
    },
    {
        id: "cold-front",
        name: "Cold Front",
        category: "spell",
        mageClass: "ice",
        manaCost: 20,
        damage: 0,
        effect: "Target deals 30% less damage for 4 turns."
    },
    {
        id: "cold-snap",
        name: "Cold Snap",
        category: "spell",
        mageClass: "ice",
        manaCost: 30,
        damage: 25,
        effect: "+40 damage if your last move was not damaging."
    },
    {
        id: "frostbite",
        name: "Frostbite",
        category: "spell",
        mageClass: "ice",
        manaCost: 20,
        damage: 0,
        effect: "Deals 15 damage each turn indefinitely. +15 when frozen."
    },
    {
        id: "ice-shield",
        name: "Ice Shield",
        category: "spell",
        mageClass: "ice",
        manaCost: 30,
        damage: 0,
        requiresTarget: false,
        effect: "Block the next hit, take 4 damage, and deal 30 to attacker."
    },
    {
        id: "avalanche",
        name: "Avalanche",
        category: "spell",
        mageClass: "ice",
        manaCost: 40,
        damage: 45,
        effect: "+10 damage for each turn past turn 3."
    },
    {
        id: "icebreaker",
        name: "Icebreaker",
        category: "spell",
        mageClass: "ice",
        manaCost: 20,
        damage: 35,
        effect: "+30 damage if the target is frozen."
    },
    {
        id: "winters-grasp",
        name: "Winter's Grasp",
        category: "spell",
        mageClass: "ice",
        manaCost: 30,
        damage: 25,
        effect: "+30 damage per debuff on the target."
    },
    {
        id: "magic-missile",
        name: "Magic Missile",
        category: "spell",
        mageClass: "mind",
        manaCost: 20,
        damage: 45,
        effect: ""
    },
    {
        id: "precise-bolt",
        name: "Precise Bolt",
        category: "spell",
        mageClass: "mind",
        manaCost: 30,
        damage: 55,
        critChanceMultiplier: 2,
        effect: "Double crit chance."
    },
    {
        id: "focus-energy",
        name: "Focus Energy",
        category: "spell",
        mageClass: "mind",
        manaCost: 10,
        damage: 0,
        requiresTarget: false,
        effect: "Your next attack or spell is a guaranteed crit."
    },
    {
        id: "mana-rend",
        name: "Mana Rend",
        category: "spell",
        mageClass: "mind",
        manaCost: 0,
        manaCostPercent: 0.5,
        damage: 35,
        effect: "Costs 50% current mana and adds it to damage before reductions."
    },
    {
        id: "mindful-strike",
        name: "Mindful Strike",
        category: "spell",
        mageClass: "mind",
        manaCost: 0,
        damage: 35,
        effect: ""
    },
    {
        id: "psychic-attack",
        name: "Psychic Attack",
        category: "spell",
        mageClass: "mind",
        manaCost: 20,
        damage: 0,
        effect: "Target deals 25% less and takes 25% more for 3 turns."
    },
    {
        id: "unleash",
        name: "Unleash",
        category: "spell",
        mageClass: "mind",
        manaCost: 70,
        damage: 85,
        effect: ""
    }
]);

function rollScrollMoves(knownMoves = [], mageClass = null, count = 3) {
    const availableMoves = SCROLL_MOVE_POOL.filter((move) =>
        !knownMoves.some((knownMove) => knownMove.id === move.id)
    );
    const choices = [];
    while (choices.length < count && availableMoves.length > 0) {
        const index = Math.floor(Math.random() * availableMoves.length);
        choices.push(availableMoves.splice(index, 1)[0]);
    }
    return choices.map((move) => ({ ...move }));
}

function getCombatMoveColor(move, fallbackMageClass = null) {
    if (!move) return [255, 255, 255];
    if (move.category === "attack") return [255, 255, 255];
    const moveType = move.mageClass ||
        (move.id === "basic-spell" ? fallbackMageClass : null);
    if (moveType === "fire") return [255, 145, 80];
    if (moveType === "ice") return [120, 215, 255];
    if (moveType === "mind") return [200, 130, 255];
    return [255, 255, 255];
}

function rollScrollMove(knownMoves = [], mageClass = null) {
    return rollScrollMoves(knownMoves, mageClass, 1)[0] || null;
}

class Scroll extends Item {
    constructor(moveOrMoves) {
        const candidates = Array.isArray(moveOrMoves) ? moveOrMoves : [moveOrMoves];
        const moves = candidates
            .filter((move) =>
                move && move.id && move.name && move.category &&
                typeof move.effect === "string"
            )
            .map((move) => ({ ...move }));
        if (moves.length === 0) {
            throw new TypeError("Scroll requires at least one combat move");
        }
        super("Scroll of Knowledge", Scroll, "Choose one move to learn.");
        this.moves = moves;
        this.sprite = { x: 0, y: 0 };
        this.spriteSheet = "scroll";
        this.spriteSize = 16;
    }
}