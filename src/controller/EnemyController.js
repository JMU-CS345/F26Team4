class EnemyController {
    constructor(detectionRange = 220) {
        if (!Number.isFinite(detectionRange) || detectionRange < 0) {
            throw new RangeError("Enemy detection range must be a non-negative number");
        }
        this.detectionRange = detectionRange;
    }

    update(enemies, player, level) {
        // Enemy movement and aggro range are disabled.
        // for (const enemy of enemies) {
        //     if (!enemy.isAlive) continue;

        //     const dx = player.xpos - enemy.xpos;
        //     const dy = player.ypos - enemy.ypos;
        //     const distance = Math.hypot(dx, dy);
        //     const stoppingDistance = enemy.radius + player.radius + enemy.speed;
        //     if (distance > this.detectionRange || distance <= stoppingDistance) continue;

        //     enemy.move(dx, dy, level);
        // }
    }
}