const MageClass = Object.freeze({
    FIREMAGE: "fire",
    ICEMAGE: "ice",
    MINDMAGE: "mind"
});

const EnemiesClass = Object.freeze({
    GOBLIN: "goblin",
    SKELETON: "skeleton",
    EVILMAGE: "evil-mage",
    GHOST: "ghost",
    BAT: "bat",
    DRAGON: "dragon"
});

const MAGE_CLASS_STATS = Object.freeze({
    [MageClass.FIREMAGE]: Object.freeze({
        health: 100,
        maxHealth: 100,
        mana: 100,
        maxMana: 100,
        attackPower: 15,
        spellPower: 15
    }),
    [MageClass.ICEMAGE]: Object.freeze({
        health: 120,
        maxHealth: 120,
        mana: 150,
        maxMana: 150,
        attackPower: 15,
        spellPower: 10
    }),
    [MageClass.MINDMAGE]: Object.freeze({
        health: 90,
        maxHealth: 90,
        mana: 120,
        maxMana: 120,
        attackPower: 5,
        spellPower: 20
    })
});

const ENEMY_STATS = Object.freeze({
    [EnemiesClass.GOBLIN]: Object.freeze({
        name: "Goblin",
        health: 150,
        attackPower: 8,
        spellPower: 0
    }),
    [EnemiesClass.SKELETON]: Object.freeze({
        name: "Skeleton",
        health: 175,
        attackPower: 6,
        spellPower: 0
    }),
    [EnemiesClass.EVILMAGE]: Object.freeze({
        name: "Evil Mage",
        health: 80,
        attackPower: 5,
        spellPower: 18
    }),
    [EnemiesClass.GHOST]: Object.freeze({
        name: "Ghost",
        health: 60,
        attackPower: 10,
        spellPower: 15
    }),
    [EnemiesClass.BAT]: Object.freeze({
        name: "Bat",
        health: 50,
        attackPower: 5,
        spellPower: 0
    }),
    [EnemiesClass.DRAGON]: Object.freeze({
        name: "Dragon",
        health: 450,
        attackPower: 10,
        spellPower: 15,
        critChance: 0
    })
});

const STARTER_SPELL_IDS = Object.freeze({
    [MageClass.FIREMAGE]: "fire-blast",
    [MageClass.ICEMAGE]: "ice-beam",
    [MageClass.MINDMAGE]: "magic-missile"
});

function isStarterCombatMove(move) {
    if (!move) return false;
    return move.id === "strike" ||
        move.id === "basic-attack" ||
        move.id === "basic-spell" ||
        Object.values(STARTER_SPELL_IDS).includes(move.id);
}

function createStarterSpell(mageClass) {
    const moveId = STARTER_SPELL_IDS[mageClass];
    const move = typeof SCROLL_MOVE_POOL !== "undefined"
        ? SCROLL_MOVE_POOL.find((candidate) => candidate.id === moveId)
        : null;
    if (!move) {
        throw new RangeError(`Missing starting spell for mage class: ${mageClass}`);
    }
    return { ...move };
}

function createStarterAttack() {
    const move = typeof SCROLL_MOVE_POOL !== "undefined"
        ? SCROLL_MOVE_POOL.find((candidate) => candidate.id === "strike")
        : null;
    if (!move) {
        throw new RangeError("Missing starting attack");
    }
    return { ...move };
}

const DEFENSE_SCALING = 25;

function getDefenseDamageMultiplier(defense) {
    const value = Math.max(0, Number(defense) || 0);
    if (value <= 0) return 1;
    return 1 - value / (value + DEFENSE_SCALING);
}

function getDefenseReductionPercent(defense) {
    const value = Math.max(0, Number(defense) || 0);
    if (value <= 0) return 0;
    return Math.round((value / (value + DEFENSE_SCALING)) * 100);
}

class Entity {
    constructor({
        name,
        health,
        mana,
        attackPower,
        meleePower = 0,
        spellPower,
        magicPower = 0,
        xpos = 0,
        ypos = 0,
        radius = 15,
        speed = 3,
        critChance = 10,
        defense = 0
    }) {
        this.name = name;
        this.xpos = xpos;
        this.ypos = ypos;
        this.radius = radius;
        this.speed = speed;
        this.health = health;
        this.maxHealth = health;
        if (mana !== undefined) {
            this.mana = mana;
            this.maxMana = mana;
        }
        this.attackPower = attackPower;
        this.meleePower = meleePower;
        this.spellPower = spellPower;
        this.magicPower = magicPower;
        this.critChance = critChance;
        this.defense = defense;
    }

    move(dx, dy, level, otherEntities = []) {
        moveEntity(this, dx, dy, level, "xpos", "ypos", otherEntities);
    }

    get isAlive() {
        return this.health > 0;
    }

    attack(target, power = this.attackPower + this.meleePower, context = {}) {
        return target.takeDamage(power, context);
    }

    takeDamage(amount) {
        const damage = Math.max(0, Number(amount) || 0);
        this.health = Math.max(0, this.health - damage);
        return this.health;
    }

    heal(amount) {
        this.health = Math.min(this.maxHealth, this.health + amount);
        return this.health;
    }

    updateStats() {
        const melee = inventory.get(Melee);
        const magic = inventory.get(Magic);
        const armor = inventory.get(Armor);

        this.meleePower = melee ? melee.getDamage() : 0;
        this.magicPower = magic ? magic.getDamage() : 0;
        this.defense = armor ? armor.getDefense() : 0;
    }
}

class Player extends Entity {
    constructor(mageClass, name = "Mage", xpos = 0, ypos = 0) {
        const stats = MAGE_CLASS_STATS[mageClass];
        if (!stats) {
            throw new RangeError(`Unknown mage class`);
        }

        super({ name, ...stats, xpos, ypos });
        this.baseMaxHealth = stats.maxHealth;
        this.collisionWidth = this.radius * 2 + 8;
        this.collisionHeight = this.radius * 2;
        this.gold = 0;
        this.keys = 0;
        this.healthPotion = 0;
        this.manaPotion = 0;
        this.mageClass = mageClass;
        this.frostWard = false;
        this.iceShield = false;
        this.focusCrit = false;
        this.combatPowerBoost = 0;
        this.counterStance = false;
        this.chargedAttack = null;
        this.lastCombatMoveId = null;
        this.perfectedStrikeStreak = 0;
        this.scorchplateTriggered = false;
        this.delayedSpell = null;
        this.learnedMoves = [
            createStarterSpell(mageClass),
            createStarterAttack()
        ];
    }

    learnCombatMove(move) {
        if (!move || !move.id) return false;
        if (this.learnedMoves.some((knownMove) => knownMove.id === move.id)) {
            return true;
        }
        const categoryMoves = this.learnedMoves.filter(
            (knownMove) => knownMove.category === move.category
        );
        if (categoryMoves.length >= 3) {
            const moveToReplace = categoryMoves.find(
                (knownMove) => !isStarterCombatMove(knownMove)
            ) || categoryMoves[0];
            const index = this.learnedMoves.indexOf(moveToReplace);
            this.learnedMoves[index] = { ...move };
            return true;
        }
        this.learnedMoves.push({ ...move });
        return true;
    }

    heal(amount) {
        const adjusted = this.mageClass === MageClass.ICEMAGE
            ? amount * 1.25
            : amount;
        return super.heal(adjusted);
    }

    restoreMana(amount) {
        if (!Number.isFinite(this.mana)) return 0;
        const adjusted = this.mageClass === MageClass.ICEMAGE
            ? amount * 1.25
            : amount;
        const previousMana = this.mana;
        this.mana = Math.min(this.maxMana, this.mana + adjusted);
        return this.mana - previousMana;
    }

    updateStats() {
        const melee = inventory.get(Melee);
        const magic = inventory.get(Magic);
        const armor = inventory.get(Armor);

        this.meleePower = melee ? melee.getDamage() : 0;
        this.magicPower = magic ? magic.getDamage() : 0;
        this.defense = armor ? armor.getDefense() : 0;

        let maxHealth = this.baseMaxHealth || this.maxHealth;
        if (magic?.maxHealthMultiplier) {
            maxHealth *= magic.maxHealthMultiplier;
        }
        if (armor?.maxHealthMultiplier) {
            maxHealth *= armor.maxHealthMultiplier;
        }
        this.maxHealth = Math.max(1, Math.round(maxHealth));
        if (this.health > this.maxHealth) {
            this.health = this.maxHealth;
        }
    }

    getBaseSpellPower() {
        let total = this.spellPower + this.magicPower;
        const magic = inventory.get(Magic);
        if (magic?.spellPowerMultiplier) {
            total *= magic.spellPowerMultiplier;
        }
        return Math.round(total);
    }

    getAttackPower() {
        const melee = inventory.get(Melee);
        if (melee?.usesSpellPower) {
            return this.getBaseSpellPower();
        }
        return this.attackPower + this.meleePower;
    }

    getSpellPower() {
        const magic = inventory.get(Magic);
        if (magic?.usesAttackPower) {
            return this.attackPower + this.meleePower;
        }
        return this.getBaseSpellPower();
    }

    getDefenseReductionPercent() {
        return getDefenseReductionPercent(this.defense);
    }

    getCritChance(move = null) {
        let chance = this.critChance;
        if (this.mageClass === MageClass.MINDMAGE) chance += 20;
        const armor = inventory.get(Armor);
        if (armor?.critChanceBonus) {
            chance += armor.critChanceBonus;
        }
        if (move?.critChanceMultiplier) {
            chance *= move.critChanceMultiplier;
        }
        return Math.min(100, chance);
    }

    takeDamage(amount, context = {}) {
        if (this.frostWard) {
            this.frostWard = false;
            return this.health;
        }

        let finalDamage = Math.max(0, Number(amount) || 0);
        finalDamage *= getDefenseDamageMultiplier(this.defense);
        const armor = inventory.get(Armor);
        if (armor && typeof armor.getDamageTakenMultiplier === "function") {
            finalDamage *= armor.getDamageTakenMultiplier(context);
        }
        if (finalDamage > 0) {
            finalDamage = Math.max(1, Math.round(finalDamage));
        }

        const previousHealth = this.health;
        const result = super.takeDamage(finalDamage);

        if (this.health < previousHealth && typeof millis === "function") {
            this.hurtStartTime = millis();
        }

        return result;
    }
}

class Enemy extends Entity {
    constructor(enemyClass, xpos = 0, ypos = 0) {
        const stats = ENEMY_STATS[enemyClass];
        if (!stats) {
            throw new RangeError(`Unknown enemy class`);
        }

        super({ ...stats, xpos, ypos });
        this.enemyClass = enemyClass;
        this.skipMoves = 0;
        this.skipNextTurn = false;
        this.burnTurns = 0;
        this.burnDamage = 0;
        this.igniteTurns = 0;
        this.freezeTurns = 0;
        this.frostbiteActive = false;
        this.brandActive = false;
        this.brandDamage = 0;
        this.brandIgnites = false;
        this.markActive = false;
        this.markDamage = 0;
        this.coldFrontTurns = 0;
        this.psychicTurns = 0;
        this.poisonTurns = 0;
        this.poisonDamage = 0;
        this.restTurns = 0;
        this.attackType = "physical";
        this.nextAttackType = enemyClass === EnemiesClass.DRAGON
            ? "physical"
            : null;
        this.dropsSpawned = false;
    }

    takeDamage(amount, context = {}) {
        const wasAlive = this.isAlive;
        const result = super.takeDamage(amount);
        if (wasAlive && !this.isAlive) {
            if (!this.dropsSpawned) {
                this.dropsSpawned = true;
                if (typeof spawnEnemyDrop === "function") {
                    spawnEnemyDrop(this);
                }
            }
            if (typeof handleEnemyDefeated === "function") {
                handleEnemyDefeated(this, context);
            }
        }
        return result;
    }
}
