let inventory = new Map();
inventory.set(Armor, null);
inventory.set(Armor, new Armor("Iron Armor", "Protects", 10));
inventory.set(Melee, null);
inventory.set(Magic, null);
inventory.set(Perk, [null, null, null]);
inventory.set(HealPotion, new HealPotion("Health Potion", "Replenishes Health", 10, 0));
inventory.set(ManaPotion, new ManaPotion("Mana Potion", "Replenishes Mana", 5, 0));

function addItem(item) {
    let type = item.itemType;
    let slot = inventory.get(type);

    if (slot == null) {
        inventory.set(type, item);
    } else if (type == Perk) {
        if (slot[0] == null) {
            slot[0] = item;
        } else if (slot[1] == null) {
            slot[1] = item;
        } else if (slot[2] == null) {
            slot[2] = item;
        } else {
            slot[0].drop();
            slot[0] = slot[1];
            slot[1] = slot[2];
            slot[2] = item;
        }
    } else if (type == HealPotion || type == ManaPotion) {
        slot.add(item.getCount());
    } else {
        slot.drop();
        inventory.set(type, item);
    }

}