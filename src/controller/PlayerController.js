const GAME_MOVEMENT_KEYS = new Set();
let GAME_INTERACT_REQUESTED = false;
let MENU_CHOICE_REQUESTED = null;

if (typeof window !== "undefined") {
  window.addEventListener("keydown", (event) => {
    const key = event.key.toLowerCase();
    if (key === "e" && !event.repeat && gameState === "game") {
      GAME_INTERACT_REQUESTED = true;
    }
    if (!event.repeat && gameState === "game" &&
      ["1", "2", "3", "4", "5", "6", "escape"].includes(key)) {
      MENU_CHOICE_REQUESTED = key === "escape" ? "cancel" : Number(key);
    }
    if (["w", "a", "s", "d", "arrowup", "arrowleft", "arrowdown", "arrowright"].includes(key)) {
      GAME_MOVEMENT_KEYS.add(key);
    }
  });
  window.addEventListener("keyup", (event) => {
    GAME_MOVEMENT_KEYS.delete(event.key.toLowerCase());
  });
  window.addEventListener("blur", () => {
    GAME_MOVEMENT_KEYS.clear();
    GAME_INTERACT_REQUESTED = false;
    MENU_CHOICE_REQUESTED = null;
  });
}

class PlayerController {
  constructor(player) {
    this.player = player;
    this.nearbyInteractable = null;
    this.specialRoomChoice = null;
    this.shopMenu = null;
    this.isMoving = false;
    this.facing = "down";
    this.isAttacking = false;
    this.attackStartTime = 0;
    this.attackEndTime = 0;
    this.attackDuration = 320;
  }

  update(level, enemies = [], movementLocked = false) {
    if (this.specialRoomChoice) {
      this.isMoving = false;
      GAME_INTERACT_REQUESTED = false;
      const specialRoomObject = this.specialRoomChoice;
      const leaveChoice = specialRoomObject instanceof Altar ? 2 : 3;
      let consumed = false;
      if (specialRoomObject instanceof Fountain && MENU_CHOICE_REQUESTED === 1) {
        consumed = specialRoomObject.restore(this.player, "health");
      } else if (specialRoomObject instanceof Fountain && MENU_CHOICE_REQUESTED === 2) {
        consumed = specialRoomObject.restore(this.player, "mana");
      } else if (specialRoomObject instanceof Altar && MENU_CHOICE_REQUESTED === 1) {
        consumed = Boolean(specialRoomObject.sacrifice(this.player));
      }

      if (consumed) {
        this.specialRoomChoice = null;
        this.nearbyInteractable = null;
      } else if (MENU_CHOICE_REQUESTED === leaveChoice || MENU_CHOICE_REQUESTED === "cancel") {
        this.specialRoomChoice = null;
      }
      MENU_CHOICE_REQUESTED = null;
      this.nearbyInteractable = this.specialRoomChoice || this.nearbyInteractable;
      return;
    }

    if (this.shopMenu) {
      this.isMoving = false;
      const leaving = GAME_INTERACT_REQUESTED || MENU_CHOICE_REQUESTED === "cancel";
      GAME_INTERACT_REQUESTED = false;
      if (leaving) {
        this.shopMenu = null;
      } else if (Number.isInteger(MENU_CHOICE_REQUESTED)) {
        this.shopMenu.buy(MENU_CHOICE_REQUESTED - 1, this.player);
      }
      MENU_CHOICE_REQUESTED = null;
      return;
    }

    MENU_CHOICE_REQUESTED = null;

    if (this.isAttacking && millis() >= this.attackEndTime) {
      this.isAttacking = false;
    }

    if (this.isAttacking) {
      this.isMoving = false;
      return;
    }

    if (movementLocked) {
      this.isMoving = false;
      GAME_INTERACT_REQUESTED = false;
      return;
    }

    let dx = 0;
    let dy = 0;

    if (keyIsDown(65) || keyIsDown(LEFT_ARROW)) dx -= 1; // A / left
    if (keyIsDown(68) || keyIsDown(RIGHT_ARROW)) dx += 1; // D / right
    if (keyIsDown(87) || keyIsDown(UP_ARROW)) dy -= 1; // W / up
    if (keyIsDown(83) || keyIsDown(DOWN_ARROW)) dy += 1; // S / down

    //if (keyIsDown(83) || keyIsDown(DOWN_ARROW)) this.player.health -=1; //to test health and mana bar uncomment these.
    //if (keyIsDown(83) || keyIsDown(DOWN_ARROW)) this.player.mana -=1;

    const held = (key, p5Code) => GAME_MOVEMENT_KEYS.has(key) || keyIsDown(p5Code);
    if (held("a", 65) || held("arrowleft", LEFT_ARROW)) dx -= 1;
    if (held("d", 68) || held("arrowright", RIGHT_ARROW)) dx += 1;
    if (held("w", 87) || held("arrowup", UP_ARROW)) dy -= 1;
    if (held("s", 83) || held("arrowdown", DOWN_ARROW)) dy += 1;

    // Cardinal movement only: holding two directions moves along one axis.
    if (dx !== 0 && dy !== 0) {
      dx = 0;
    }

    if (dx !== 0 || dy !== 0) {
      if (Math.abs(dx) > Math.abs(dy)) {
        this.facing = dx < 0 ? "left" : "right";
      } else {
        this.facing = dy < 0 ? "up" : "down";
      }
    }

    // Enemies can follow the player into narrow tunnels. Keep them from
    // blocking the only route between rooms; walls still stop the player.
    const previousX = this.player.xpos;
    const previousY = this.player.ypos;
    this.player.move(dx, dy, level);
    this.isMoving = this.player.xpos !== previousX || this.player.ypos !== previousY;
    this.collectDrops(level);
    this.nearbyInteractable = level.getNearbyInteractable(
      this.player.xpos,
      this.player.ypos,
      this.player.radius,
      this.player
    );
    if (GAME_INTERACT_REQUESTED) {
      if (this.nearbyInteractable instanceof Fountain || this.nearbyInteractable instanceof Altar) {
        this.specialRoomChoice = this.nearbyInteractable;
      } else if (this.nearbyInteractable instanceof Shop) {
        this.shopMenu = this.nearbyInteractable;
      } else {
        this.nearbyInteractable?.onInteract?.(this.player);
      }
      GAME_INTERACT_REQUESTED = false;
      this.nearbyInteractable = level.getNearbyInteractable(
        this.player.xpos,
        this.player.ypos,
        this.player.radius,
        this.player
      );
    }
  }

  collectDrops(level) {
    for (const object of level.walls) {
      const drop = object.drop;
      if (!drop) continue;
      const pickupRadius = this.player.radius + drop.width / 2;
      if (drop.collidesWithCircle(this.player.xpos, this.player.ypos, pickupRadius)) {
        drop.pickup(this.player);
        object.drop = null;
      }
    }
  }

  attack(level) {
    if (this.isAttacking) return false;

    this.attackStartTime = millis();
    this.attackEndTime = this.attackStartTime + this.attackDuration;
    this.isAttacking = true;
    this.isMoving = false;

    const reach = 30;
    const width = 30;
    const start = this.player.radius - 3;
    const attackBox = {
      x: this.player.xpos - width / 2,
      y: this.player.ypos - width / 2,
      width,
      height: reach
    };

    if (this.facing === "up") {
      attackBox.y = this.player.ypos - start - reach;
    } else if (this.facing === "down") {
      attackBox.y = this.player.ypos + start;
    } else if (this.facing === "left") {
      attackBox.x = this.player.xpos - start - reach;
      attackBox.y = this.player.ypos - width / 2;
      attackBox.width = reach;
      attackBox.height = width;
    } else {
      attackBox.x = this.player.xpos + start;
      attackBox.y = this.player.ypos - width / 2;
      attackBox.width = reach;
      attackBox.height = width;
    }

    let brokeBarrel = false;
    for (const object of level.walls) {
      if (!(object instanceof Barrel) || object.broken) continue;
      const overlaps = attackBox.x < object.xpos + object.width &&
        attackBox.x + attackBox.width > object.xpos &&
        attackBox.y < object.ypos + object.height &&
        attackBox.y + attackBox.height > object.ypos;
      if (overlaps) {
        object.breakBarrel();
        brokeBarrel = true;
      }
    }

    return brokeBarrel;
  }
}
