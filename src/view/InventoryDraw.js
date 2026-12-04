function drawInventory() {
    push();
    fill(0, 0, 0, 120);
    rect(0, 0, width, height);

    let perk = 0;
    for (i = 0; i < slots.length; i++) {
        let slot = slots[i];

        if (slot.item == Perk) {
            drawSlot(slot.x, slot.y, slot.w, slot.h, inventory.get(slot.item)[perk++]);
        } else {
            drawSlot(slot.x, slot.y, slot.w, slot.h, inventory.get(slot.item));
        }
    }

    drawItemInfo(width / 16,  height / 2);
    pop();
}

function drawSlot(x1, y1, w, h, item) {
    push();
    rect(x1, y1, w, h);
    if (item == null) {
        fill(255, 0, 0);
    } else {
        fill(0, 255, 0);
    }

    circle(x1 + w / 2, y1 + h / 2, w - w / 16);
    pop();
}

function drawItemInfo(x, y) {
    push();
    let name = "";
    let desc = "";

    if (itemSelected != null) {
        name = itemSelected.getName();
        desc = itemSelected.getDescription();
    }

    fill(255, 255, 255);
    textAlign(LEFT, TOP);
    textSize(50);
    text(name, x, y)
    textSize(30)
    text(desc, x, y + 50)
    pop();
}