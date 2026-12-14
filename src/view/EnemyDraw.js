class EnemyView {
  constructor(spriteSheets = {}, shadowSheet = null) {
    this.spriteSheets = spriteSheets;
    this.shadowSheet = shadowSheet;
    this.previousPositions = new WeakMap();
  }

  draw(enemy, isSelectedTarget = false) {
    if (!enemy.isAlive) return;

    this.updateFacingDirection(enemy);
    push();
    noStroke();

    if (isSelectedTarget) {
      drawingContext.save();
      drawingContext.shadowColor = "rgba(255, 235, 90, 0.95)";
      drawingContext.shadowBlur = 18;
    }

    const spriteSheet = this.spriteSheets[enemy.enemyClass];
    if (spriteSheet) {
      this.drawAnimatedSprite(enemy, spriteSheet);
    } else if (enemy.enemyClass === "bat") {
      this.drawBat(enemy);
    } else if (enemy.enemyClass === "goblin") {
      this.drawGoblin(enemy);
    } else {
      this.drawOtherEnemy(enemy);
    }

    if (isSelectedTarget) {
      drawingContext.restore();
    }

    if (enemy.burnTurns > 0) {
      this.drawBurningEffect(enemy);
    }

    if (enemy.attackAnimationUntil > millis()) {
      this.drawMeleeAttackEffect(enemy);
    }
  
    this.drawAggroAlert(enemy);
    pop();
  }

  drawShadow(enemy) {
    if (!enemy.isAlive || !this.shadowSheet) return;

    let shadowWidth = 100;
    let shadowHeight = 52;
    if (enemy.enemyClass === "bat") {
      shadowWidth = 64;
      shadowHeight = 34;
    } else if (enemy.enemyClass === "goblin") {
      shadowWidth = 88;
      shadowHeight = 46;
    } else if (enemy.enemyClass === "dragon") {
      shadowWidth = 124;
      shadowHeight = 64;
    }

    push();
    imageMode(CENTER);
    tint(0, 0, 0, 240);
    // Layering boosts contrast because the source sprite has low alpha.
    for (let pass = 0; pass < 3; pass += 1) {
      image(
        this.shadowSheet,
        enemy.xpos,
        enemy.ypos + 7.5,
        shadowWidth,
        shadowHeight
      );
    }
    pop();
  }

  updateFacingDirection(enemy) {
    const previousPosition = this.previousPositions.get(enemy);
    if (typeof enemy.facingFlipX !== "boolean") {
      this.initializeFacingDirection(enemy);
    }

    if (enemy.facingTarget) {
      this.faceToward(enemy, enemy.facingTarget.xpos);
    } else if (previousPosition) {
      const dx = enemy.xpos - previousPosition.x;
      this.setFacingDirection(enemy, dx);
    }

    this.previousPositions.set(enemy, {
      x: enemy.xpos,
      y: enemy.ypos
    });
  }

  faceToward(enemy, targetX) {
    const dx = targetX - enemy.xpos;
    if (Math.abs(dx) <= 0.01) {
      enemy.facingFlipX = false;
      return;
    }
    this.setFacingDirection(enemy, dx);
  }

  initializeFacingDirection(enemy) {
    enemy.facingFlipX = Math.random() < 0.5;
  }

  setFacingDirection(enemy, dx) {
    if (Math.abs(dx) <= 0.01) return;
    enemy.facingFlipX = dx > 0;
  }

  drawAnimatedSprite(enemy, spriteSheet) {
    const frameSize = 16;
    const frame = Math.floor(millis() / 150) % 4;
    const minimumSize = enemy.enemyClass === "bat" ? 32 : 40;
    const displaySize = Math.max(minimumSize, enemy.radius * 2);

    push();
    translate(enemy.xpos, enemy.ypos);
    scale(enemy.facingFlipX ? -1 : 1, 1);
    imageMode(CENTER);
    image(
      spriteSheet,
      0,
      0,
      displaySize,
      displaySize,
      frame * frameSize,
      0,
      frameSize,
      frameSize
    );
    pop();
  }

  drawAggroAlert(enemy) {
    if (!Number.isFinite(enemy.aggroAlertStartedAt)) return;

    const elapsed = millis() - enemy.aggroAlertStartedAt;
    if (
      elapsed < 0 ||
      elapsed >= 1000 ||
      Math.floor(elapsed / 125) % 2 === 1
    ) {
      return;
    }

    push();
    textAlign(CENTER, CENTER);
    textStyle(BOLD);
    textSize(24);
    stroke(55, 20, 20);
    strokeWeight(4);
    fill(255, 225, 85);
    text("!", enemy.xpos, enemy.ypos - enemy.radius - 35);
    pop();
  }

  drawBat(enemy) {
    const x = enemy.xpos;
    const y = enemy.ypos + Math.sin(frameCount * 0.18 + x) * 2;
    const wingLift = Math.sin(frameCount * 0.35 + x) * 5;

    noStroke();

    // Pixel wings flap up and down.
    fill(65, 48, 100);
    triangle(
      x - 3, y - 2,
      x - 19, y - 8 - wingLift,
      x - 14, y + 7
    );
    triangle(
      x + 3, y - 2,
      x + 19, y - 8 - wingLift,
      x + 14, y + 7
    );

    // Body and ears.
    fill(100, 75, 145);
    rect(x - 5, y - 5, 10, 13);
    triangle(x - 4, y - 3, x - 5, y - 10, x, y - 4);
    triangle(x + 4, y - 3, x + 5, y - 10, x, y - 4);

    // Bright eyes.
    fill(255, 75, 75);
    rect(x - 3, y - 2, 2, 2);
    rect(x + 1, y - 2, 2, 2);
  }

  drawGoblin(enemy) {
    const x = enemy.xpos;
    const y = enemy.ypos;

    // Feet
    fill(65, 43, 30);
    ellipse(x - 6, y + 10, 10, 6);
    ellipse(x + 6, y + 10, 10, 6);

    // Tunic and belt
    fill(115, 65, 35);
    rect(x - 9, y - 1, 18, 13, 3);
    fill(220, 180, 65);
    rect(x - 9, y + 5, 18, 3);

    // Arms
    fill(65, 155, 55);
    ellipse(x - 11, y + 2, 7, 13);
    ellipse(x + 11, y + 2, 7, 13);

    // Pointed ears
    fill(65, 155, 55);
    triangle(x - 8, y - 12, x - 19, y - 19, x - 14, y - 7);
    triangle(x + 8, y - 12, x + 19, y - 19, x + 14, y - 7);

    // Head
    ellipse(x, y - 8, 23, 21);

    // Eyes
    fill(255, 240, 180);
    ellipse(x - 5, y - 9, 6, 7);
    ellipse(x + 5, y - 9, 6, 7);

    fill(25);
    ellipse(x - 4, y - 9, 2, 4);
    ellipse(x + 4, y - 9, 2, 4);

    // Nose
    fill(45, 115, 40);
    triangle(x - 2, y - 5, x + 2, y - 5, x, y - 1);
  }

  drawOtherEnemy(enemy) {
    if (enemy.enemyClass === "skeleton") {
      this.drawSkeleton(enemy);
      return;
    }

    const colors = {
      "evil-mage": [200, 50, 50],
      ghost: [150, 150, 230]
    };

    const enemyColor = colors[enemy.enemyClass] || [200, 50, 50];
    fill(enemyColor[0], enemyColor[1], enemyColor[2]);
    circle(enemy.xpos, enemy.ypos, enemy.radius * 2);
  }

  drawSkeleton(enemy) {
    const x = enemy.xpos;
    const y = enemy.ypos;

    // Bow behind the skeleton
    push();
    noFill();
    stroke(120, 75, 35);
    strokeWeight(3);
    arc(x + 15, y, 20, 32, -HALF_PI, HALF_PI);
    stroke(220, 205, 165);
    strokeWeight(1);
    line(x + 15, y - 16, x + 15, y + 16);
    pop();
    noStroke();

    // Legs
    stroke(225, 220, 195);
    strokeWeight(4);
    line(x - 4, y + 5, x - 7, y + 13);
    line(x + 4, y + 5, x + 7, y + 13);
    noStroke();

    // Rib cage and spine
    fill(225, 220, 195);
    rect(x - 7, y - 5, 14, 14, 4);
    fill(95, 80, 65);
    rect(x - 4, y - 3, 8, 2, 1);
    rect(x - 5, y + 1, 10, 2, 1);
    rect(x - 4, y + 5, 8, 2, 1);

    // Arms
    stroke(225, 220, 195);
    strokeWeight(4);
    line(x - 7, y - 2, x - 13, y + 3);
    line(x + 7, y - 2, x + 13, y + 1);
    noStroke();

    // Skull
    fill(235, 230, 205);
    ellipse(x, y - 11, 19, 17);
    rect(x - 6, y - 8, 12, 7, 2);

    // Eye sockets and nose
    fill(55, 45, 40);
    ellipse(x - 4, y - 12, 5, 6);
    ellipse(x + 4, y - 12, 5, 6);
    triangle(x - 2, y - 6, x + 2, y - 6, x, y - 3);
  }

  drawHealthBar(enemy) {
    if (!enemy.isAlive) return;

    const barWidth = 36;
    const barHeight = 5;
    const healthRatio = enemy.maxHealth > 0
      ? constrain(enemy.health / enemy.maxHealth, 0, 1)
      : 0;
    const barX = enemy.xpos - barWidth / 2;
    const barY = enemy.ypos - enemy.radius - 13;

    push();
    rectMode(CORNER);
    stroke(15, 12, 20);
    strokeWeight(1);
    fill(20, 16, 24);
    rect(barX, barY, barWidth, barHeight);

    noStroke();
    fill(40, 220, 70);
    rect(
      barX + 1,
      barY + 1,
      (barWidth - 2) * healthRatio,
      barHeight - 2
    );
    pop();
  }

  drawBurningEffect(enemy) {
    const x = enemy.xpos;
    const y = enemy.ypos;
    const offsets = [-16, -11, -6, 0, 6, 11, 16];

    push();
    noStroke();

    // Glowing aura makes the effect visible against the dungeon floor.
    fill(255, 75, 0, 75);
    ellipse(x, y, 46, 46);

    for (let index = 0; index < offsets.length; index += 1) {
      const flicker = Math.sin(frameCount * 0.22 + index * 1.7);
      const flameX = x + offsets[index];
      const baseY = y + 10;
      const height = 15 + (flicker + 1) * 5;

      // Orange flame.
      fill(255, 90 + index * 5, 0, 235);
      triangle(
        flameX, baseY - height,
        flameX - 5, baseY + 2,
        flameX + 5, baseY + 2
      );

      // Yellow center.
      fill(255, 220, 55, 245);
      triangle(
        flameX, baseY - height * 0.55,
        flameX - 2.5, baseY,
        flameX + 2.5, baseY
      );
    }

    pop();
  }

  drawMeleeAttackEffect(enemy) {
    push();
    translate(enemy.xpos, enemy.ypos);
    rotate(enemy.attackDirection || 0);

    if (enemy.enemyClass === "dragon" && enemy.attackType === "magic") {
      noFill();
      stroke(255, 95, 55, 235);
      strokeWeight(4);
      circle(24, 0, 18);
      stroke(255, 200, 90, 220);
      strokeWeight(2);
      line(8, -8, 24, -14);
      line(8, 8, 24, 14);
    } else {
      noFill();
      stroke(255, 235, 130, 230);
      strokeWeight(5);
      line(5, -10, 25, 0);
      line(5, 10, 25, 0);
    }

    pop();
  }

drawPlayerMagicProjectile(projectile, mageClass, sizeScale = 1) {
  const colors = {
    fire: [255, 105, 35],
    ice: [85, 220, 255],
    mind: [195, 110, 255]
  };
  const [red, green, blue] = colors[mageClass] || [255, 245, 160];

  const directionX = projectile.vx || 1;
  const directionY = projectile.vy || 0;
  const angle = Math.atan2(directionY, directionX);

  push();
  translate(projectile.x, projectile.y);
  rotate(angle);
  scale(sizeScale);
  noStroke();
  rectMode(CENTER);

  // Small fading square pixels trail behind the moving orb.
  fill(red, green, blue, 65);
  rect(-9, 0, 3, 3);
  fill(red, green, blue, 110);
  rect(-6, 0, 3, 3);
  fill(red, green, blue, 165);
  rect(-3, 0, 3, 3);
  fill(red, green, blue, 110);
  rect(-6, -3, 2, 2);

  // Compact pixelated orb.
  const pixels = [
    [-1, -2], [0, -2], [1, -2],
    [-2, -1], [-1, -1], [0, -1], [1, -1], [2, -1],
    [-2, 0], [-1, 0], [0, 0], [1, 0], [2, 0],
    [-2, 1], [-1, 1], [0, 1], [1, 1], [2, 1],
    [-1, 2], [0, 2], [1, 2]
  ];

  for (const [gridX, gridY] of pixels) {
    const isHighlight = gridX < 0 && gridY < 0;
    fill(
      isHighlight ? 255 : red,
      isHighlight ? 255 : green,
      isHighlight ? 235 : blue,
      245
    );
    rect(gridX * 2, gridY * 2, 2, 2);
  }

  pop();
}

drawMindSpell(animation) {
  if (animation.phase === "projectile") {
    this.drawPlayerMagicProjectile(animation, MageClass.MINDMAGE, 1.35);
    return;
  }

  const progress = Math.min(
    1,
    (millis() - animation.startedAt) / animation.duration
  );
  const pulse = 1 - progress;
  const radius = 20 + progress * 34;

  push();
  translate(animation.target.xpos, animation.target.ypos);
  rotate(progress * TWO_PI);
  noFill();
  stroke(205, 115, 255, 230 * pulse);
  strokeWeight(3);
  ellipse(0, 0, radius * 2, radius * 1.4);
  ellipse(0, 0, radius * 1.4, radius * 2);

  noStroke();
  for (let index = 0; index < 8; index += 1) {
    const angle = index * TWO_PI / 8;
    const moteX = Math.cos(angle) * radius;
    const moteY = Math.sin(angle) * radius;

    fill(225, 175, 255, 240 * pulse);
    circle(moteX, moteY, 5);
  }
  pop();
}

drawFireBlast(animation) {
  const progress = Math.min(
    1,
    (millis() - animation.startedAt) / animation.duration
  );
  const radius = 12 + animation.splashRadius * progress;
  const pixelSize = 8;

  push();
  noStroke();

  // Expanding pixelated fire ring.
  for (let gridY = -Math.ceil(radius / pixelSize);
    gridY <= Math.ceil(radius / pixelSize);
    gridY += 1) {
    for (let gridX = -Math.ceil(radius / pixelSize);
      gridX <= Math.ceil(radius / pixelSize);
      gridX += 1) {
      const distance = Math.hypot(
        gridX * pixelSize,
        gridY * pixelSize
      );

      if (distance < radius - pixelSize || distance > radius) continue;

      const flicker = (gridX + gridY + frameCount) % 3;
      fill(
        255,
        flicker === 0 ? 220 : 105,
        20,
        230 * (1 - progress * 0.45)
      );
      rect(
        animation.x + gridX * pixelSize,
        animation.y + gridY * pixelSize,
        pixelSize,
        pixelSize
      );
    }
  }

  // Bright pixel burst at the center.
  fill(255, 225, 75, 220 * (1 - progress));
  rect(animation.x, animation.y, 16, 16);
  fill(255, 120, 25, 230 * (1 - progress));
  rect(animation.x - 8, animation.y, 8, 8);
  rect(animation.x + 8, animation.y, 8, 8);
  rect(animation.x, animation.y - 8, 8, 8);
  rect(animation.x, animation.y + 8, 8, 8);

  pop();
}
}