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
    constructor(name, itemType, description, damage, sprite = null) {
        super(name, itemType, description);
        this.damage = damage;
        this.sprite = sprite;
        this.spriteSheet = "weapons";
        this.spriteSize = 16;
    }

    getDamage() {
        return this.damage;
    }
}

class Melee extends Weapon {
    constructor(name, description, damage, sprite = null) {
        super(name, Melee, description, damage, sprite);
    }
}

class Magic extends Weapon {
    constructor(name, description, damage, sprite = null) {
        super(name, Magic, description, damage, sprite);
    }
}

class Armor extends Item {
    constructor(name, description, defense) {
        super(name, Armor, description);
        this.defense = defense;
    }

    getDefense() {
        return this.defense;
    }
}

class Perk extends Item {
    constructor(name, description) {
        super(name, Perk, description);
    }
}

const BASIC_WEAPON_SPRITES = Object.freeze({
    sword: Object.freeze({ x: 32, y: 112 }),
    staff: Object.freeze({ x: 16, y: 48 })
});

function createBasicSword() {
    return new Melee(
        "Copper Shortsword",
        "A plain copper shortsword.",
        10,
        BASIC_WEAPON_SPRITES.sword
    );
}

function createBasicStaff() {
    return new Magic(
        "Basic Staff",
        "A simple wooden staff.",
        8,
        BASIC_WEAPON_SPRITES.staff
    );
}

const WEAPON_LOOT_POOL = Object.freeze([createBasicSword, createBasicStaff]);

function rollWeaponLoot() {
    const createWeapon = WEAPON_LOOT_POOL[
        Math.floor(Math.random() * WEAPON_LOOT_POOL.length)
    ];
    return createWeapon();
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
        effect: "Block the next hit, take 10 damage, and deal 30 to attacker."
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