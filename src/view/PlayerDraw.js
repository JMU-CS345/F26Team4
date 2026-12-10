class PlayerView {
  constructor(idleSheet, walkSheet, attackSheet, shadowSheet, hurtSheet) {
    this.idleSheet = idleSheet;
    this.walkSheet = walkSheet;
    this.attackSheet = attackSheet;
    this.shadowSheet = shadowSheet;
    this.hurtSheet = hurtSheet;
    this.frameWidth = 32;
    this.frameHeight = 32;
    this.frameCount = 4;
    this.spriteSize = 88;
    this.shadowWidth = 100;
    this.shadowHeight = 52;
  }

  drawShadow(player) {
    push();
    imageMode(CENTER);
    tint(0, 0, 0, 240);
    image(
      this.shadowSheet,
      player.xpos,
      player.ypos + 7.5,
      this.shadowWidth,
      this.shadowHeight
    );
    pop();
  }

  draw(
    player,
    isMoving = false,
    facing = "down",
    isAttacking = false,
    attackStartTime = 0,
    part = "full"
  ) {
    const rowByFacing = {
      down: 0,
      left: 1,
      right: 1,
      up: 2
    };

    const isHurt = player.hurtStartTime !== undefined &&
      millis() - player.hurtStartTime < 360;

    const sheet = isHurt
      ? this.hurtSheet
      : isAttacking
        ? this.attackSheet
        : isMoving
          ? this.walkSheet
          : this.idleSheet;

    const frameDuration = isHurt
      ? 90
      : isAttacking
        ? 80
        : isMoving
          ? 120
          : 320;

    const animationTime = isHurt
      ? millis() - player.hurtStartTime
      : isAttacking
        ? millis() - attackStartTime
        : millis();

    const elapsedFrames = Math.floor(animationTime / frameDuration);

    // Hurt uses only the left column. Other animations keep cycling normally.
    const frame = isHurt
      ? 0
      : isAttacking
        ? Math.min(this.frameCount - 1, elapsedFrames)
        : elapsedFrames % this.frameCount;

    const row = rowByFacing[facing] ?? rowByFacing.down;
    const flipX = facing === "left";

    push();
    translate(player.xpos, player.ypos);
    scale(flipX ? -1 : 1, 1);
    imageMode(CENTER);

    const sourceY = part === "upper"
      ? row * this.frameHeight
      : part === "lower"
        ? row * this.frameHeight + this.frameHeight / 2
        : row * this.frameHeight;

    const sourceHeight = part === "full"
      ? this.frameHeight
      : this.frameHeight / 2;

    const destinationY = part === "upper"
      ? -this.spriteSize / 4
      : part === "lower"
        ? this.spriteSize / 4
        : 0;

    const destinationHeight = part === "full"
      ? this.spriteSize
      : this.spriteSize / 2;

    image(
      sheet,
      0,
      destinationY,
      this.spriteSize,
      destinationHeight,
      frame * this.frameWidth,
      sourceY,
      this.frameWidth,
      sourceHeight
    );

    pop();
  }
}
