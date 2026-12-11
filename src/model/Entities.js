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
    BAT: "bat"
});

const MAGE_CLASS_STATS = Object.freeze({
    [MageClass.FIREMAGE]: Object.freeze({
        health: 100,
        maxHealth: 100,
        mana: 100,
        maxMana: 100,
        attackPower: 100,
        spellPower: 15
    }),
    [MageClass.ICEMAGE]: Object.freeze({
        health: 120,
        maxHealth: 120,
        mana: 150,
        maxMana: 150,
        attackPower: 80,
        spellPower: 10
    }),
    [MageClass.MINDMAGE]: Object.freeze({
        health: 90,
        maxHealth: 90,
        mana: 120,
        maxMana: 120,
        attackPower: 70,
        spellPower: 18
    })
});

const ENEMY_STATS = Object.freeze({
    [EnemiesClass.GOBLIN]: Object.freeze({
        name: "Goblin",
        health: 50,
        attackPower: 8,
        spellPower: 0
    }),
    [EnemiesClass.SKELETON]: Object.freeze({
    name: "Skeleton",
    health: 75,
    attackPower: 3,
    spellPower: 0,
    attackType: "ranged",
    attackRange: 240
    }),
    [EnemiesClass.EVILMAGE]: Object.freeze({
        name: "Evil Mage",
        health: 80,
        attackPower: 8,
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
        health: 12,
        attackPower: 2,
        spellPower: 0
    })
});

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
        critChance = 20,
        attackType = "melee",
        attackRange,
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
        this.attackType = attackType;
        this.attackRange = attackRange;
        this.defense = defense;
    }

    move(dx, dy, level, otherEntities = []) {
        moveEntity(this, dx, dy, level, "xpos", "ypos", otherEntities);
    }

    get isAlive() {
        return this.health > 0;
    }

    attack(target, power = this.attackPower + this.meleePower) {
        return target.takeDamage(power);
    }

    takeDamage(amount) {
        this.health = Math.max(0, this.health - (amount - amount * this.defense / 100));
        return this.health;
    }

    heal(amount) {
        this.health = Math.min(this.maxHealth, this.health + amount);
        return this.health;
    }

    updateStats() {
        let slot = inventory.get(Melee);
        if (slot != null) {
            this.meleePower = slot.getDamage();
        }
        slot = inventory.get(Magic);
        if (slot != null) {
            this.magicPower = slot.getDamage();
        }
        slot = inventory.get(Armor);
        if (slot != null) {
            this.defense = slot.getDefense;
        }
    }
}

class Player extends Entity {
    constructor(mageClass, name = "Mage", xpos = 0, ypos = 0) {
        const stats = MAGE_CLASS_STATS[mageClass];
        if (!stats) {
            throw new RangeError(`Unknown mage class`);
        }

        super({ name, ...stats, xpos, ypos });
        this.collisionWidth = this.radius * 2 + 8;
        this.collisionHeight = this.radius * 2;
        this.gold = 0;
        this.keys = 0;
        this.healthPotion = 0;
        this.manaPotion = 0;
        this.mageClass = mageClass;
        this.frostWard = false;
    }

    takeDamage(amount) {
        if (this.frostWard) {
            this.frostWard = false;
            return this.health;
        }

        const previousHealth = this.health;
        const result = super.takeDamage(amount);

        if (this.health < previousHealth) {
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
    }
}
