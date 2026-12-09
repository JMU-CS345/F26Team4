class Item {
    constructor(name, itemType, description) {
        this.xPos = 0;
        this.yPos = 0;
        this.dropped = true;
        this.name = name;
        this.itemType = itemType;
        this.description = description;
    }

    pickup() {
        this.dropped = false;
        addItem(this);
    }

    drop(xPos, yPos) {
        this.xPos = xPos;
        this.yPos = yPos;
    }

    getName() {
        return this.name;
    }

    getDescription() {
        return this.description;
    }
}

class Weapon extends Item {
    constructor(name, itemType, description, damage) {
        super(name, itemType, description);
        this.damage = damage;
    }

    getDamage() {
        return this.damage;
    }
}

class Melee extends Weapon {
    constructor(name, description, damage) {
        super(name, Melee, description, damage);
    }
}

class Magic extends Weapon {
    constructor(name, description, damage) {
        super(name, Magic, description, damage);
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