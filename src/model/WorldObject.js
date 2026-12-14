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

// Cumulative thresholds: 10% gold, 5% health potion, 5% mana potion, 5% key.
const BARREL_DROP_TABLE = Object.freeze([
    { type: "gold", chance: 0.10 },
    { type: "healthPotion", chance: 0.05 },
    { type: "manaPotion", chance: 0.05 },
    { type: "key", chance: 0.05 }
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
    key: Object.freeze({ spriteY: 128, spriteXs: [128], bobbing: true })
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
    constructor(type, centerX, centerY, goldAmount = 0) {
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
            collidable: false
        });
        this.type = type;
        this.spriteX = sprite.spriteXs[Math.floor(Math.random() * sprite.spriteXs.length)];
        this.spriteY = sprite.spriteY;
        this.bobbing = sprite.bobbing;
        this.goldAmount = goldAmount;
        this.bobPhase = Math.random() * Math.PI * 2;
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
        }
        return true;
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
        /*
        console.log(sfxBarrel);
        console.log("has setVolume?", typeof sfxBarrel?.setVolume);
      //  sfxBarrel.rate(0.5);
        //sfxBarrel.setVolume(0.7);

        if (window.sfxBarrel && typeof window.sfxBarrel.setVolume === 'function') {
            window.sfxBarrel.rate(0.5);
            window.sfxBarrel.setVolume(0.7);
            window.sfxBarrel.play();
        }
        else {
            console.log("sfxBarrelNOTWORK");
        }
            
        if (window.sfxBarrel && typeof window.sfxBarrel.setVolume === 'function') {
            // Force the audio context to resume (crucial for first-play)
            if (getAudioContext().state !== 'running') {
                getAudioContext().resume();
            }

            window.sfxBarrel.rate(0.5);
            //window.sfxBarrel.setVolume(0.7);
            window.sfxBarrel.play();
            console.log("Play command sent"); // Check if this prints
        } else {
            console.log("barrelnotwork", window.sfxBarrel, typeof window.sfxBarrel);
            console.log("What is this?", window.sfxBarrel instanceof p5.SoundFile);
        }*/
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
            this.drop = new DroppedItem(
                drop.type,
                this.xpos + this.width / 2,
                this.ypos + this.height / 2,
                drop.goldAmount
            );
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
