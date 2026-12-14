function collectDeathStats() {
    const mageNames = {
        fire: "Fire Mage",
        ice: "Ice Mage",
        mind: "Mind Mage"
    };
    const runStats = typeof gameStats !== "undefined" && gameStats ? gameStats : {};
    const mageClass = (typeof player !== "undefined" && player && player.mageClass) || mageType;
    return {
        timeSeconds: typeof secs === "number" ? secs : captureTime(),
        mageName: mageNames[mageClass] || "Mage",
        enemiesDefeated: runStats.enemiesDefeated ?? enemiesKilled ?? 0,
        floorsCleared: typeof floorsCleared === "number" ? floorsCleared : 0,
        gold: (typeof player !== "undefined" && player && player.gold) || 0
    };
}

function drawDeathBackdrop(uiScale) {
    drawingContext.save();
    const glow = drawingContext.createRadialGradient(
        width / 2, height * 0.36, height * 0.05,
        width / 2, height * 0.36, height
    );
    glow.addColorStop(0, "rgba(146, 26, 34, 0.60)");
    glow.addColorStop(0.5, "rgba(74, 12, 20, 0.26)");
    glow.addColorStop(1, "rgba(0, 0, 0, 0)");
    drawingContext.fillStyle = glow;
    drawingContext.fillRect(0, 0, width, height);
    drawingContext.restore();

    const time = millis() / 1000;
    noStroke();
    for (let i = 0; i < 44; i++) {
        const speed = 14 + (i % 7) * 6;
        const drift = Math.sin(time * 0.7 + i * 1.7) * 16 * uiScale;
        const x = ((i * 173.3) % width) + drift;
        const y = height - ((time * speed + i * 97.1) % (height + 60)) + 30 * uiScale;
        const size = (2 + (i % 3)) * uiScale;
        const flicker = 0.25 + 0.75 * Math.abs(Math.sin(time * 1.9 + i * 2.1));
        fill(255, 104 + (i % 4) * 16, 52, 175 * flicker);
        rect(x, y, size, size);
    }
}

function drawFallenMage(cx, cy, uiScale) {
    const size = 132 * uiScale;

    // Soft ember light pooling around the fallen mage.
    push();
    noStroke();
    drawingContext.save();
    const light = drawingContext.createRadialGradient(
        cx, cy + size * 0.12, size * 0.05,
        cx, cy + size * 0.12, size * 0.72
    );
    light.addColorStop(0, "rgba(214, 74, 62, 0.30)");
    light.addColorStop(1, "rgba(214, 74, 62, 0)");
    drawingContext.fillStyle = light;
    drawingContext.fillRect(cx - size, cy - size * 0.7, size * 2, size * 1.6);
    drawingContext.restore();

    fill(0, 0, 0, 80);
    ellipse(cx, cy + size * 0.24, size * 0.88, size * 0.17);
    pop();

    const sheet = typeof playerView !== "undefined" && playerView ? playerView.deathSheet : null;
    if (!sheet) return;

    const cell = 32;
    push();
    imageMode(CENTER);
    image(sheet, cx, cy, size, size, cell * 2, 0, cell, cell);
    pop();
}

function drawDeathStatRows(stats, cx, top, panelW, uiScale) {
    const rows = [
        ["Time Survived", formatVictoryTime(stats.timeSeconds)],
        ["Mage", stats.mageName],
        ["Enemies Defeated", stats.enemiesDefeated],
        ["Floors Cleared", stats.floorsCleared],
        ["Gold", stats.gold]
    ];
    const rowHeight = 44 * uiScale;
    const left = cx - panelW * 0.34;
    const right = cx + panelW * 0.34;

    push();
    rectMode(CENTER);
    textSize(10.5 * uiScale);
    noStroke();

    rows.forEach(([label, value], index) => {
        const y = top + index * rowHeight;

        if (index % 2 === 0) {
            fill(255, 255, 255, 9);
            rect(cx, y, panelW * 0.8, rowHeight - 8 * uiScale, 4 * uiScale);
        }

        fill(198, 166, 172);
        textAlign(LEFT, CENTER);
        text(label, left, y);

        fill(255, 242, 234);
        textAlign(RIGHT, CENTER);
        text(String(value), right, y);
    });
    pop();
}

function drawDeathScreen() {
    const uiScale = getUIScale();
    const stats = collectDeathStats();

    background(16, 6, 10);
    drawDeathBackdrop(uiScale);

    const cx = width / 2;
    const cy = height / 2;
    const panelW = width * 0.7;
    const panelH = height * 0.88;

    push();
    rectMode(CENTER);

    noStroke();
    fill(150, 26, 32, 46);
    rect(cx, cy, panelW + 14 * uiScale, panelH + 14 * uiScale, 14 * uiScale);

    fill(22, 8, 13, 238);
    stroke(178, 42, 48);
    strokeWeight(3 * uiScale);
    rect(cx, cy, panelW, panelH, 10 * uiScale);

    noFill();
    stroke(96, 26, 32, 200);
    strokeWeight(1.5 * uiScale);
    rect(cx, cy, panelW - 14 * uiScale, panelH - 14 * uiScale, 8 * uiScale);

    noStroke();
    textAlign(CENTER, CENTER);
    const pulse = 0.5 + 0.5 * Math.sin(millis() / 430);
    const titleY = height * 0.148;
    textSize(48 * uiScale);
    fill(96, 10, 14);
    text("YOU DIED", cx + 4 * uiScale, titleY + 4 * uiScale);
    fill(236, 62 + pulse * 26, 62 + pulse * 20);
    text("YOU DIED", cx, titleY);

    textSize(11 * uiScale);
    fill(206, 172, 176);
    text("The dungeon claims another mage...", cx, height * 0.213);

    drawFallenMage(cx, height * 0.315, uiScale);

    stroke(128, 34, 40, 210);
    strokeWeight(1.5 * uiScale);
    line(cx - panelW * 0.3, height * 0.412, cx + panelW * 0.3, height * 0.412);
    pop();

    drawDeathStatRows(stats, cx, height * 0.475, panelW, uiScale);

    if (save) save.hide();
    if (typeof exitButton !== "undefined" && exitButton) exitButton.hide();
}

function captureTime() {
    let elapsed = millis() - startTime; // ms since start
    let seconds = floor(elapsed / 1000);
    return seconds;
}

function formatVictoryTime(totalSeconds) {
    const safeSeconds = Math.max(0, Math.floor(totalSeconds || 0));
    const minutes = Math.floor(safeSeconds / 60);
    const seconds = safeSeconds % 60;
    if (minutes > 0) {
        return `${minutes}:${String(seconds).padStart(2, "0")}`;
    }
    return `${seconds}s`;
}

function drawVictoryScreen() {
    const uiScale = getUIScale();
    const stats = victoryStats || {};
    const mageNames = {
        fire: "Fire Mage",
        ice: "Ice Mage",
        mind: "Mind Mage"
    };
    const mageName = mageNames[stats.mageClass] || "Mage";
    const lines = [
        `Time to Clear: ${formatVictoryTime(stats.timeSeconds)}`,
        `Mage: ${mageName}`,
        `Enemies Defeated: ${stats.enemiesDefeated || 0}`,
        `Damage Dealt: ${stats.damageDealt || 0}`,
        `Damage Taken: ${stats.damageTaken || 0}`,
        `Turns Taken: ${stats.turnsTaken || 0}`,
        `Potions Used: ${stats.potionsUsed || 0}`,
        `Rooms Explored: ${stats.roomsExplored || 0}`,
        `Gold: ${stats.gold || 0}`
    ];

    push();
    background(24, 14, 34);
    rectMode(CENTER);
    noFill();
    stroke(255, 226, 130);
    strokeWeight(3 * uiScale);
    rect(width / 2, height / 2, width * 0.74, height * 0.86, 10 * uiScale);

    noStroke();
    textAlign(CENTER, CENTER);
    fill(255, 226, 130);
    textSize(34 * uiScale);
    text("VICTORY!", width / 2, height * 0.13);
    fill(255);
    textSize(11 * uiScale);
    text("The Dragon has been defeated!", width / 2, height * 0.21);

    textSize(10.5 * uiScale);
    fill(220, 230, 240);
    const lineGap = 30 * uiScale;
    let y = height * 0.31;
    for (const line of lines) {
        text(line, width / 2, y);
        y += lineGap;
    }
    pop();
}