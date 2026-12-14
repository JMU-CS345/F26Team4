let slots = [];

function setupInventory() {
    slots = [];
}

function getSlotInventoryItem(slot) {
    if (slot.type === Perk) {
        const perks = inventory.get(Perk) || [];
        return perks[slot.index] || null;
    }
    return inventory.get(slot.type) || null;
}

function getHoveredSlot() {
    for (const slot of slots) {
        if (hoveringSlot(slot)) {
            return slot;
        }
    }
    return null;
}

function hoveringSlot(slot) {
    return mouseX >= slot.x && mouseX <= slot.x + slot.w &&
        mouseY >= slot.y && mouseY <= slot.y + slot.h;
}
