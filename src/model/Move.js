function setPos(entity, x, y, level, xKey = "x", yKey = "y") {
    if (!level.canOccupyCircle(x, y, entity.radius, entity)) {
        throw new RangeError("Entity cannot occupy the requested position");
    }
  if (!level.canOccupyCircle(x, y, entity.radius)) {
    throw new RangeError("Entity cannot occupy the requested position");
  }

  entity[xKey] = x;
  entity[yKey] = y;
}

function moveEntity(
  entity,
  dx,
  dy,
  level,
  xKey = "x",
  yKey = "y",
  otherEntities = []
) {
  const distance = Math.hypot(dx, dy);
  if (distance === 0) return;

  dx /= distance;
  dy /= distance;

    const nextX = entity[xKey] + dx * entity.speed;
    if (level.canOccupyCircle(nextX, entity[yKey], entity.radius, entity)) {
        entity[xKey] = nextX;
    }

    const nextY = entity[yKey] + dy * entity.speed;
    if (level.canOccupyCircle(entity[xKey], nextY, entity.radius, entity)) {
        entity[yKey] = nextY;
    }
}
  function canMoveTo(x, y) {
    if (!level.canOccupyCircle(x, y, entity.radius)) {
      return false;
    }

    return !otherEntities.some((other) => {
      if (!other.isAlive) return false;

      const minDistance = entity.radius + other.radius;
      return Math.hypot(x - other[xKey], y - other[yKey]) < minDistance;
    });
  }

  const nextX = entity[xKey] + dx * entity.speed;
  if (canMoveTo(nextX, entity[yKey])) {
    entity[xKey] = nextX;
  }

  const nextY = entity[yKey] + dy * entity.speed;
  if (canMoveTo(entity[xKey], nextY)) {
    entity[yKey] = nextY;
  }
}
