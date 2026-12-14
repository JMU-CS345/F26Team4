class WorldObject {
    constructor({
        name,
        xpos = 0,
        ypos = 0,
        width,
        height,
        collidable = true,
        interactable = false
    } = {}) {
        if (!name) {
            throw new TypeError("WorldObject requires a name");
        }
        if (!Number.isFinite(xpos) || !Number.isFinite(ypos)) {
            throw new TypeError("WorldObject position must be finite numbers");
        }
        if (!Number.isFinite(width) || width <= 0 ||
            !Number.isFinite(height) || height <= 0) {
            throw new RangeError("WorldObject width and height must be positive numbers");
        }

        this.name = name;
        this.xpos = xpos;
        this.ypos = ypos;
        this.width = width;
        this.height = height;
        this.collidable = collidable;
        this.interactable = interactable;
    }

    collidesWithCircle(circleX, circleY, radius) {
        const closestX = Math.max(this.xpos, Math.min(circleX, this.xpos + this.width));
        const closestY = Math.max(this.ypos, Math.min(circleY, this.ypos + this.height));
        const distanceX = circleX - closestX;
        const distanceY = circleY - closestY;

        return distanceX * distanceX + distanceY * distanceY < radius * radius;
    }

    getInteractionPromptPosition() {
        return {
            x: this.xpos + this.width / 2,
            y: this.ypos - 10
        };
    }
}

class Wall extends WorldObject {
    constructor(x, y, width, height) {
        super({
            name: "Wall",
            xpos: x,
            ypos: y,
            width,
            height
        });
    }
}

const DROPPED_ITEM_SIZE = 32;
const GOLD_DROPPED_ITEM_SIZE = 48;
const GOLD_DROP_MIN = 5;
const GOLD_DROP_MAX = 10;

const BARREL_DROP_TABLE = Object.freeze([
    { type: "gold", chance: 0.15 },
    { type: "healthPotion", chance: 0.05 },
    { type: "manaPotion", chance: 0.05 },
    { type: "key", chance: 0.03 },
    { type: "key", chance: 0.05 },
    { type: "item", chance: 1.0 }, //test item chance
]);

const DROPPED_ITEM_SPRITES = Object.freeze({
    gold: Object.freeze({
        spriteY: 160,
        spriteXs: [48, 64, 80],
        bobbing: false,
        size: GOLD_DROPPED_ITEM_SIZE
    }),
    healthPotion: Object.freeze({ spriteY: 144, spriteXs: [128], bobbing: true }),
    manaPotion: Object.freeze({ spriteY: 128, spriteXs: [112], bobbing: true }),
    key: Object.freeze({ spriteY: 128, spriteXs: [128], bobbing: true }),
    item: Object.freeze({ spriteY: 128, spriteXs: [128], bobbing: true }) //test sprite
});

function rollBarrelDrop() {
    const roll = Math.random();
    let threshold = 0;
    for (const entry of BARREL_DROP_TABLE) {
        threshold += entry.chance;
        if (roll < threshold) {
            return {
                type: entry.type,
                goldAmount: entry.type === "gold"
                    ? GOLD_DROP_MIN + Math.floor(Math.random() * (GOLD_DROP_MAX - GOLD_DROP_MIN + 1))
                    : 0
            };
        }
    }
    return null;
}

class DroppedItem extends WorldObject {
    constructor(type, centerX, centerY, goldAmount = 0, item = null, ePickup = false) {
        const sprite = DROPPED_ITEM_SPRITES[type];
        if (!sprite) {
            throw new RangeError(`Unknown dropped item type: ${type}`);
        }
        const size = sprite.size || DROPPED_ITEM_SIZE;
        super({
            name: "Dropped Item",
            xpos: centerX - size / 2,
            ypos: centerY - size / 2,
            width: size,
            height: size,
            collidable: false,
            interactable: ePickup
        });
        this.type = type;
        this.spriteX = sprite.spriteXs[Math.floor(Math.random() * sprite.spriteXs.length)];
        this.spriteY = sprite.spriteY;
        this.bobbing = sprite.bobbing;
        this.goldAmount = goldAmount;
        this.bobPhase = Math.random() * Math.PI * 2;
        this.item = item;
    }

    pickup(player) {
        if (this.type === "gold") {
            player.gold = (player.gold || 0) + this.goldAmount;
        } else if (this.type === "key") {
            player.keys = (player.keys || 0) + 1;
        } else if (this.type === "healthPotion") {
            player.healthPotion = (player.healthPotion || 0) + 1;
        } else if (this.type === "manaPotion") {
            player.manaPotion = (player.manaPotion || 0) + 1;
        } else if (this.type === "item") {
            addItem(this.item);
        }
        return true;
    }

    getInteractionPromptPosition() {
        return {
            x: this.spriteXpos + this.spriteSize / 2,
            y: this.spriteYpos - 10
        };
    }
}

class Barrel extends WorldObject {
    constructor(x, y, size, brokenAppearance = null) {
        super({
            name: "Barrel",
            xpos: x,
            ypos: y,
            width: size,
            height: size
        });
        this.spriteX = 0;
        this.spriteY = 160;
        this.spriteFlipX = false;
        this.spriteXpos = x;
        this.spriteYpos = y;
        this.spriteSize = size;
        this.broken = false;
        this.drop = null;
        this.brokenAppearance = brokenAppearance || {
            spriteX: Math.random() < 0.5 ? 16 : 32,
            spriteFlipX: Math.random() < 0.5
        };
    }

    breakBarrel() {
        if (this.broken) {
            return;
        }
     
        window.sfxBarrel.rate(0.5);
        window.sfxBarrel.output.gain.value = 0.2;
        window.sfxBarrel.play();
        this.broken = true;
        this.collidable = false;
        this.spriteX = this.brokenAppearance.spriteX;
        this.spriteY = 160;
        this.spriteFlipX = this.brokenAppearance.spriteFlipX;

        const drop = rollBarrelDrop();
        if (drop) {
            if (drop.type == "item") {
                this.drop = new DroppedItem(
                    drop.type,
                    this.xpos + this.width / 2,
                    this.ypos + this.height / 2,
                    drop.goldAmount,
                    new Armor("Gold", "armor", 100), //test item
                    true
                );
            } else {
                this.drop = new DroppedItem(
                drop.type,
                this.xpos + this.width / 2,
                this.ypos + this.height / 2,
                drop.goldAmount,
                );
            }
        }
    }
}

class Chest extends WorldObject {
    constructor(centerX, centerY, spriteSize, locked = false) {
        const hitboxSize = spriteSize * 0.8;
        super({
            name: "Chest",
            xpos: centerX - hitboxSize / 2,
            ypos: centerY - hitboxSize / 2,
            width: hitboxSize,
            height: hitboxSize,
            interactable: true
        });
        this.spriteX = locked ? 32 : 0;
        this.spriteY = 208;
        this.spriteXpos = centerX - spriteSize / 2;
        this.spriteYpos = centerY - spriteSize / 2;
        this.spriteSize = spriteSize;
        this.opened = false;
        this.locked = locked;
        this.interactionRange = 5;
    }

    getInteractionPromptPosition() {
        return {
            x: this.spriteXpos + this.spriteSize / 2,
            y: this.spriteYpos - 10
        };
    }

    onInteract(entity) {
        if (entity instanceof Player) {
            if (this.locked) {
                if ((entity.keys || 0) < 1) {
                    return false;
                }
                entity.keys -= 1;
            }
            this.chestOpen();
            return true;
        }
        return false;
    }

    chestOpen() {
        if (this.opened) {
            return;
        }
        window.sfxChest.rate(0.8);
        window.sfxChest.play();
        this.opened = true;
        this.interactable = false;
        this.spriteX = this.locked ? 48 : 16;
    }
}

class LockedChest extends Chest {
    constructor(centerX, centerY, spriteSize) {
        super(centerX, centerY, spriteSize, true);
    }
}

class Fountain extends WorldObject {
    constructor(centerX, centerY, size) {
        const spriteXpos = centerX - size / 2;
        const spriteYpos = centerY - size / 2;
        const hitboxY = spriteYpos + size / 2;
        const hitboxWidth = size * 0.9;
        super({
            name: "Fountain",
            xpos: centerX - hitboxWidth / 2,
            ypos: hitboxY,
            width: hitboxWidth,
            height: size / 2,
            collidable: true,
            interactable: true
        });
        this.spriteXpos = spriteXpos;
        this.spriteYpos = spriteYpos;
        this.spriteSize = size;
        this.frameWidth = 32;
        this.frameHeight = 32;
        this.frameCount = 8;
        this.frameDuration = 180;
        this.interactionRange = 5;
        this.used = false;
    }

    getInteractionPromptPosition() {
        return {
            x: this.spriteXpos + this.spriteSize / 2,
            y: this.spriteYpos - 10
        };
    }

    restore(entity, resource) {
        if (!(entity instanceof Player) || this.used) {
            return false;
        }
        if (resource === "health") {
            entity.heal(Math.ceil(entity.maxHealth / 3));
        } else if (resource === "mana" && Number.isFinite(entity.mana)) {
            entity.mana = Math.min(
                entity.maxMana,
                entity.mana + Math.ceil(entity.maxMana / 2)
            );
        } else {
            return false;
        }
        this.used = true;
        window.sfxShrine.rate(1.3);
        window.sfxShrine.play();
        this.interactable = false;
        return true;
    }
}

const SHOP_SPRITE_SCALE = 3.125;
const SHOP_KEEPER_SIZE = 88;
const SHOP_KEEPER_FRAME_SIZE = 32;
const SHOP_KEEPER_FRAME_COUNT = 2;
const SHOP_KEEPER_FRAME_DURATION = 480;
// First empty row under the shopkeeper's feet inside its 32px frame.
const SHOP_KEEPER_FOOT_ROW = 23;
const SHOP_KEEPER_WALL_STANDOFF = 15;

// shop.png stacks the front view (32x16), the side view (16x32) and the back
// view (32x16). shopkeeper.png uses one 32x32 row per view with two idle frames.
// keeperDrop is how far the keeper's feet sit inside the counter (as a fraction
// of the counter's drawn height) so the counter hides his legs. keeperInFront
// draws him over the counter, needed when the shop faces away from the camera.
const SHOP_DIRECTION_VIEWS = Object.freeze({
    down: Object.freeze({
        spriteX: 0,
        spriteY: 0,
        sourceWidth: 32,
        sourceHeight: 16,
        flipX: false,
        keeperRow: 0,
        keeperDrop: 0.5,
        keeperInFront: false
    }),
    right: Object.freeze({
        spriteX: 0,
        spriteY: 16,
        sourceWidth: 16,
        sourceHeight: 32,
        flipX: false,
        keeperRow: 1,
        keeperDrop: 0,
        keeperInFront: false
    }),
    left: Object.freeze({
        spriteX: 0,
        spriteY: 16,
        sourceWidth: 16,
        sourceHeight: 32,
        flipX: true,
        keeperRow: 1,
        keeperDrop: 0,
        keeperInFront: false
    }),
    up: Object.freeze({
        spriteX: 0,
        spriteY: 48,
        sourceWidth: 32,
        sourceHeight: 16,
        flipX: false,
        keeperRow: 2,
        keeperDrop: 1,
        keeperInFront: true
    })
});

// The shop sits on the wall opposite its only entrance and faces the room.
const SHOP_ENTRANCE_WALLS = Object.freeze({
    north: "south",
    east: "west",
    south: "north",
    west: "east"
});

const SHOP_WALL_FACINGS = Object.freeze({
    north: "down",
    east: "left",
    south: "up",
    west: "right"
});

const SHOP_POTION_PRICE = 20;
const SHOP_KEY_PRICE = 30;
const SHOP_ITEM_PRICE = 50;
const SHOP_POTION_STOCK = 3;
const SHOP_KEY_STOCK = 1;
const SHOP_ITEM_SLOTS = 3;
const SHOP_ITEM_STOCK = 1;
const SHOP_NOTICE_DURATION = 1600;
const SHOP_INTERACTION_RANGE = 8;

class Shop extends WorldObject {
    constructor(room, position) {
        const entranceSide = room?.tunnelSides?.[0];
        const wallSide = SHOP_ENTRANCE_WALLS[entranceSide];
        if (!wallSide) {
            throw new RangeError("Shop rooms require exactly one entrance tunnel");
        }
        const facing = SHOP_WALL_FACINGS[wallSide];
        const view = SHOP_DIRECTION_VIEWS[facing];
        const cellSize = room.gridCellSize;
        const drawWidth = view.sourceWidth * SHOP_SPRITE_SCALE;
        const drawHeight = view.sourceHeight * SHOP_SPRITE_SCALE;
        // Distance from the top of the keeper's frame to his feet.
        const keeperFootOffset = SHOP_KEEPER_SIZE *
            (SHOP_KEEPER_FOOT_ROW / SHOP_KEEPER_FRAME_SIZE) - SHOP_KEEPER_SIZE / 2;
        const innerLeft = position.x + cellSize;
        const innerTop = position.y + cellSize;
        const innerRight = position.x + room.width - cellSize;
        const innerBottom = position.y + room.height - cellSize;
        const centerX = position.x + room.width / 2;
        const centerY = position.y + room.height / 2;
        const keeperFeetOffset = drawHeight * view.keeperDrop;

        let spriteXpos;
        let spriteYpos;
        let keeperX;
        let keeperY;
        if (wallSide === "north") {
            spriteXpos = centerX - drawWidth / 2;
            spriteYpos = innerTop;
            keeperX = centerX;
            keeperY = spriteYpos + keeperFeetOffset - keeperFootOffset;
        } else if (wallSide === "south") {
            spriteXpos = centerX - drawWidth / 2;
            spriteYpos = innerBottom - drawHeight;
            keeperX = centerX;
            keeperY = spriteYpos + keeperFeetOffset - keeperFootOffset;
        } else if (wallSide === "west") {
            spriteXpos = innerLeft;
            spriteYpos = centerY - drawHeight / 2;
            keeperX = innerLeft + SHOP_KEEPER_WALL_STANDOFF;
            keeperY = centerY;
        } else {
            spriteXpos = innerRight - drawWidth;
            spriteYpos = centerY - drawHeight / 2;
            keeperX = innerRight - SHOP_KEEPER_WALL_STANDOFF;
            keeperY = centerY;
        }

        super({
            name: "Shop",
            xpos: spriteXpos,
            ypos: spriteYpos,
            width: drawWidth,
            height: drawHeight,
            interactable: true
        });
        this.interactionRange = SHOP_INTERACTION_RANGE;
        this.offers = [
            {
                id: "healthPotion",
                label: "Health Potion",
                price: SHOP_POTION_PRICE,
                stock: SHOP_POTION_STOCK,
                remaining: SHOP_POTION_STOCK
            },
            {
                id: "manaPotion",
                label: "Mana Potion",
                price: SHOP_POTION_PRICE,
                stock: SHOP_POTION_STOCK,
                remaining: SHOP_POTION_STOCK
            },
            {
                id: "key",
                label: "Key",
                price: SHOP_KEY_PRICE,
                stock: SHOP_KEY_STOCK,
                remaining: SHOP_KEY_STOCK
            },
            ...Array.from({ length: SHOP_ITEM_SLOTS }, (_, index) => ({
                id: `item-${index + 1}`,
                // Real shop items do not exist yet, so the slots stay placeholders.
                label: `Placeholder Item ${index + 1}`,
                price: SHOP_ITEM_PRICE,
                stock: SHOP_ITEM_STOCK,
                remaining: SHOP_ITEM_STOCK
            }))
        ];
        this.notice = "";
        this.noticeUntil = 0;
        this.facing = facing;
        this.wallSide = wallSide;
        this.spriteX = view.spriteX;
        this.spriteY = view.spriteY;
        this.sourceWidth = view.sourceWidth;
        this.sourceHeight = view.sourceHeight;
        this.spriteFlipX = view.flipX;
        this.spriteXpos = spriteXpos;
        this.spriteYpos = spriteYpos;
        this.spriteWidth = drawWidth;
        this.spriteHeight = drawHeight;
        this.keeperX = keeperX;
        this.keeperY = keeperY;
        this.keeperRow = view.keeperRow;
        this.keeperFlipX = facing === "left";
        this.keeperInFront = view.keeperInFront;
        this.keeperSize = SHOP_KEEPER_SIZE;
        this.keeperFrameSize = SHOP_KEEPER_FRAME_SIZE;
        this.keeperFrameCount = SHOP_KEEPER_FRAME_COUNT;
        this.keeperFrameDuration = SHOP_KEEPER_FRAME_DURATION;
    }

    buy(index, player) {
        const offer = this.offers[index];
        if (!offer) {
            return false;
        }
        if (offer.remaining <= 0) {
            this.showNotice("Sold out");
            return false;
        }
        if ((player.gold || 0) < offer.price) {
            this.showNotice("Not enough gold");
            return false;
        }

        player.gold -= offer.price;
        offer.remaining -= 1;
        this.deliver(offer, player);
        this.showNotice(`Bought ${offer.label}`);
        return true;
    }

    deliver(offer, player) {
        if (offer.id === "healthPotion") {
            player.healthPotion = (player.healthPotion || 0) + 1;
        } else if (offer.id === "manaPotion") {
            player.manaPotion = (player.manaPotion || 0) + 1;
        } else if (offer.id === "key") {
            player.keys = (player.keys || 0) + 1;
        }
        // Placeholder item slots intentionally grant nothing yet.
    }

    showNotice(text) {
        this.notice = text;
        this.noticeUntil = Date.now() + SHOP_NOTICE_DURATION;
    }
}

// Dungeon tile sheet regions for the locked door. A doorway in a north or
// south wall shows the door face, an east or west doorway shows its side.
const LOCKED_DOOR_FACE_SPRITE = Object.freeze({
    spriteX: 96,
    spriteY: 96,
    sourceWidth: 32,
    sourceHeight: 16
});
const LOCKED_DOOR_SIDE_SPRITE = Object.freeze({
    spriteX: 96,
    spriteY: 64,
    sourceWidth: 16,
    sourceHeight: 32
});

class LockedDoor extends WorldObject {
    constructor(side, xpos, ypos, width, height) {
        super({
            name: "Locked Door",
            xpos,
            ypos,
            width,
            height,
            interactable: true
        });
        const sprite = side === "east" || side === "west"
            ? LOCKED_DOOR_SIDE_SPRITE
            : LOCKED_DOOR_FACE_SPRITE;
        this.side = side;
        this.spriteX = sprite.spriteX;
        this.spriteY = sprite.spriteY;
        this.sourceWidth = sprite.sourceWidth;
        this.sourceHeight = sprite.sourceHeight;
        this.spriteXpos = xpos;
        this.spriteYpos = ypos;
        this.spriteWidth = width;
        this.spriteHeight = height;
        this.interactionRange = 5;
        this.opened = false;
    }

    onInteract(entity) {
        if (this.opened || !(entity instanceof Player)) {
            return false;
        }
        if ((entity.keys || 0) < 1) {
            return false;
        }
        entity.keys -= 1;
        this.opened = true;
        this.collidable = false;
        this.interactable = false;
        return true;
    }
}

class Altar extends WorldObject {
    constructor(centerX, centerY, size) {
        const spriteXpos = centerX - size / 2;
        const spriteYpos = centerY - size / 2;
        super({
            name: "Altar",
            xpos: spriteXpos,
            ypos: spriteYpos + size / 2,
            width: size,
            height: size / 2,
            collidable: true,
            interactable: true
        });
        this.spriteXpos = spriteXpos;
        this.spriteYpos = spriteYpos;
        this.spriteSize = size;
        this.frameWidth = 32;
        this.frameHeight = 32;
        this.frameCount = 2;
        this.usedFrameCount = 12;
        this.frameDuration = 220;
        this.unusedFrameDuration = 440;
        this.interactionRange = 5;
        this.used = false;
    }

    getInteractionPromptPosition() {
        return {
            x: this.spriteXpos + this.spriteSize / 2,
            y: this.spriteYpos - 10
        };
    }

    sacrifice(entity) {
        if (!(entity instanceof Player) || this.used) {
            return false;
        }
        window.sfxShrine.rate(0.6)
        window.sfxShrine.play();
        const damagePercent = 0.2 + Math.random() * 0.15;
        const damage = Math.round(entity.maxHealth * damagePercent);
        const goldReward = Math.round(25 + (damagePercent * 50));
        entity.health = Math.max(0, Math.round(entity.health - damage));
        entity.gold = Math.round((entity.gold || 0) + goldReward);
        this.used = true;
        this.interactable = false;
        return { damage, goldReward };
    }
}
