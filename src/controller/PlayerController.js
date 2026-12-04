const GAME_MOVEMENT_KEYS = new Set();
let GAME_INTERACT_REQUESTED = false;

if (typeof window !== "undefined") {
  window.addEventListener("keydown", (event) => {
    const key = event.key.toLowerCase();
    if (key === "e" && !event.repeat && gameState === "game") {
      GAME_INTERACT_REQUESTED = true;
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
  });
}

class PlayerController {
  constructor(player) {
    this.player = player;
    this.nearbyInteractable = null;
  }

  update(level, enemies = []) {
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

    // Enemies can follow the player into narrow tunnels. Keep them from
    // blocking the only route between rooms; walls still stop the player.
    this.player.move(dx, dy, level);
    this.nearbyInteractable = level.getNearbyInteractable(
      this.player.xpos,
      this.player.ypos,
      this.player.radius
    );
    if (GAME_INTERACT_REQUESTED) {
      this.nearbyInteractable?.onInteract?.(this.player);
      GAME_INTERACT_REQUESTED = false;
      this.nearbyInteractable = level.getNearbyInteractable(
        this.player.xpos,
        this.player.ypos,
        this.player.radius
      );
    }
  }
}
