const EQUIPMENT_SLOT_LABELS = Object.freeze(["MAGIC", "MELEE", "ARMOR"]);
const EQUIPMENT_PERK_SLOTS = 2;
const PERK_COLORS = Object.freeze([
    Object.freeze([178, 120, 255]),
    Object.freeze([110, 200, 255])
]);
function equipmentPanelLayout() {
    const uiScale = getUIScale();
    const large = Math.round(Math.max(
        60 * uiScale,
        Math.min(76 * uiScale, width / 12)
    ));
    const small = Math.round(large * 0.62);
    const gap = 10 * uiScale;
    const padding = 10 * uiScale;
    const labelHeight = 14 * uiScale;
    const footerHeight = 60 * uiScale;
    const panelWidth = padding * 2 + large * 3 + gap * 2;
    const panelHeight = padding * 2 + large + labelHeight + gap +
        small + footerHeight;
    return {
        large, small, gap, padding, labelHeight, footerHeight,
        panelWidth, panelHeight,
        panelX: width - panelWidth - 4 * uiScale,
        panelY: Math.max(12 * uiScale, height - panelHeight - 4 * uiScale)
    };
}

function drawEquipmentPanel() {
    const layout = equipmentPanelLayout();
    const {
        large, small, gap, padding, labelHeight, footerHeight,
        panelWidth, panelHeight, panelX, panelY
    } = layout;
    const slotY = panelY + padding;
    const perkY = slotY + large + labelHeight + gap;
    const uiScale = getUIScale();
    const footerY = perkY + small + 12 * uiScale;

    push();
    rectMode(CORNER);

    strokeWeight(2 * uiScale);
    stroke(120, 96, 148);
    fill(22, 15, 28, 238);
    rect(panelX, panelY, panelWidth, panelHeight);
    noFill();
    stroke(167, 181, 202, 70);
    strokeWeight(uiScale);
    rect(
        panelX + 3 * uiScale,
        panelY + 3 * uiScale,
        panelWidth - 6 * uiScale,
        panelHeight - 6 * uiScale
    );

    noStroke();
    textFont("Press Start 2P");

    slots = [];
    const weaponTypes = [Magic, Melee, Armor];
    weaponTypes.forEach((type, index) => {
        const x = panelX + padding + index * (large + gap);
        slots.push({ type, index: null, x, y: slotY, w: large, h: large });
        drawSlot(x, slotY, large, large, inventory.get(type) || null);
        textAlign(CENTER, TOP);
        textSize(8 * uiScale);
        fill(167, 181, 202);
        text(EQUIPMENT_SLOT_LABELS[index], x + large / 2, slotY + large + 4 * uiScale);
    });

    const perks = inventory.get(Perk) || [];
    textSize(8 * uiScale);
    textAlign(LEFT, CENTER);
    fill(167, 181, 202);
    const perkLabel = "PERKS";
    const perkLabelWidth = textWidth(perkLabel);
    const perkRowWidth = perkLabelWidth + gap +
        small * EQUIPMENT_PERK_SLOTS + gap * (EQUIPMENT_PERK_SLOTS - 1);
    const perkRowX = panelX + (panelWidth - perkRowWidth) / 2;
    text(perkLabel, perkRowX, perkY + small / 2);

    const perkStartX = perkRowX + perkLabelWidth + gap;
    for (let index = 0; index < EQUIPMENT_PERK_SLOTS; index += 1) {
        const x = perkStartX + index * (small + gap);
        slots.push({ type: Perk, index, x, y: perkY, w: small, h: small });
        drawSlot(x, perkY, small, small, perks[index] || null, index);
    }

    const hoveredSlot = getHoveredSlot();
    const hoveredItem = hoveredSlot ? getSlotInventoryItem(hoveredSlot) : null;
    if (hoveredItem) {
        drawEquipmentInfo(hoveredItem, panelX + padding, footerY);
    } else {
        drawPlayerStats(panelX + padding, footerY);
    }
    pop();
}

function drawPlayerStats(x, y) {
    const uiScale = getUIScale();
    const critChance = typeof player.getCritChance === "function"
        ? player.getCritChance()
        : (player.critChance || 0);
    const physicalPower = typeof player.getAttackPower === "function"
        ? player.getAttackPower()
        : player.attackPower + player.meleePower;
    const magicPower = typeof player.getSpellPower === "function"
        ? player.getSpellPower()
        : player.spellPower + player.magicPower;
    const defenseReduction = typeof player.getDefenseReductionPercent === "function"
        ? player.getDefenseReductionPercent()
        : 0;
    push();
    textAlign(LEFT, TOP);
    textSize(7 * uiScale);
    fill(255, 226, 130);
    text(`PHYS ${physicalPower}`, x, y);
    text(`MAGIC ${magicPower}`, x, y + 15 * uiScale);
    fill(167, 181, 202);
    text(
        `DEF ${player.defense} (${defenseReduction}%)`,
        x,
        y + 30 * uiScale
    );
    text(`CRIT ${Math.round(critChance)}%`, x, y + 45 * uiScale);
    pop();
}

function drawEquipmentInfo(item, x, y) {
    if (!item) {
        return;
    }
    const uiScale = getUIScale();
    push();
    textAlign(LEFT, TOP);
    textSize(8 * uiScale);
    fill(255);
    text(item.getName(), x, y);
    textSize(7 * uiScale);
    fill(255, 226, 130);
    if (item instanceof Magic) {
        text(`MAGIC DMG +${item.getDamage()}`, x, y + 16 * uiScale);
    } else if (item instanceof Melee) {
        text(`PHYS DMG +${item.getDamage()}`, x, y + 16 * uiScale);
    } else if (item instanceof Armor) {
        text(`DEF +${item.getDefense()}`, x, y + 16 * uiScale);
    }
    if (item.getDescription && typeof item.getDescription() === "string") {
        textSize(5.5 * uiScale);
        fill(167, 181, 202);
        text(
            item.getDescription(),
            x,
            y + 28 * uiScale,
            220 * uiScale,
            24 * uiScale
        );
    }
    pop();
}

function drawSlot(x, y, w, h, item, perkIndex = -1) {
    const hovered = mouseX >= x && mouseX <= x + w &&
        mouseY >= y && mouseY <= y + h;
    push();
    rectMode(CORNER);
    strokeWeight(2 * getUIScale());
    stroke(hovered ? color(255, 226, 130) : color(94, 74, 116));
    fill(34, 24, 44, 255);
    rect(x, y, w, h);
    noStroke();
    if (item) {
        drawSlotIcon(item, x + w / 2, y + h / 2, w, perkIndex);
    } else {
        fill(52, 40, 66);
        rect(x + w * 0.33, y + h * 0.33, w * 0.34, h * 0.34);
    }
    pop();
}

function drawSlotIcon(item, centerX, centerY, size, perkIndex) {
    if (item.sprite) {
        let sheet = null;
        if (item.spriteSheet === "weapons" &&
            typeof weaponsTileset !== "undefined" && weaponsTileset) {
            sheet = weaponsTileset;
        } else if (item.spriteSheet === "armor" &&
            typeof armorTileset !== "undefined" && armorTileset) {
            sheet = armorTileset;
        }
        if (sheet) {
            imageMode(CENTER);
            image(
                sheet,
                centerX,
                centerY,
                size * 0.65,
                size * 0.65,
                item.sprite.x,
                item.sprite.y,
                item.spriteSize,
                item.spriteSize
            );
            return;
        }
    }

    if (item instanceof Armor) {
        drawShieldIcon(centerX, centerY, size * 0.62);
        return;
    }

    if (item instanceof Perk) {
        drawPerkIcon(centerX, centerY, size * 0.55, Math.max(0, perkIndex));
        return;
    }

    fill(200, 180, 120);
    rect(centerX - size * 0.18, centerY - size * 0.18, size * 0.36, size * 0.36);
}

function drawShieldIcon(centerX, centerY, size) {
    push();
    noStroke();
    fill(150, 170, 200);
    rect(centerX - size * 0.5, centerY - size * 0.55, size, size * 0.62);
    fill(120, 140, 175);
    rect(centerX - size * 0.34, centerY + size * 0.07, size * 0.68, size * 0.2);
    rect(centerX - size * 0.18, centerY + size * 0.27, size * 0.36, size * 0.16);
    fill(255, 226, 130);
    rect(centerX - size * 0.08, centerY - size * 0.42, size * 0.16, size * 0.46);
    pop();
}

function drawPerkIcon(centerX, centerY, size, index) {
    const gem = PERK_COLORS[index % PERK_COLORS.length];
    push();
    noStroke();
    fill(gem[0], gem[1], gem[2]);
    quad(
        centerX, centerY - size / 2,
        centerX + size / 2, centerY,
        centerX, centerY + size / 2,
        centerX - size / 2, centerY
    );
    fill(255, 255, 255, 140);
    quad(
        centerX, centerY - size / 2,
        centerX + size * 0.16, centerY - size * 0.08,
        centerX, centerY - size * 0.22,
        centerX - size * 0.16, centerY - size * 0.08
    );
    pop();
}
