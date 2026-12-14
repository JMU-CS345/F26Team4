let inventory = new Map();
inventory.set(Armor, null);
inventory.set(Melee, null);
inventory.set(Magic, null);
inventory.set(Perk, [null, null, null]);

function addItem(item) {
    if (item == null) {
        return;
    }
    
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
            slot[0].drop(player.xpos, player.ypos);
            slot[0] = slot[1];
            slot[1] = slot[2];
            slot[2] = item;
        }
    } else {
        slot.drop(player.xpos, player.ypos);
        inventory.set(type, item);
    }

    player.updateStats();
}