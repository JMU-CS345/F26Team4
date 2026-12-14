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
    this.scrollMenu = null;
    this.isMoving = false;
    this.facing = "down";
    this.isAttacking = false;
    this.attackStartTime = 0;
    this.attackEndTime = 0;
    this.attackDuration = 320;
  }

  update(level, enemies = [], movementLocked = false) {
    if (this.scrollMenu) {
      this.isMoving = false;
      this.updateScrollMenu();
      return;
    }

    if (this.specialRoomChoice) {
      this.isMoving = false;
      const leaveRequested = GAME_INTERACT_REQUESTED ||
        MENU_CHOICE_REQUESTED === "cancel";
      GAME_INTERACT_REQUESTED = false;
      const specialRoomObject = this.specialRoomChoice;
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
      } else if (leaveRequested) {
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
        const shop = this.shopMenu;
        const bought = shop.buy(MENU_CHOICE_REQUESTED - 1, this.player);
        if (bought && shop.receivedScroll) {
          this.scrollMenu = { moves: shop.receivedScroll.moves };
          shop.receivedScroll = null;
          this.shopMenu = null;
        }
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

    if (dx !== 0 && dy !== 0) {
      dx = 0;
    }
  
    const isMoving = dx !== 0 || dy !== 0;

    // footstep sound — paced, not every frame
    if (isMoving) {
      stepTimer += deltaTime;
      if (stepTimer >= 350) {
        window.sfxStep.play();
        stepTimer = 0;
      }
    } else {
      stepTimer = 0;
    }

    // facing
    if (isMoving) {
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
      } else if (
        this.nearbyInteractable instanceof DroppedItem &&
        this.nearbyInteractable.item instanceof Scroll
      ) {
        this.scrollMenu = { drop: this.nearbyInteractable };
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

  updateScrollMenu() {
    const menu = this.scrollMenu;
    if (!menu) {
      GAME_INTERACT_REQUESTED = false;
      MENU_CHOICE_REQUESTED = null;
      return;
    }
    const drop = menu.drop;
    const moves = menu.moves || drop?.item?.moves || [];
    const choice = MENU_CHOICE_REQUESTED;
    const leaving = GAME_INTERACT_REQUESTED || choice === "cancel";

    if (Number.isInteger(choice) && choice > 0 && choice <= moves.length) {
      this.player.learnCombatMove(moves[choice - 1]);
      if (drop) {
        removeWorldDrop(drop);
      }
      this.scrollMenu = null;
      this.nearbyInteractable = null;
    } else if (leaving) {
      this.scrollMenu = null;
    }

    GAME_INTERACT_REQUESTED = false;
    MENU_CHOICE_REQUESTED = null;
  }

  collectDrops(level) {
    for (const object of [...level.walls]) {
      const drop = object.drop;
      if (drop) {
        const pickupRadius = this.player.radius + drop.width / 2;
        if (!drop.interactable && drop.collidesWithCircle(
          this.player.xpos,
          this.player.ypos,
          pickupRadius
        )) {
          drop.pickup(this.player);
          object.drop = null;
        }
        continue;
      }
      if (object instanceof DroppedItem && !object.interactable) {
        const pickupRadius = this.player.radius + object.width / 2;
        if (object.collidesWithCircle(
          this.player.xpos,
          this.player.ypos,
          pickupRadius
        )) {
          object.pickup(this.player);
          removeWorldDrop(object);
        }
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
