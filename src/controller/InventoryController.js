let inventoryToggle = false;
let itemSelected = null;
let slots = [];

function inventoryButton() {
    slots = [];
    let slotSize = width / 16;
    let padding = slotSize / 8;
    let startX = width / 16;
    let startY = width / 16;

    // let inventoryOpen = createButton("INVENTORY");
    // inventoryOpen.size(width / 10, height / 20);
    // inventoryOpen.position(0, inventoryOpen.height * 2);
    // inventoryOpen.style("background-color", color(210, 247, 232));
    // inventoryOpen.style("font-family", "Georgia")
    // inventoryOpen.style('border-radius', '8px'); 
    // inventoryOpen.style('cursor', 'pointer');
    // inventoryOpen.show();

    inventoryOpen.mousePressed(() => {
        if (inventoryToggle) {
            inventoryToggle = false;
            OptionsButton.show();
            save.show();
        } else {
            inventoryToggle = true;
            OptionsButton.hide();
            save.hide();
        }
    });

    for (i = 0; i < 8; i++) {
        slots.push({
            x: startX * 2 + i * (slotSize + padding),
            y: startY,
            w: slotSize,
            h: slotSize,
            item: null
        });
    }

    slots[0].item = Armor;
    slots[1].item = Melee;
    slots[2].item = Magic;
    slots[3].item = Perk;
    slots[4].item = Perk;
    slots[5].item = Perk;
    slots[6].item = HealPotion;
    slots[7].item = ManaPotion;
}

function mousePressed() {
    let perk = 0;
    for (i = 0; i < slots.length; i++) {
        if (hoveringSlot(slots[i])) {
            if (slots[i].item == Perk) {
                itemSelected = inventory.get(slots[i].item)[perk++];
            } else {
                itemSelected = inventory.get(slots[i].item);
            }
        }
    }
}

function hoveringSlot(slot) {
    return mouseX >= slot.x && mouseX <= slot.x + slot.w && mouseY >= slot.y && mouseY <= slot.y + slot.h;
}