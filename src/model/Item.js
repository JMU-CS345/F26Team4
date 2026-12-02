class Item {
    constructor(name, itemType, description) {
        this.name = name;
        this.itemType = itemType;
        this.description = description;
    }

    pickup() {

    }

    drop(xPos, yPos) {

    }
}

class Weapon extends Item {
    constructor(name, itemType, description, damage) {
        super(name, itemType, description);
        this.damage = damage;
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
}

class Perk extends Item {
    constructor(name, description) {
        super(name, Perk, description);
    }
}

class Potion extends Item {
    constructor(name, itemType, description, increase, count) {
        super(name, itemType, description);
        this.increase = increase;
        this.count = count;
    }
}

class HealPotion extends Potion {
    constructor(name, description, increase, count) {
        super(name, HealPotion, description, increase, count);
    }

    add() {
        
    }
}

class ManaPotion extends Potion {
    constructor(name, description, increase, count) {
        super(name, ManaPotion, description, increase, count);
    }
}