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
    }
}

class Chest extends WorldObject {
    constructor(centerX, centerY, spriteSize) {
        const hitboxSize = spriteSize * 0.8;
        super({
            name: "Chest",
            xpos: centerX - hitboxSize / 2,
            ypos: centerY - hitboxSize / 2,
            width: hitboxSize,
            height: hitboxSize,
            interactable: true
        });
        this.spriteX = 0;
        this.spriteY = 208;
        this.spriteXpos = centerX - spriteSize / 2;
        this.spriteYpos = centerY - spriteSize / 2;
        this.spriteSize = spriteSize;
        this.opened = false;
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
            this.chestOpen();
        }
    }

    chestOpen() {
        if (this.opened) {
            return;
        }
        window.sfxChest.rate(0.8);
        window.sfxChest.play();
        this.opened = true;
        this.interactable = false;
        this.spriteX = 16;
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
