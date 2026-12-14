class Level {
  constructor(width, height, walls = []) {
    this.width = width;
    this.height = height;
    this.walls = walls;
  }

  canOccupyCircle(x, y, radius, entity = null) {
    const halfWidth = entity?.collisionWidth
      ? entity.collisionWidth / 2
      : radius;
    const halfHeight = entity?.collisionHeight
      ? entity.collisionHeight / 2
      : radius;
    const outsideLevel =
      x - halfWidth < 0 ||
      x + halfWidth > this.width ||
      y - halfHeight < 0 ||
      y + halfHeight > this.height;

    if (outsideLevel) {
      return false;
    }

    let blocked = false;
    for (const wall of this.walls) {
      if (wall.collidable === false) {
        continue;
      }
      const overlapsWall = entity?.collisionWidth
        ? x - halfWidth < wall.xpos + wall.width &&
          x + halfWidth > wall.xpos &&
          y - halfHeight < wall.ypos + wall.height &&
          y + halfHeight > wall.ypos
        : wall.collidesWithCircle(x, y, radius);
      if (!overlapsWall) {
        continue;
      }
      blocked = true;
      if (typeof wall.onCollision === "function") {
        wall.onCollision(entity);
      }
    }
    return !blocked;
  }

  hasLineOfSight(startX, startY, endX, endY) {
    const lineHitsObject = (object) => {
      let minT = 0;
      let maxT = 1;
      const deltaX = endX - startX;
      const deltaY = endY - startY;
      const axes = [
        [startX, deltaX, object.xpos, object.xpos + object.width],
        [startY, deltaY, object.ypos, object.ypos + object.height]
      ];

      for (const [start, delta, min, max] of axes) {
        if (delta === 0) {
          if (start < min || start > max) {
            return false;
          }
          continue;
        }
        const firstT = (min - start) / delta;
        const secondT = (max - start) / delta;
        minT = Math.max(minT, Math.min(firstT, secondT));
        maxT = Math.min(maxT, Math.max(firstT, secondT));
        if (minT > maxT) {
          return false;
        }
      }
      return true;
    };

    return !this.walls.some((wall) =>
      wall.collidable !== false && lineHitsObject(wall)
    );
  }

  getNearbyInteractable(x, y, radius, entity = null) {
    let closest = null;
    let closestDistance = Infinity;
    for (const object of this.walls) {
      const interactionRange = object.interactionRange || 0;
      const overlapsInteractionRange = entity?.collisionWidth
        ? x - entity.collisionWidth / 2 - interactionRange < object.xpos + object.width &&
          x + entity.collisionWidth / 2 + interactionRange > object.xpos &&
          y - entity.collisionHeight / 2 - interactionRange < object.ypos + object.height &&
          y + entity.collisionHeight / 2 + interactionRange > object.ypos
        : object.collidesWithCircle(x, y, radius + interactionRange);
      if (!object.interactable || !overlapsInteractionRange) {
        continue;
      }
      const dx = object.xpos + object.width / 2 - x;
      const dy = object.ypos + object.height / 2 - y;
      const distance = dx * dx + dy * dy;
      if (distance < closestDistance) {
        closest = object;
        closestDistance = distance;
      }
    }
    return closest;
  }
}
