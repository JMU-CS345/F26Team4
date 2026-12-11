class EnemyView {
  draw(enemy, isSelectedTarget = false) {
    if (!enemy.isAlive) return;

    push();
    noStroke();

    if (enemy.enemyClass === "bat") {
      this.drawBat(enemy);
    } else if (enemy.enemyClass === "goblin") {
      this.drawGoblin(enemy);
    } else {
      this.drawOtherEnemy(enemy);
    }

    if (enemy.burnTurns > 0) {
      this.drawBurningEffect(enemy);
    }

    if (enemy.attackAnimationUntil > millis()) {
      this.drawMeleeAttackEffect(enemy);
    }

    if (isSelectedTarget) {
      push();
      noFill();
      stroke(255, 235, 90, 230);
      strokeWeight(3);
      const pulse = Math.sin(millis() / 120) * 2;
      circle(
        enemy.xpos,
        enemy.ypos,
        enemy.radius * 2 + 14 + pulse
      );
      pop();
    }
  
    this.drawHealthBar(enemy);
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

    // Shadow
    fill(20, 20, 20, 100);
    ellipse(x, y + 13, 30, 9);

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

    // Shadow
    fill(20, 20, 20, 100);
    ellipse(x, y + 13, 30, 8);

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

  drawArrow(arrow) {
    const speed = Math.hypot(arrow.vx, arrow.vy);
    if (speed === 0) return;

    const directionX = arrow.vx / speed;
    const directionY = arrow.vy / speed;
    const perpendicularX = -directionY;
    const perpendicularY = directionX;

    const tailX = arrow.x - directionX * 10;
    const tailY = arrow.y - directionY * 10;
    const tipX = arrow.x + directionX * 13;
    const tipY = arrow.y + directionY * 13;
    const baseX = arrow.x + directionX * 5;
    const baseY = arrow.y + directionY * 5;

    push();

    stroke(90, 55, 25);
    strokeWeight(3);
    line(tailX, tailY, baseX, baseY);

    fill(220, 220, 200);
    noStroke();
    triangle(
      tipX,
      tipY,
      baseX + perpendicularX * 4,
      baseY + perpendicularY * 4,
      baseX - perpendicularX * 4,
      baseY - perpendicularY * 4
    );

    pop();
  }

  drawHealthBar(enemy) {
    const barWidth = 36;
    const barHeight = 5;
    const healthRatio = enemy.maxHealth > 0
      ? constrain(enemy.health / enemy.maxHealth, 0, 1)
      : 0;
    const barX = enemy.xpos - barWidth / 2;
    const barY = enemy.ypos - enemy.radius - 13;

    fill(50);
    rect(barX, barY, barWidth, barHeight);

    fill(40, 220, 70);
    rect(barX, barY, barWidth * healthRatio, barHeight);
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

    noFill();
    stroke(255, 235, 130, 230);
    strokeWeight(5);
    line(5, -10, 25, 0);
    line(5, 10, 25, 0);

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