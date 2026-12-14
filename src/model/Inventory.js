let inventory = new Map();
inventory.set(Armor, null);
inventory.set(Melee, null);
inventory.set(Magic, null);
inventory.set(Perk, [null, null]);

function equipWeapon(item, entity, dropPosition = null) {
    if (!(item instanceof Weapon) || !entity) {
        return false;
    }
    const current = inventory.get(item.itemType);
    inventory.set(item.itemType, item);
    if (current) {
        current.drop(
            dropPosition ? dropPosition.x : entity.xpos,
            dropPosition ? dropPosition.y : entity.ypos
        );
    }
    entity.updateStats();
    return true;
}

function addItem(item, entity, dropPosition = null) {
    if (item == null) {
        return;
    }
    if (!entity) {
        throw new TypeError("Adding an item requires an entity");
    }
    
    let type = item.itemType;
    let slot = inventory.get(type);
    const dropX = dropPosition ? dropPosition.x : entity.xpos;
    const dropY = dropPosition ? dropPosition.y : entity.ypos;

    if (slot == null) {
        inventory.set(type, item);
    } else if (type == Perk) {
        if (slot[0] == null) {
            slot[0] = item;
        } else if (slot[1] == null) {
            slot[1] = item;
        } else {
            slot[0].drop(dropX, dropY);
            slot[0] = slot[1];
            slot[1] = item;
        }
    } else {
        slot.drop(dropX, dropY);
        inventory.set(type, item);
    }

    entity.updateStats();
}