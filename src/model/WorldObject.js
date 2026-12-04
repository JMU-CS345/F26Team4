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

    onCollision(entity) {
        if (entity instanceof Player) {
            this.breakBarrel();
        }
    }

    breakBarrel() {
        if (this.broken) {
            return;
        }

        this.broken = true;
        this.collidable = false;
        this.spriteX = this.brokenAppearance.spriteX;
        this.spriteY = 160;
        this.spriteFlipX = this.brokenAppearance.spriteFlipX;
    }
}

class Chest extends WorldObject {
    constructor(centerX, centerY, spriteSize) {
        const hitboxSize = 14;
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
        this.opened = true;
        this.interactable = false;
        this.spriteX = 16;
    }
}
