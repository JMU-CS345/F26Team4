let inventory = {
    armor : null, 
    melee : null, 
    magic : null, 
    perk : [null, null, null],
    healPotion : new HealPotion("name", "desc", 10, 0),
    manaPotion : new ManaPotion("name", "desc", 5, 0),
};

function addItem(item) {
    if (item.itemType == Armor) {
        inventory.armor.drop()
        inventory.armor = item;
    } else if (item.itemType == Melee) {
        inventory.melee.drop();
        inventory.melee = item;
    } else if (item.itemType == Magic) {
        inventory.magic.drop()
        inventory.magic = item;
    } else if (item.itemType == Perk) {
        if (inventory.perk[0] == null) {
            inventory.perk[0] = item;
        } else if (inventory.perk[1] == null) {
            inventory.perk[1] = item;
        } else if (inventory.perk[2] == null) {
            inventory.perk[2] = item;
        } else {
            inventory.perk[0].drop();
            inventory.perk[0] = inventory.perk[1];
            inventory.perk[1] = inventory.perk[2];
            inventory.perk[2] = item;
        }
    } else if (item.itemType == HealPotion) {
        inventory.healPotion.add(item.count);
    } else if (item.itemType == ManaPotion) {
        inventory.manaPotion.add(item.count);
    }
}